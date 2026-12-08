// 목 거래처 · 가격(M03) — 계약 adminListAccounts · adminGetAccount · adminUpdateAccount(v1.1) · adminListAccountPrices · setAccountPricing
//  - 거래처 = 승인된 계정(lib/mock/store.ts accounts — 승인 대기 · 반려는 가입 신청 lib/mock/signups.ts). 이름이 플랫폼 관리자 계정(accounts.ts)과 겹쳐 이 파일은 dealers
//  - 가격 규칙은 사용자 웹 목(사용자 웹 lib/mock/service.ts priceFor · offered)과 같다 — 상품별 공급가 → 기본가 × (1 − 할인율) 원 미만 버림(만분율 정수 곱) → 기본가(A5 · A38)
//  - setAccountPricing은 시험 약속 testStaffSetPrice(사용자 웹 lib/mock/staff.ts setPrice)와 같은 칸을 바꾼다 — 거래처 discountRate · contractPrices(null이면 지움)
//    + 등급 · 판매 가능 상품. 이미 들어온 주문(얼린 줄)은 건드리지 않는다(R22)
//  - 상세를 열면 감사 기록에 조회(담당자 연락처 · 세금계산서 정보 — 검수 7-5) · 바꾸면 「가격 바꿈」(전 → 뒤)
//  - 회사 정보 고치기(W3 AD-01 · CC-39): 회사 칸 넷 + 사유 — 사업자번호 · 담당자 · 로그인 아이디 · 세금계산서 정보는 고치지 않는다(400 · 어디서 바꾸는지)
//  - 정지 · 해제(1.10.0 · 8-① — 최고 관리자만 · 결정 ①): 거래처 = 승인 · 정지된 계정. 목록 status 거르기 · 상세 suspension. 목은 거래처 세션이 없어 지울 세션이 없다(백엔드는 지운다)
//  - 검토 상태: 목록 error · none · empty · long · many / 상세 error · long
import type {
  AccountDetail,
  AccountOffer,
  AccountPage,
  AccountPricePage,
  AccountPriceQuery,
  AccountPriceRow,
  AccountQuery,
  AccountStatusRejected,
  AccountSummary,
  AdminPricingRejected,
  FieldError,
  Price,
  PriceSource,
  PricingImpact,
  Problem,
} from "@/lib/api/types"
import {
  formatRate,
  isAccountSort,
  isPriceFilter,
  josa,
  sameOffer,
  SUSPEND_REASON_MAX,
  SUSPEND_REASON_MIN,
} from "@/lib/b2b"
import { formatWon } from "@/lib/format"
import { createHash, randomBytes } from "node:crypto"

import fixture from "@/lib/mock/fixtures/data.json"

import { record } from "./audit"
import {
  dealerMatches,
  DEALER_SEARCH_FIELDS,
  fieldProblem,
  matches,
  productTexts,
  PRODUCT_SEARCH_FIELDS,
} from "./search"
import {
  badRequest,
  failure,
  invalid,
  LONG_COMPANY,
  pageOf,
  paging,
  type BizState,
} from "./biz"
import { once, ok, problem, type MockResponse } from "./http"
import { DEMO_ACCOUNT_ID, demoLocked } from "./demo"
import { enter } from "./session"
import { certSvg, rateProblem } from "./signups"
import { state, type StoredAccount, type StoredProduct } from "./store"

/** 거래처 = 승인 · 정지된 계정(1.10.0) */
const isDealer = (a: StoredAccount) =>
  a.status === "approved" || a.status === "suspended"
const byId = (id: string) =>
  state().accounts.find((a) => a.id === id && isDealer(a))

const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "거래처를 찾을 수 없습니다",
    `${id} 거래처가 없습니다. 승인 전 · 반려된 신청은 가입 신청 화면에 있습니다. 목록에서 다시 찾아 주십시오.`
  )

// ── 가격 규칙(사용자 웹 목과 같다) ───────────────────────────────────

/** 거래처에 열린 상품인가(A4) — 판매 상품 방식 · 판매 제한 그리고 공개 대상(1.10.0 · 요청서 2 — 「고른 거래처만」이면 그 목록에 있어야) */
export function offered(a: StoredAccount, p: StoredProduct): boolean {
  const byAccount =
    "all" in a.offer
      ? !a.offer.except.includes(p.id)
      : a.offer.categories.includes(p.categoryId)
  return (
    byAccount &&
    (p.audience !== "selected" || p.audienceAccounts.includes(a.id))
  )
}

