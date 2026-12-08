// 목 가입 신청(M02) — 계약 adminListSignups · adminGetSignup · adminGetSignupBizCert · decideSignup(등급 목록은 lib/mock/grades.ts)
//  - 가입 신청 = 승인 대기 · 반려 계정(lib/mock/store.ts accounts). 승인하면 같은 id로 거래처가 된다(목록에서 빠진다)
//  - decideSignup은 사용자 웹 시험 약속 testStaffDecideSignup(사용자 웹 lib/mock/staff.ts decideSignup)과 같은 칸을 바꾼다 — 어드민 화면 정리 §4
//    (계정 status · grade(없으면 B) · rejectReason · 승인이면 판매 가능 상품 전부). 거래처 메일(A16)은 목이 보내지 않는다(백엔드 몫)
//  - 상세 · 파일을 열면 감사 기록에 조회가 남는다(검수 7-5 — 담당자 연락처 · 사업자등록증은 개인정보)
//  - 승인 때 할인율(1.10.0 · 7-③ — 없거나 null이면 0 · 0원이 되는 상품이 생기면 422 · 백엔드 rateProblem과 같은 규칙)
//  - 거래처가 신청을 취소했으면(withdrawn · 1.10.0 정책 ⑬) 409 SIGNUP_CANCELED — 취소는 사용자 웹 연산이라 목에서는 검토 상태 canceled로 흉내 낸다
//  - 검토 상태: 목록 error · none · empty · long · many · resubmitted / 상세 error · long · resubmitted · rejected(승인 · 반려가 409) · canceled(409 SIGNUP_CANCELED)
import type {
  Problem,
  SignupDecided,
  SignupDecisionRejected,
  SignupDetail,
  SignupPage,
  SignupQuery,
  SignupSummary,
} from "@/lib/api/types"
import {
  DEFAULT_GRADE,
  formatRate,
  isSignupSort,
  isSignupStatus,
  REJECT_REASON_MAX,
  REJECT_REASON_MIN,
  SIGNUP_STATUSES,
  josa,
} from "@/lib/b2b"

import { record } from "./audit"
import { dealerMatches, DEALER_SEARCH_FIELDS, fieldProblem } from "./search"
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
import { enter } from "./session"
import { state, type StoredAccount, type StoredProduct } from "./store"

const isSignup = (a: StoredAccount) =>
  a.status === "pending" || a.status === "rejected"
const byId = (id: string) => state().accounts.find((a) => a.id === id)