/** 열리지 않은 까닭(1.13.0 · 7차 10 — 백엔드 src/shop/rules.ts notOfferedBy와 같다) — 열렸으면 null · 계정 판매 범위가 먼저(전체 − 뺄 상품이면 restricted · 고른 분류 밖이면 out_of_category), 그다음 공개 대상(audience) */
export function notOfferedBy(
  a: StoredAccount,
  p: StoredProduct
): "restricted" | "out_of_category" | "audience" | null {
  if (
    "all" in a.offer
      ? a.offer.except.includes(p.id)
      : !a.offer.categories.includes(p.categoryId)
  )
    return "all" in a.offer ? "restricted" : "out_of_category"
  if (p.audience === "selected" && !p.audienceAccounts.includes(a.id))
    return "audience"
  return null
}

/** 지금 이 거래처에게 보이는 가격과 근거(A5 · A38) */
export function priceFor(
  a: StoredAccount,
  p: StoredProduct
): { price: Price; source: PriceSource } {
  const contract = a.contractPrices[p.id]
  const rate = a.discountRate
  const source: PriceSource =
    contract != null ? "contract" : rate > 0 ? "discount" : "list"
  const packPrice =
    contract != null
      ? contract
      : rate > 0
        ? Math.floor(
            (p.listPrice * (10_000 - Math.round(rate * 10_000))) / 10_000
          )
        : p.listPrice
  return {
    price: { packPrice, unitPrice: Math.floor(packPrice / p.pack.per) },
    source,
  }
}

const offerOf = (a: StoredAccount): AccountOffer =>
  "all" in a.offer
    ? { mode: "all", except: [...a.offer.except], categories: [] }
    : { mode: "categories", except: [], categories: [...a.offer.categories] }

function summaryOf(a: StoredAccount): AccountSummary {
  const s = state()
  const g = s.grades.find((x) => x.id === a.grade)
  return {
    id: a.id,
    // 1.10.0 — 목록에는 승인 · 정지 거래처(DealerStatus)
    status: a.status === "suspended" ? "suspended" : "approved",
    companyName: a.company.name,
    bizNo: a.company.bizNo,
    managerName: a.manager.name,
    grade: a.grade ?? "",
    gradeName: g?.name ?? "(등급 없음)",
    discountRate: a.discountRate,
    contractPriceCount: Object.keys(a.contractPrices).length,
    offer: offerOf(a),
    offeredCount: s.products.filter((p) => offered(a, p)).length,
  }
}

function detailOf(a: StoredAccount): AccountDetail {
  const s = state()
  return {
    ...summaryOf(a),
    // 1.10.0 — 정지(8-①) 사유 · 시각 · 사업자등록증 파일 이름(8-③ — 가입 때 올린 파일 · 목 데이터 signups 덧칸)
    suspension:
      a.status === "suspended" && a.suspension ? { ...a.suspension } : null,
    bizCert: s.bizCertReplaced.has(a.id)
      ? { name: s.bizCertReplaced.get(a.id)!.name }
      : s.signupMeta.has(a.id)
        ? { name: s.signupMeta.get(a.id)!.bizCert.name }
        : null,
    pricingVersion: a.pricingVersion,
    email: a.email,
    company: { ...a.company },
    manager: { ...a.manager },
    taxInfo: s.taxInfo.get(a.id) ?? null,
    productCount: s.products.length,
    affectedByDiscount: s.products.filter(
      (p) => offered(a, p) && a.contractPrices[p.id] == null
    ).length,
    recentOrders: s.orders
      .filter((o) => o.accountId === a.id)
      .sort((x, y) => y.placedAt.localeCompare(x.placedAt))
      .slice(0, 5)
      .map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        placedAt: o.placedAt,
        total: o.totals.total,
      })),
  }
}

/** 많음(many) — 거래처 57곳(쪽 넘김 · 거르기를 재려고). 목록에서만 보이는 견본이라 상세는 404 */
function manyRows(): AccountSummary[] {
  const grades = state().grades
  return Array.from({ length: 57 }, (_, i) => {
    const g = grades[i % grades.length]
    return {
      id: `acc-many-${String(i + 1).padStart(2, "0")}`,
      status: "approved" as const,
      companyName: `견본상사 ${i + 1}`,
      bizNo: `999${String(7700000 + i * 13).padStart(7, "0")}`,
      managerName: `담당${i + 1}`,
      grade: g.id,
      gradeName: g.name,
      discountRate: (i % 5) * 0.025,
      contractPriceCount: i % 7,
      offer: { mode: "all", except: [], categories: [] },
      offeredCount: state().products.length,
    }
  })
}

// ── 연산 ─────────────────────────────────────────────────────────────

/** GET /admin/accounts */
export function listAccounts(
  cookie: string | undefined,
  query: AccountQuery,
  st?: BizState
): MockResponse<AccountPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, grade, status, sort = "companyName" } = query
  // 검색 칸(1.11.0 · 라)
  const badField = fieldProblem(query.field, DEALER_SEARCH_FIELDS)
  if (badField) return badRequest(badField)
  if (status !== undefined && status !== "approved" && status !== "suspended")
    return badRequest("상태(status)는 approved · suspended 가운데 하나입니다.")
  if (grade !== undefined && !state().grades.some((g) => g.id === grade))
    return badRequest(
      `등급(grade)은 ${state()
        .grades.map((g) => g.id)
        .join(" · ")} 가운데 하나입니다.`
    )
  if (!isAccountSort(sort))
    return badRequest(
      "정렬(sort)은 companyName · -companyName 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().accounts.filter(isDealer).map(summaryOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") rows = manyRows()
  if (st === "long")
    rows = rows.map((r) => ({
      ...r,
      companyName: LONG_COMPANY,
      managerName: "아주긴이름의담당자",
    }))
  if (q) {
    const emails = new Map(state().accounts.map((a) => [a.id, a.email]))
    rows = rows.filter((r) =>
      dealerMatches(query.field, q, r, emails.get(r.id) ?? "")
    )
  }
  if (grade) rows = rows.filter((r) => r.grade === grade)
  if (status) rows = rows.filter((r) => r.status === status)
  const dir = sort.startsWith("-") ? -1 : 1
  rows.sort(
    (a, b) =>
      a.companyName.localeCompare(b.companyName, "ko") * dir ||
      a.id.localeCompare(b.id)
  )
  return ok(pageOf(rows, page, size))
}

/** GET /admin/accounts/{id} — 보면 감사 기록에 「거래처 조회」 */
export function getAccount(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<AccountDetail> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const a = byId(id)
  if (!a) return notFound(id)
  record(
    e.me,
    "account.view",
    { type: "account", id: a.id, label: a.company.name },
    "거래처를 봄(담당자 연락처 · 세금계산서 정보)"
  )
  const d = detailOf(a)
  return ok(
    st === "long"
      ? {
          ...d,
          companyName: LONG_COMPANY,
          company: {
            ...d.company,
            name: LONG_COMPANY,
            address:
              "경기도 김포시 아주긴도로명주소로 1234번길 56-78 견본산업단지 제3공장동 지하 1층 물류창고 B-12호",
          },
        }
      : d
  )
}

/** 상품별 가격 보기(AccountPriceFilter — 백엔드 PRICE_FILTERS와 같은 차례) — offered · blocked는 1.12.0까지의 값(판매 중지가 섞인다 · 하위 호환) */
const PRICE_FILTERS = [
  "contract",
  "offered",
  "blocked",
  "visible",
  "discontinued",
  "unoffered",
]

/** GET /admin/accounts/{id}/prices — 품번순 · 기본 쪽 크기 50 */
export function listAccountPrices(
  cookie: string | undefined,
  id: string,
  query: AccountPriceQuery,
  st?: BizState
): MockResponse<AccountPricePage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const a = byId(id)
  if (!a) return notFound(id)
  const { q: rawQ, category, only } = query
  // 검색 칸(1.11.0 · 라)
  const badField = fieldProblem(query.field, PRODUCT_SEARCH_FIELDS)
  if (badField) return badRequest(badField)
  if (only !== undefined && !isPriceFilter(only))
    return badRequest(
      `거르기(only)는 ${PRICE_FILTERS.join(" · ")} 가운데 하나입니다.`
    )
  const s = state()
  if (category !== undefined && !s.categories.some((c) => c.id === category))
    return badRequest(
      `분류(category)는 ${s.categories.map((c) => c.id).join(" · ")} 가운데 하나입니다.`
    )
  const pg = paging({ page: query.page, size: query.size ?? 50 })
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 50)
  const catName = new Map(s.categories.map((c) => [c.id, c.name]))
  let rows: AccountPriceRow[] = [...s.products]
    .sort((x, y) => x.sku.localeCompare(y.sku))
    .map((p) => ({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      spec: p.spec,
      categoryId: p.categoryId,
      categoryName: catName.get(p.categoryId) ?? p.categoryId,
      pack: { ...p.pack },
      listPrice: p.listPrice,
      contractPrice: a.contractPrices[p.id] ?? null,
      offered: offered(a, p),
      discontinued: p.discontinued,
      blockedBy: notOfferedBy(a, p),
      ...priceFor(a, p),
    }))
  if (q) rows = rows.filter((r) => matches(q, ...productTexts(query.field, r)))
  if (category) rows = rows.filter((r) => r.categoryId === category)
  if (only === "contract") rows = rows.filter((r) => r.contractPrice != null)
  if (only === "offered") rows = rows.filter((r) => r.offered)
  if (only === "blocked") rows = rows.filter((r) => !r.offered)
  // 1.13.0 · 7차 10 — 세 보기는 겹치지 않는다(거래처에 보임 + 판매 중지 + 판매 안 함 = 전체). 보임은 웹 목록과 같은 집합(백엔드와 같다)
  if (only === "visible")
    rows = rows.filter((r) => r.offered && !r.discontinued)
  if (only === "discontinued") rows = rows.filter((r) => r.discontinued)
  if (only === "unoffered")
    rows = rows.filter((r) => !r.offered && !r.discontinued)
  return ok({ ...pageOf(rows, page, size), discountRate: a.discountRate })
}