const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "가입 신청을 찾을 수 없습니다",
    `${id} 가입 신청이 없습니다. 이미 승인돼 거래처가 됐거나 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )
const notPending = (
  a: StoredAccount
): MockResponse<never, SignupDecisionRejected> =>
  problem(
    409,
    "SIGNUP_NOT_PENDING",
    "이미 처리된 가입 신청입니다",
    a.status === "approved"
      ? `${josa(a.company.name, "은/는")} 이미 승인돼 거래처가 됐습니다. 다른 창에서 처리했을 수 있습니다. 거래처 화면에서 확인하십시오.`
      : `${josa(a.company.name, "은/는")} 이미 반려됐습니다. 거래처가 고쳐 다시 신청하면 승인 대기로 돌아옵니다.`
  ) as MockResponse<never, SignupDecisionRejected>

/** 거래처가 신청을 취소함(1.10.0 · 정책 ⑬ — 글 초안은 백엔드 변경안 9절) */
const canceled = (
  a: StoredAccount
): MockResponse<never, SignupDecisionRejected> =>
  problem(
    409,
    "SIGNUP_CANCELED",
    "거래처가 가입 신청을 취소했습니다",
    `${josa(a.company.name, "이/가")} 가입 신청을 취소했습니다. 목록을 새로고침해 주십시오.`
  ) as MockResponse<never, SignupDecisionRejected>

const RATE_ERR =
  "할인율은 0 이상 1 미만(0.075 = 7.5%) · 소수 넷째 자리(0.01%)까지입니다."
/** 할인율 검사(1.10.0 — 승인 때 7-③ · 가격 바꾸기 setAccountPricing) — 꼴이 틀리거나 0원이 되는 상품(판매 중 · 그 거래처 상품별 공급가가 없는 것 — 승인 직후는 공급가 없음)이 생기면 이유 글.
 *  백엔드 src/admin/dealers.ts rateProblem과 같다 */
export function rateProblem(
  rate: unknown,
  products: StoredProduct[],
  contract: Record<string, number> = {}
): string | null {
  if (
    typeof rate !== "number" ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate >= 1 ||
    Math.abs(rate * 10_000 - Math.round(rate * 10_000)) > 1e-9
  )
    return RATE_ERR
  if (rate === 0) return null
  const off = 10_000 - Math.round(rate * 10_000)
  const zero = products.filter(
    (p) =>
      !p.discontinued &&
      !Object.hasOwn(contract, p.id) &&
      Math.floor((p.listPrice * off) / 10_000) < 1
  )
  return zero.length
    ? `이 할인율이면 상품 ${zero.length}개가 0원이 됩니다(예: ${zero[0]!.sku}). 할인율을 낮추거나 그 상품에 공급가를 정해 주십시오.`
    : null
}

const RESUBMIT_REASON =
  "사업자등록증 파일의 번호를 읽을 수 없습니다. 선명한 파일로 다시 올려 주십시오."
const EPOCH = new Date(0).toISOString()

function summaryOf(a: StoredAccount): SignupSummary {
  const m = state().signupMeta.get(a.id)
  return {
    id: a.id,
    companyName: a.company.name,
    bizNo: a.company.bizNo,
    managerName: a.manager.name,
    status: a.status as SignupSummary["status"],
    appliedAt: m?.appliedAt ?? EPOCH,
    resubmitted: !!m?.previousRejectReason,
  }
}

function detailOf(a: StoredAccount): SignupDetail {
  const m = state().signupMeta.get(a.id)
  return {
    ...summaryOf(a),
    email: a.email,
    company: { ...a.company },
    manager: { ...a.manager },
    rejectReason: a.status === "rejected" ? a.rejectReason : null,
    previousRejectReason: m?.previousRejectReason ?? null,
    bizCert: {
      name: m?.bizCert.name ?? "사업자등록증.pdf",
      size: m?.bizCert.size ?? 0,
      contentType: m?.bizCert.contentType ?? "application/pdf",
      url: `/api/admin/signups/${encodeURIComponent(a.id)}/biz-cert`,
    },
  }
}

/** 많음(many) — 승인 대기 63건(쪽 넘김 · 거르기를 재려고). id는 목록에서만 보이는 견본이라 상세는 404 */
function manyRows(): SignupSummary[] {
  const t0 = Date.now()
  return Array.from({ length: 63 }, (_, i) => ({
    id: `acc-many-${String(i + 1).padStart(2, "0")}`,
    companyName: `견본포장 ${i + 1}호점`,
    bizNo: `999${String(8800000 + i * 7).padStart(7, "0")}`,
    managerName: `담당자${i + 1}`,
    status: i % 9 === 4 ? ("rejected" as const) : ("pending" as const),
    appliedAt: new Date(t0 - (i + 1) * 5 * 3_600_000).toISOString(),
    resubmitted: i % 11 === 3,
  }))
}

/** GET /admin/signups */
export function listSignups(
  cookie: string | undefined,
  query: SignupQuery,
  st?: BizState
): MockResponse<SignupPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, field, status, sort = "appliedAt" } = query
  const badField = fieldProblem(field, DEALER_SEARCH_FIELDS)
  if (badField) return badRequest(badField)
  if (status !== undefined && !isSignupStatus(status))
    return badRequest(
      `상태(status)는 ${SIGNUP_STATUSES.join(" · ")} 가운데 하나입니다.`
    )
  if (!isSignupSort(sort))
    return badRequest("정렬(sort)은 appliedAt · -appliedAt 가운데 하나입니다.")
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().accounts.filter(isSignup).map(summaryOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") rows = manyRows()
  if (st === "long")
    rows = rows.map((r) => ({
      ...r,
      companyName: LONG_COMPANY,
      managerName: "아주긴이름의담당자",
    }))
  if (st === "resubmitted")
    rows = rows.map((r) =>
      r.status === "pending" ? { ...r, resubmitted: true } : r
    )
  if (q) {
    const emails = new Map(state().accounts.map((a) => [a.id, a.email]))
    rows = rows.filter((r) =>
      dealerMatches(field, q, r, emails.get(r.id) ?? "")
    )
  }
  if (status) rows = rows.filter((r) => r.status === status)
  const dir = sort.startsWith("-") ? -1 : 1
  rows.sort(
    (a, b) =>
      (Date.parse(a.appliedAt) - Date.parse(b.appliedAt)) * dir ||
      a.id.localeCompare(b.id)
  )
  return ok(pageOf(rows, page, size))
}

/** GET /admin/signups/{id} — 보면 감사 기록에 「가입 신청 조회」 */
export function getSignup(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<SignupDetail> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const a = byId(id)
  if (!a || !isSignup(a)) return notFound(id)
  record(
    e.me,
    "signup.view",
    { type: "account", id: a.id, label: a.company.name },
    "가입 신청을 봄(사업자 정보 · 담당자 연락처)"
  )
  let d = detailOf(a)
  if (st === "long")
    d = {
      ...d,
      companyName: LONG_COMPANY,
      company: {
        ...d.company,
        name: LONG_COMPANY,
        address:
          "경기도 김포시 아주긴도로명주소로 1234번길 56-78 견본산업단지 제3공장동 지하 1층 물류창고 B-12호",
      },
      bizCert: {
        ...d.bizCert,
        name: "사업자등록증_주식회사아주긴이름을가진포장재산업소모품도매유통_2026년10월재발급본_스캔.pdf",
      },
    }
  if (st === "resubmitted" && a.status === "pending")
    d = { ...d, resubmitted: true, previousRejectReason: RESUBMIT_REASON }
  return ok(d)
}

/** GET /admin/signups/{id}/biz-cert — 목은 올린 파일 대신 견본 그림(SVG). 열면 감사 기록에 「사업자등록증 열람」 */
export function bizCertFile(
  cookie: string | undefined,
  id: string
): MockResponse<string> & { contentType?: string } {
  const e = enter(cookie)
  if (e.fail) return e.fail
  const a = byId(id)
  if (!a || !isSignup(a)) return notFound(id)
  record(
    e.me,
    "signup.file",
    { type: "account", id: a.id, label: a.company.name },
    "사업자등록증 파일을 열어 봄"
  )
  return {
    status: 200,
    ok: true,
    body: certSvg(a),
    contentType: "image/svg+xml",
  }
}

/** 견본 사업자등록증 그림(SVG) — 가입 신청 · 승인된 거래처(1.10.0 adminGetAccountBizCert — lib/mock/dealers.ts)가 같이 쓴다 */
export function certSvg(a: StoredAccount): string {
  const esc = (s: string) =>
    s.replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!
    )
  const no = a.company.bizNo
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" width="595" height="842" font-family="sans-serif">
<rect width="595" height="842" fill="#fff"/><rect x="24" y="24" width="547" height="794" fill="none" stroke="#999"/>
<text x="297" y="110" font-size="30" text-anchor="middle" font-weight="700">사업자등록증</text>
<text x="297" y="150" font-size="14" text-anchor="middle" fill="#a3201b">목(견본) 파일 — 실제 서류가 아닙니다</text>
<text x="80" y="240" font-size="16">등록번호 : ${no.slice(0, 3)}-${no.slice(3, 5)}-${no.slice(5)}</text>
<text x="80" y="280" font-size="16">상호 : ${esc(a.company.name)}</text>
<text x="80" y="320" font-size="16">대표자 : ${esc(a.company.ceo)}</text>
<text x="80" y="360" font-size="16">사업장 소재지 : ${esc(a.company.address)}</text>
</svg>`
  return svg
}