// ── 회사 정보 고치기(W3 AD-01 · v1.1) ────────────────────────────────

/** 고치는 칸 — 길이는 계약 Company와 같다 */
const COMPANY_FIELDS = {
  name: { label: "상호", max: 60 },
  ceo: { label: "대표자", max: 30 },
  address: { label: "주소", max: 120 },
  phone: { label: "회사 전화", max: 20 },
} as const
type CompanyField = keyof typeof COMPANY_FIELDS
/** 이 연산에서 고치지 않는 칸 — 보내면 400 · 어디서 바꾸는지 */
const ELSEWHERE: Record<string, string> = {
  bizNo:
    "사업자등록번호는 바꿀 수 없습니다 — 다른 사업자면 새로 가입합니다(승인 전 오류는 반려 → 다시 신청).",
  manager: "담당자 정보는 거래처가 마이페이지 「회사 정보」에서 고칩니다.",
  email: "로그인 아이디는 바꿀 수 없습니다.",
  taxInfo: "세금계산서 정보는 거래처가 마이페이지에서 적습니다.",
  grade: "등급 · 가격은 POST /admin/accounts/{id}/pricing으로 바꿉니다.",
  discountRate: "등급 · 가격은 POST /admin/accounts/{id}/pricing으로 바꿉니다.",
  offer: "판매 가능 상품은 POST /admin/accounts/{id}/pricing으로 바꿉니다.",
  contractPrices:
    "상품별 공급가는 POST /admin/accounts/{id}/pricing으로 바꿉니다.",
}

/** PATCH /admin/accounts/{id} — 회사 칸 넷(보낸 칸만) + 사유. 200 AccountDetail · 400 · 404 · 422 */
export function updateAccount(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AccountDetail, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "고칠 칸(name · ceo · address · phone)과 사유(reason)를 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const other = Object.keys(b).filter(
    (k) => k !== "reason" && !Object.hasOwn(COMPANY_FIELDS, k)
  )
  if (other.length)
    return badRequest(
      other
        .map((k) => ELSEWHERE[k] ?? `${k} 칸은 이 연산에 없습니다.`)
        .filter((x, i, all) => all.indexOf(x) === i)
        .join(" ") +
        " 고칠 수 있는 칸은 상호 · 대표자 · 주소 · 회사 전화입니다."
    )
  const fields = (Object.keys(COMPANY_FIELDS) as CompanyField[]).filter(
    (k) => b[k] !== undefined
  )
  if (!fields.length)
    return badRequest(
      "바꿀 칸이 없습니다. 상호 · 대표자 · 주소 · 회사 전화 가운데 하나 이상을 보내 주십시오."
    )
  return once<AccountDetail, Problem>(
    `account:${id}:${e.me.id}`,
    key,
    b,
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      const errors: FieldError[] = []
      const next: Partial<Record<CompanyField, string>> = {}
      for (const k of fields) {
        const { label, max } = COMPANY_FIELDS[k]
        const v = b[k]
        const t = typeof v === "string" ? v.trim() : ""
        if (!t)
          errors.push({
            field: k,
            message: `${josa(label, "을/를")} 적어 주십시오.`,
          })
        else if (t.length > max)
          errors.push({
            field: k,
            message: `${josa(label, "은/는")} ${max}자까지입니다. 줄여 주십시오.`,
          })
        else next[k] = t
      }
      const reason = typeof b.reason === "string" ? b.reason.trim() : ""
      if (reason.length < 2 || reason.length > 200)
        errors.push({
          field: "reason",
          message:
            "수정 사유를 2-200자로 적어 주십시오(예: 사업자등록증 재발급본을 메일로 받음). 감사 기록에 남습니다.",
        })
      if (errors.length) return invalid(errors)

      const changed = (Object.keys(next) as CompanyField[]).filter(
        (k) => next[k] !== a.company[k]
      )
      if (changed.length) {
        // 모든 칸에 전 → 뒤 값(R30 — 백엔드 src/admin/dealers.ts 1b28a89와 같은 글 · 전에는 상호 말고 「바꿈」뿐)
        const said = changed.map(
          (k) => `${COMPANY_FIELDS[k].label} ${a.company[k]} → ${next[k]}`
        )
        a.company = { ...a.company, ...next }
        record(
          e.me,
          "account.update",
          { type: "account", id: a.id, label: a.company.name },
          `${said.join(" · ")} — 사유: ${reason}`
        )
      }
      return ok(detailOf(a))
    }
  )
}

/** POST /admin/accounts/{id}/pricing — 보낸 칸만. 200 AccountDetail · 400 · 404 · 422 */
export function setAccountPricing(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AccountDetail, AdminPricingRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(grade · discountRate · offer · contractPrices)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const d = {
    grade: b.grade,
    discountRate: b.discountRate,
    offer: b.offer,
    contractPrices: b.contractPrices,
  }
  if (Object.values(d).every((v) => v === undefined))
    return badRequest(
      "바꿀 칸이 없습니다. grade · discountRate · offer · contractPrices 가운데 하나 이상을 보내 주십시오."
    )
  // 화면이 본 가격 조건 판 번호(계약 1.8.0 · 라-11 · 결정 12-5) — 차례 400(꼴) → 404 → 409 → 422
  const seen = b.expectedPricingVersion
  if (typeof seen !== "number" || !Number.isInteger(seen) || seen < 1)
    return badRequest(
      "화면이 본 가격 조건 판 번호(expectedPricingVersion — 거래처 상세의 pricingVersion)를 함께 보내 주십시오."
    )
  return once<AccountDetail, AdminPricingRejected | Problem>(
    `pricing:${id}:${e.me.id}`,
    key,
    { ...d, expectedPricingVersion: seen },
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      const s = state()
      if (seen !== a.pricingVersion) {
        const gradeName =
          s.grades.find((g) => g.id === a.grade)?.name ?? a.grade ?? ""
        return problem(
          409,
          "PRICING_CHANGED",
          "다른 곳에서 가격 조건이 바뀌었습니다",
          `이 거래처는 지금 등급 「${gradeName}」 · 할인율 ${formatRate(a.discountRate)}입니다. 화면을 새로 고쳐 지금 조건(판매 상품 · 공급가 포함)을 확인한 뒤 다시 바꾸십시오.`,
          {
            current: {
              pricingVersion: a.pricingVersion,
              grade: a.grade ?? "",
              gradeName,
              discountRate: a.discountRate,
            },
          }
        ) as MockResponse<never, AdminPricingRejected>
      }
      const errors: FieldError[] = []
      const productById = new Map(s.products.map((p) => [p.id, p]))

      // 등급
      const grade =
        d.grade === undefined
          ? undefined
          : s.grades.find((g) => g.id === d.grade)
      if (d.grade !== undefined && !grade)
        errors.push({
          field: "grade",
          message: "등급을 목록에서 선택하십시오.",
        })
      // 할인율 — 꼴 · 0원이 되는 상품(1.10.0 — 백엔드 rateProblem과 같다 · 지금 상품별 공급가가 있는 상품은 빼고)
      const rate = d.discountRate
      if (rate !== undefined) {
        const bad = rateProblem(rate, s.products, a.contractPrices)
        if (bad) errors.push({ field: "discountRate", message: bad })
      }
      // 판매 가능 상품
      let nextOffer: StoredAccount["offer"] | undefined
      if (d.offer !== undefined) {
        const o = d.offer as Partial<AccountOffer> | null
        const list = (v: unknown) =>
          Array.isArray(v) && v.every((x) => typeof x === "string")
            ? (v as string[])
            : null
        const ex = list(o?.except)
        const cats = list(o?.categories)
        if (!o || (o.mode !== "all" && o.mode !== "categories") || !ex || !cats)
          errors.push({
            field: "offer",
            message:
              "판매 가능 상품은 { mode: all, except: [상품 id] } 또는 { mode: categories, categories: [분류 id] }로 보내 주십시오.",
          })
        else if (o.mode === "all") {
          const bad = ex.filter((x) => !productById.has(x))
          if (bad.length)
            errors.push({
              field: "offer.except",
              message: `없는 상품입니다: ${bad.join(" · ")}. 목록에서 다시 선택하십시오.`,
            })
          else nextOffer = { all: true, except: [...new Set(ex)] }
        } else {
          const bad = cats.filter((x) => !s.categories.some((c) => c.id === x))
          if (!cats.length)
            errors.push({
              field: "offer.categories",
              message:
                "분류를 하나 이상 선택하십시오. 모든 상품을 막으려면 거래처 이용을 멈춰야 합니다(지금 기능 없음).",
            })
          else if (bad.length)
            errors.push({
              field: "offer.categories",
              message: `없는 분류입니다: ${bad.join(" · ")}. 목록에서 다시 선택하십시오.`,
            })
          else nextOffer = { categories: [...new Set(cats)] }
        }
      }
      // 상품별 공급가 — 판매 가능 여부는 이번에 바꿀 offer 기준
      const probe = { ...a, offer: nextOffer ?? a.offer }
      const changes: { productId: string; packPrice: number | null }[] = []
      if (d.contractPrices !== undefined) {
        if (!Array.isArray(d.contractPrices))
          errors.push({
            field: "contractPrices",
            message:
              "상품별 공급가는 [{ productId, packPrice }] 목록으로 보내 주십시오.",
          })
        else
          d.contractPrices.forEach((raw, i) => {
            const c = raw as { productId?: unknown; packPrice?: unknown }
            const p =
              typeof c?.productId === "string"
                ? productById.get(c.productId)
                : undefined
            const field = `contractPrices.${i}`
            if (!p)
              errors.push({
                field,
                message: "없는 상품입니다. 표에서 다시 선택하십시오.",
              })
            else if (
              c.packPrice !== null &&
              !(
                typeof c.packPrice === "number" &&
                Number.isInteger(c.packPrice) &&
                c.packPrice >= 1
              )
            )
              errors.push({
                field,
                message: `${p.name}의 공급가는 1원 이상 정수(묶음 하나 · 부가세 별도)로 넣어 주십시오.`,
              })
            else if (c.packPrice !== null && !offered(probe, p))
              errors.push({
                field,
                message: `${josa(p.name, "은/는")} 이 거래처에 판매하지 않는 상품입니다. 판매 가능 상품에 먼저 넣은 뒤 공급가를 정하십시오.`,
              })
            else
              changes.push({
                productId: p.id,
                packPrice: c.packPrice as number | null,
              })
          })
      }
      if (errors.length) return invalid(errors)

      // 바꾸기 + 감사 기록(바뀐 것만)
      const said: string[] = []
      if (grade && grade.id !== a.grade) {
        const from = s.grades.find((g) => g.id === a.grade)?.name ?? "없음"
        said.push(`등급 ${from} → ${grade.name}`)
        a.grade = grade.id
      }
      if (typeof rate === "number" && rate !== a.discountRate) {
        said.push(`할인율 ${formatRate(a.discountRate)} → ${formatRate(rate)}`)
        a.discountRate = rate
      }
      if (nextOffer) {
        const asOffer = (o: StoredAccount["offer"]) =>
          "all" in o
            ? { mode: "all", except: o.except, categories: [] }
            : { mode: "categories", except: [], categories: o.categories }
        if (!sameOffer(asOffer(a.offer), asOffer(nextOffer))) {
          const n0 = s.products.filter((p) => offered(a, p)).length
          a.offer = nextOffer
          const n1 = s.products.filter((p) => offered(a, p)).length
          said.push(`판매 가능 상품 ${n0}개 → ${n1}개`)
        }
      }
      for (const c of changes) {
        const p = productById.get(c.productId)!
        const before = a.contractPrices[p.id]
        if (c.packPrice === null) {
          if (before != null) {
            delete a.contractPrices[p.id]
            said.push(`${p.sku} 공급가 ${formatWon(before)} → 지움`)
          }
        } else if (before !== c.packPrice) {
          a.contractPrices[p.id] = c.packPrice
          said.push(
            `${p.sku} 공급가 ${before == null ? "없음" : formatWon(before)} → ${formatWon(c.packPrice)}`
          )
        }
      }
      if (said.length) {
        // 바뀐 값이 있을 때만 판을 올린다(같은 값을 넣은 두 창은 둘 다 200 — 계약 AccountPricingPatch)
        a.pricingVersion++
        record(
          e.me,
          "account.pricing",
          { type: "account", id: a.id, label: a.company.name },
          said.join(" · ")
        )
      }
      return ok(detailOf(a))
    }
  )
}