/** POST /admin/signups/{id}/decide — 200 SignupDecided · 404 · 409 SIGNUP_NOT_PENDING · 422(grade · reason) */
export function decideSignup(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<SignupDecided, SignupDecisionRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "승인이면 { approve: true, grade }, 반려면 { approve: false, reason }을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const d = {
    approve: b.approve,
    reason: b.reason,
    grade: b.grade,
    discountRate: b.discountRate,
  }
  if (typeof d.approve !== "boolean")
    return badRequest("approve(true · false)를 보내 주십시오.")
  return once<SignupDecided, SignupDecisionRejected | Problem>(
    `signup:${id}:${e.me.id}`,
    key,
    d,
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      if (st === "canceled" || a.status === "withdrawn") return canceled(a)
      if (st === "rejected" || a.status !== "pending")
        return notPending(st === "rejected" ? { ...a, status: "approved" } : a)
      const target = { type: "account", id: a.id, label: a.company.name }
      if (d.approve) {
        const grade =
          d.grade === undefined || d.grade === null ? DEFAULT_GRADE : d.grade
        const g = state().grades.find((x) => x.id === grade)
        if (!g)
          return invalid([
            { field: "grade", message: "등급을 목록에서 선택하십시오." },
          ])
        const rate = d.discountRate ?? 0
        const bad = rateProblem(rate, state().products)
        if (bad) return invalid([{ field: "discountRate", message: bad }])
        Object.assign(a, {
          status: "approved",
          grade: g.id,
          rejectReason: null,
          offer: { all: true, except: [] },
          discountRate: rate as number,
        })
        record(
          e.me,
          "signup.approve",
          target,
          `승인함 — 「${g.name}」 · 판매 가능 상품 전부${rate ? ` · 할인율 ${formatRate(rate as number)}` : ""}`
        )
        return ok({
          id: a.id,
          status: "approved",
          grade: g.id,
          rejectReason: null,
        })
      }
      const reason = typeof d.reason === "string" ? d.reason.trim() : ""
      if (reason.length < REJECT_REASON_MIN)
        return invalid([
          {
            field: "reason",
            message: `반려 사유를 ${REJECT_REASON_MIN}자 이상 적어 주십시오. 거래처가 가입 상태 화면에서 이 글을 그대로 읽고 고쳐 다시 신청합니다.`,
          },
        ])
      if (reason.length > REJECT_REASON_MAX)
        return invalid([
          {
            field: "reason",
            message: `반려 사유는 ${REJECT_REASON_MAX}자까지입니다. 줄여 주십시오.`,
          },
        ])
      Object.assign(a, { status: "rejected", rejectReason: reason })
      record(e.me, "signup.reject", target, `반려함 — 사유: ${reason}`)
      return ok({
        id: a.id,
        status: "rejected",
        grade: null,
        rejectReason: reason,
      })
    }
  )
}