// ── 정지 · 해제(1.10.0 · 8-① · N11) ────────────────────────────────

/** 정지 사유 길이(계약 AccountSuspendInput — 백엔드 SUSPEND_REASON · 화면과 같은 값 lib/b2b.ts) */
const SUSPEND_REASON = {
  min: SUSPEND_REASON_MIN,
  max: SUSPEND_REASON_MAX,
} as const

const statusRejected = (
  code: "ALREADY_SUSPENDED" | "NOT_SUSPENDED",
  a: StoredAccount
): MockResponse<never, AccountStatusRejected> =>
  (code === "ALREADY_SUSPENDED"
    ? problem(
        409,
        code,
        "이미 정지된 거래처입니다",
        `${josa(a.company.name, "은/는")} 이미 정지돼 있습니다. 다른 창에서 처리했을 수 있습니다. 새로고침해 주십시오.`,
        { accountStatus: "suspended" }
      )
    : problem(
        409,
        code,
        "정지된 거래처가 아닙니다",
        `${josa(a.company.name, "은/는")} 지금 거래 중입니다. 다른 창에서 이미 정지를 해제했을 수 있습니다. 새로고침해 주십시오.`,
        { accountStatus: "approved" }
      )) as MockResponse<never, AccountStatusRejected>

/** POST /admin/accounts/{id}/suspend — 최고 관리자만(결정 ①) · 사유 2-200자. 200 AccountDetail · 400 · 403 · 404 · 409 ALREADY_SUSPENDED · 422 */
export function suspendAccount(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  demo = false
): MockResponse<AccountDetail, AccountStatusRejected | Problem> {
  // 데모 체험 거래처를 대상으로(1.14.0 · 다 — 401 다음 · 역할 403 · 400보다 먼저)
  if (demo) {
    const s0 = enter(cookie)
    if (s0.fail) return s0.fail
    if (id === DEMO_ACCOUNT_ID) return demoLocked()
  }
  const e = enter(cookie, "suspend_account")
  if (e.fail) return e.fail
  const raw = (body as { reason?: unknown } | null)?.reason
  if (typeof raw !== "string")
    return badRequest("정지 사유(reason)를 보내 주십시오.")
  const reason = raw.trim()
  if (reason.length < SUSPEND_REASON.min || reason.length > SUSPEND_REASON.max)
    return invalid([
      {
        field: "reason",
        message: `정지 사유를 ${SUSPEND_REASON.min}-${SUSPEND_REASON.max}자로 적어 주십시오. 거래처 상세 머리와 감사 기록에 남습니다.`,
      },
    ])
  return once<AccountDetail, AccountStatusRejected | Problem>(
    `suspend:${id}:${e.me.id}`,
    key,
    { reason },
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      if (a.status === "suspended")
        return statusRejected("ALREADY_SUSPENDED", a)
      a.status = "suspended"
      a.suspension = { reason, at: new Date().toISOString() }
      record(
        e.me,
        "account.suspend",
        { type: "account", id: a.id, label: a.company.name },
        `거래처 정지 — 사유: ${reason}`
      )
      return ok(detailOf(a))
    }
  )
}

/** POST /admin/accounts/{id}/resume — 최고 관리자만. 200 AccountDetail · 403 · 404 · 409 NOT_SUSPENDED */
export function resumeAccount(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<AccountDetail, AccountStatusRejected | Problem> {
  const e = enter(cookie, "suspend_account")
  if (e.fail) return e.fail
  return once<AccountDetail, AccountStatusRejected | Problem>(
    `resume:${id}:${e.me.id}`,
    key,
    {},
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      if (a.status !== "suspended") return statusRejected("NOT_SUSPENDED", a)
      a.status = "approved"
      a.suspension = null
      record(
        e.me,
        "account.resume",
        { type: "account", id: a.id, label: a.company.name },
        "거래처 정지를 풂"
      )
      return ok(detailOf(a))
    }
  )
}

// ── 사업자등록증 다시 보기(1.10.0 · 8-③) ────────────────────────────

/** GET /admin/accounts/{id}/biz-cert — 최고 관리자만 · 승인 · 정지 거래처 · 목은 견본 그림(SVG). 열면 감사 기록 account.biz_cert */
export function accountBizCertFile(
  cookie: string | undefined,
  id: string
): MockResponse<string | Uint8Array> & { contentType?: string } {
  const e = enter(cookie, "biz_cert")
  if (e.fail) return e.fail
  const a = byId(id)
  const replaced = a ? state().bizCertReplaced.get(a.id) : undefined
  if (!a || (!replaced && !state().signupMeta.has(a.id))) return notFound(id)
  record(
    e.me,
    "account.biz_cert",
    { type: "account", id: a.id, label: a.company.name },
    "승인된 거래처의 사업자등록증 파일을 열어 봄"
  )
  // 교체한 파일이면 그 바이트(1.11.0 · 아)
  if (replaced)
    return {
      status: 200,
      ok: true,
      body: replaced.bytes,
      contentType: replaced.contentType,
    }
  return {
    status: 200,
    ok: true,
    body: certSvg(a),
    contentType: "image/svg+xml",
  }
}

// ── 사업자등록증 교체(1.11.0 · 아) ─────────────────────────────────────

/** 교체 파일 상한 — 데모 배포처 요청 본문 4.5MB 아래(백엔드 BIZ_CERT_MAX와 같다) */
export const BIZ_CERT_MAX = 4 * 1_048_576

/** JPG · PNG를 파일 내용으로 판정(이름 · 보낸 형식은 보지 않는다 — 백엔드 sniffImage와 같은 머리 바이트) */
function sniffCert(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "image/jpeg"
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (b.length >= 8 && png.every((x, i) => b[i] === x)) return "image/png"
  return null
}

/** PUT /admin/accounts/{id}/biz-cert — 최고 관리자만 · multipart file + reason · 승인 · 정지 거래처 · 감사 account.biz_cert_replace.
 *  차례는 백엔드 replaceBizCert와 같다 — 403(역할) → 400(multipart 아님) → 422(file · reason) → 404 · 글도 같다 */
export function replaceBizCert(
  cookie: string | undefined,
  id: string,
  form: { file: File | null; bytes: Uint8Array | null; reason: unknown } | null,
  key: string | null
): MockResponse<AccountDetail, Problem> {
  const e = enter(cookie, "biz_cert")
  if (e.fail) return e.fail
  if (!form)
    return badRequest(
      "사업자등록증 파일(file)과 수정 사유(reason)를 multipart로 보내 주십시오."
    )
  const { file, bytes } = form
  const type = bytes?.length ? sniffCert(bytes) : null
  const reason = typeof form.reason === "string" ? form.reason.trim() : ""
  const errors: FieldError[] = []
  if (!file || !bytes?.length)
    errors.push({
      field: "file",
      message: "사업자등록증 파일(JPG · PNG)을 선택해 주십시오.",
    })
  else if (bytes.length > BIZ_CERT_MAX)
    errors.push({
      field: "file",
      message: "파일이 4MB를 넘습니다. 크기를 줄여 다시 올려 주십시오.",
    })
  else if (!type)
    errors.push({
      field: "file",
      message:
        "JPG · PNG 사진만 올릴 수 있습니다. 사진 파일을 선택해 다시 올려 주십시오.",
    })
  if (reason.length < 2 || reason.length > 200)
    errors.push({
      field: "reason",
      message:
        "수정 사유를 2-200자로 적어 주십시오(예: 사업자등록증 재발급본을 메일로 받음). 감사 기록에 남습니다.",
    })
  if (errors.length || !file || !bytes || !type) return invalid(errors)
  return once<AccountDetail, Problem>(
    `biz-cert:${id}:${e.me.id}`,
    key,
    {
      name: file.name,
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      reason,
    },
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      const s = state()
      const was = s.bizCertReplaced.get(a.id)
      const oldName =
        was?.name ?? s.signupMeta.get(a.id)?.bizCert.name ?? "(없음)"
      const oldId = was?.fileId ?? "-"
      const fileId = `up-${randomBytes(12).toString("base64url")}`
      s.bizCertReplaced.set(a.id, {
        fileId,
        name: file.name,
        contentType: type,
        bytes,
      })
      record(
        e.me,
        "account.biz_cert_replace",
        { type: "account", id: a.id, label: a.company.name },
        `사업자등록증 ${oldName}(${oldId}) → ${file.name}(${fileId}) — 사유: ${reason}`
      )
      return ok(detailOf(a))
    }
  )
}

// ── 가격 조건 영향 수(1.10.0 · 정책 ⑰ · 마-21 · 라-14) ─────────────────

/** 거래처 장바구니 · 견적함 줄(상품 id) — 어드민 목은 바꾸지 않아 목 데이터 사본 그대로 읽는다(lib/mock/store.ts 머리) */
const linesOf = (table: Record<string, { productId: string }[]>, id: string) =>
  (table[id] ?? []).map((l) => l.productId)

/** GET /admin/accounts/{id}/pricing/impact — 읽기만 · 운영자도. 셈은 백엔드 pricingImpact와 같다(판매 가능 → 불가가 되는 상품의 줄 · 진행 중 견적) */
export function pricingImpact(
  cookie: string | undefined,
  id: string,
  query: { mode?: string; except?: string[]; categories?: string[] },
  st?: BizState
): MockResponse<PricingImpact> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { mode } = query
  if (mode !== "all" && mode !== "categories")
    return badRequest("방식(mode)은 all · categories 가운데 하나입니다.")
  const except = query.except ?? []
  if (except.length > 200)
    return badRequest("뺄 상품(except)은 200개까지입니다.")
  const a = byId(id)
  if (!a) return notFound(id)
  const probe: StoredAccount = {
    ...a,
    offer:
      mode === "all"
        ? { all: true, except }
        : { categories: query.categories ?? [] },
  }
  const s = state()
  const lost = new Set(
    s.products
      .filter((p) => offered(a, p) && !offered(probe, p))
      .map((p) => p.id)
  )
  // 지워지는 판매 제한 — 전체 → 고른 분류면 지금 뺀 상품 전부 · 전체 그대로면 목록에서 빠지는 것
  const restrictionsDropped =
    "all" in a.offer
      ? mode === "categories"
        ? a.offer.except.length
        : a.offer.except.filter((x) => !except.includes(x)).length
      : 0
  return ok({
    // 바꾼 뒤 살 수 있는 상품 수(1.11.0 · 자 — 공개 대상 「고른 거래처만」까지 · AccountSummary.offeredCount와 같은 셈 · 백엔드와 같음)
    offeredCount: s.products.filter((p) => offered(probe, p)).length,
    restrictionsDropped,
    cartLines: linesOf(fixture.carts, a.id).filter((x) => lost.has(x)).length,
    basketLines: linesOf(fixture.quoteBaskets, a.id).filter((x) => lost.has(x))
      .length,
    openQuotes: s.quotes.filter(
      (q) =>
        q.accountId === a.id &&
        (q.status === "requested" || q.status === "offered") &&
        q.lines.some((l) => lost.has(l.productId))
    ).length,
  })
}
