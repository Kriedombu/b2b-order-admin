// 목 CSV 가져오기(계약 1.10.0) — 공급가 올리기 · 내려받기(요청서 1-①) · 주문 일괄 등록(요청서 3). 백엔드 src/admin/imports.ts와 같은 규칙 · 같은 글
//  - 엔진(파일 읽기 · 미리 보기 저장 · 만든 관리자만 · 10분 · 지문)은 lib/mock/import-engine.ts(도메인 없음)
//  - 공급가: 사업자등록번호(승인 · 정지 거래처 · 하이픈 있어도 됨) · 품번(있는 상품 — 판매 중지도) · 공급가(1-10억 정수 = 정함 · 「-」 = 지움 · 빈 칸 = 오류).
//    살 수 없는 상품(판매 상품 · 공개 대상)의 공급가는 오류 · 같은 거래처 · 품번 두 번은 뒤 줄이 오류.
//    상한(6차 고침 12 · 백엔드와 같다): 파일 4MiB · 줄 수 상한 없음 · 바뀌는 줄 1,000(넘으면 422 file) · 미리 보기 rows는 바뀜 · 오류만(그대로는 counts.same 수만)
//    반영: 거래처마다 판 번호를 견주고(지문) 바뀐 거래처만 판 번호 +1 · 감사 「가격 바꿈」(account.pricing — 출처 CSV) 거래처마다 한 줄
//  - 내려받기: accountId면 그 거래처가 살 수 있는 상품 전부(공급가 없으면 「-」) · 없으면 정한 공급가 줄만 · 상호 · 품번순 · 운영자도 · 감사 excel.prices
//  - 주문 일괄 등록: 주문 묶음이 같은 줄 = 한 주문 · 승인 거래처(정지는 오류) · 그 거래처가 살 수 있는 상품(판매 중지 · 판매 상품 · 공개 대상) · MOQ · 주문 단위 · 재고(파일 안 같은 상품 합) ·
//    받는 곳(받는 분 ~ 메모)은 묶음 첫 줄 값 · 다른 줄은 비우거나 같게 · 단가는 그 거래처의 지금 단가 · 무통장 · 입금 대기(결정 ⑤) · 1,000줄 · 200주문.
//    반영: 걸린 거래처(상태 · 판 번호) · 상품(재고 · 판매 · MOQ · 단위 · 기본가) 지문 → 전부 또는 아무것도 · priceSource admin · createdBy(만든 관리자 이름) · 약관 동의 빈 목록 ·
//    재고 차감 · 이력 한 줄 · 감사 「주문 일괄 등록」(order.import) 한 줄. 거래처에 가는 주문 메일(결정 ⑥)은 백엔드 몫(어드민 목은 메일을 보내지 않는다)
import type {
  OrderImportPreview,
  OrderImportResult,
  PriceImportPreview,
  PriceImportResult,
  Problem,
  UploadRejected,
} from "@/lib/api/types"
import {
  formatBizNo,
  ORDER_IMPORT_CSV_HEADERS,
  PRICE_CHANGES_MAX,
  PRICE_TOO_BIG,
  PRICE_UPLOAD_MAX_BYTES,
  PRICE_CSV_CLEAR,
  PRICE_CSV_HEADERS,
  totalsOf,
} from "@/lib/b2b"
import { fileSafe, toCsv } from "@/lib/csv"

import { record } from "./audit"
import { badRequest, failure, type BizState } from "./biz"
import { offered, priceFor } from "./dealers"
import { once, ok, okFile, problem, type MockResponse } from "./http"
import {
  invalidFile,
  needKey,
  readCsvFile,
  savePlan,
  takePlan,
  type CsvForm,
} from "./import-engine"
import { enter } from "./session"
import {
  endOfKstDay,
  kstYymmdd,
  state,
  type StoredAccount,
  type StoredOrder,
  type StoredProduct,
} from "./store"

const MONEY_MAX = 1_000_000_000

/** 수식 주입 막이(내려받을 때 붙인 ')를 떼고 앞뒤 빈칸을 뺀다 · 글자 칸 ="…"(우리 양식 · 내려받기의 asText — 엑셀이 앞 0을 떼지 않게)는 벗긴다(6차 고침 13 · 백엔드와 같은 규칙) */
const clean = (v: string | undefined) => {
  const t = (v ?? "").trim()
  const text = /^="(.*)"$/.exec(t)
  if (text) return text[1].trim()
  return /^'[=+\-@\t\r]/.test(t) ? t.slice(1) : t
}
/** 우편번호 — 엑셀이 앞 0을 뗀 네 자리(06236 → 6236)는 앞에 0을 채운다(6차 고침 13) */
const zipOf = (v: string) => (/^[0-9]{4}$/.test(v) ? `0${v}` : v)
/** 승인 · 정지 거래처(공급가를 정할 수 있는 거래처) */
const dealerByBiz = () =>
  new Map(
    state()
      .accounts.filter(
        (a) => a.status === "approved" || a.status === "suspended"
      )
      .map((a) => [a.company.bizNo, a])
  )
const tokenOf = (body: unknown) => {
  const t = (body as { token?: unknown } | null)?.token
  return typeof t === "string" ? t : null
}

// ── 공급가(요청서 1-①) ───────────────────────────────────────────────

type PricePlan = {
  accountId: string
  productId: string
  price: number | null
}[]
const PRICE_STALE =
  "미리 보기 뒤 거래처나 상품이 바뀌었거나 10분이 지났습니다. 파일을 다시 올려 미리 보기를 확인한 뒤 반영하십시오."

/** 지문 — 바뀌는 거래처의 가격 조건 판 번호 */
const pricePrint = (plan: PricePlan) => {
  const ids = [...new Set(plan.map((x) => x.accountId))].sort()
  return JSON.stringify(
    ids.map((id) => {
      const a = state().accounts.find((x) => x.id === id)
      return [
        id,
        a && (a.status === "approved" || a.status === "suspended")
          ? a.pricingVersion
          : null,
      ]
    })
  )
}

/** POST /admin/excel/prices/preview — 200 · 422(file) */
export function previewPriceImport(
  cookie: string | undefined,
  form: CsvForm,
  st?: BizState
): MockResponse<PriceImportPreview, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const lines = readCsvFile(form, PRICE_CSV_HEADERS, "공급가", {
    bytes: PRICE_UPLOAD_MAX_BYTES,
    rows: null,
    tooBig: PRICE_TOO_BIG,
  })
  if (!Array.isArray(lines)) return lines
  const s = state()
  const byBiz = dealerByBiz()
  const bySku = new Map(s.products.map((p) => [p.sku, p]))
  const seen = new Set<string>()
  const plan: PricePlan = []
  const rows: PriceImportPreview["rows"] = []
  for (const { cells, line } of lines) {
    const bizRaw = clean(cells[0])
    const sku = clean(cells[2]).toUpperCase()
    const priceRaw = clean(cells[4])
    const errors: string[] = []
    const acc: StoredAccount | null =
      byBiz.get(bizRaw.replaceAll("-", "")) ?? null
    if (!acc)
      errors.push(
        `${line}행: 사업자등록번호 ${bizRaw || "(빈 칸)"}인 거래처(승인 · 정지)가 없습니다. 공급가 내려받기 양식의 번호를 쓰십시오.`
      )
    const p = bySku.get(sku) ?? null
    if (!p)
      errors.push(`${line}행: 품번 ${sku || "(빈 칸)"}인 상품이 없습니다.`)
    let price: number | null = null
    if (priceRaw === PRICE_CSV_CLEAR) price = null
    else if (/^[0-9]+$/.test(priceRaw.replaceAll(",", ""))) {
      price = Number(priceRaw.replaceAll(",", ""))
      if (price < 1 || price > MONEY_MAX) {
        errors.push(
          `${line}행: 공급가는 1-${MONEY_MAX.toLocaleString("ko-KR")}원 정수 또는 「-」(지움)입니다.`
        )
        price = null
      }
    } else
      errors.push(
        `${line}행: 공급가 「${priceRaw || "(빈 칸)"}」 — 1-${MONEY_MAX.toLocaleString("ko-KR")}원 정수를 넣거나 지우려면 「-」를 넣으십시오.`
      )
    if (acc && p && price !== null && !offered(acc, p))
      errors.push(
        `${line}행: ${p.sku}는 이 거래처가 살 수 없는 상품입니다(판매 상품 · 공개 대상). 거래처의 판매 상품을 먼저 여십시오.`
      )
    if (acc && p) {
      const k = `${acc.id}:${p.id}`
      if (seen.has(k))
        errors.push(
          `${line}행: 같은 거래처 · 품번이 앞 줄에 있습니다(뒤 줄이 오류).`
        )
      seen.add(k)
    }
    const from = acc && p ? (acc.contractPrices[p.id] ?? null) : null
    const kind = errors.length ? "error" : from === price ? "same" : "change"
    if (kind === "change")
      plan.push({ accountId: acc!.id, productId: p!.id, price })
    rows.push({
      line,
      bizNo: bizRaw,
      sku,
      companyName: acc?.company.name ?? null,
      productName: p?.name ?? null,
      from,
      to: errors.length ? null : price,
      kind,
      errors,
    })
  }
  const counts = {
    change: rows.filter((r) => r.kind === "change").length,
    same: rows.filter((r) => r.kind === "same").length,
    error: rows.filter((r) => r.kind === "error").length,
  }
  if (counts.change > PRICE_CHANGES_MAX)
    return invalidFile(
      `바뀌는 공급가가 ${counts.change.toLocaleString("ko-KR")}줄입니다. 한 번에 ${PRICE_CHANGES_MAX.toLocaleString("ko-KR")}줄까지 올릴 수 있습니다 — 나눠서 올려 주십시오(바뀌지 않는 줄은 세지 않습니다).`
    )
  const token = savePlan(
    "prices",
    e.me.id,
    counts.error > 0,
    pricePrint(plan),
    plan
  )
  return ok({
    token,
    counts,
    accounts: new Set(plan.map((x) => x.accountId)).size,
    // 줄 목록은 바뀜 · 오류만(그대로인 줄은 수만 — 백엔드와 같은 꼴)
    rows: rows.filter((r) => r.kind !== "same"),
  })
}

/** POST /admin/excel/prices/apply — 200 · 400 · 403 IMPORT_FORBIDDEN · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS */
export function applyPriceImport(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<PriceImportResult, UploadRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key) return needKey()
  const token = tokenOf(body)
  if (!token) return badRequest("미리 보기 token을 보내 주십시오.")
  return once<PriceImportResult, UploadRejected | Problem>(
    `price-import:${e.me.id}`,
    key,
    { token },
    () => {
      const t = takePlan<PricePlan>(
        "prices",
        e.me,
        token,
        pricePrint,
        PRICE_STALE
      )
      if (!("plan" in t)) return t
      const s = state()
      const ids = [...new Set(t.plan.map((x) => x.accountId))].sort()
      for (const id of ids) {
        const a = s.accounts.find((x) => x.id === id)!
        const mine = t.plan.filter((x) => x.accountId === id)
        for (const x of mine)
          if (x.price === null) delete a.contractPrices[x.productId]
          else a.contractPrices[x.productId] = x.price
        a.pricingVersion++
        const set = mine.filter((x) => x.price !== null).length
        record(
          e.me,
          "account.pricing",
          { type: "account", id: a.id, label: a.company.name },
          `공급가 ${mine.length}건 바꿈(CSV 올리기 — 정함 ${set} · 지움 ${mine.length - set})`
        )
      }
      t.done()
      return ok({ accounts: ids.length, changed: t.plan.length })
    }
  )
}

/** GET /admin/excel/prices — CSV(공급가 올리기 양식) · 200 · 404 */
export function exportPrices(
  cookie: string | undefined,
  accountId: string | undefined
): MockResponse<string> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  const s = state()
  const live = (a: StoredAccount) =>
    a.status === "approved" || a.status === "suspended"
  let rows: (string | number)[][]
  if (accountId) {
    const a = s.accounts.find((x) => x.id === accountId)
    if (!a || !live(a))
      return problem(
        404,
        "NOT_FOUND",
        "거래처를 찾을 수 없습니다",
        `${accountId} 거래처가 없습니다. 목록에서 다시 찾아 주십시오.`
      )
    rows = s.products
      .filter((p) => offered(a, p))
      .sort((x, y) => x.sku.localeCompare(y.sku))
      .map((p) => [
        formatBizNo(a.company.bizNo),
        a.company.name,
        p.sku,
        p.name,
        a.contractPrices[p.id] ?? PRICE_CSV_CLEAR,
      ])
  } else
    rows = s.accounts
      .filter(live)
      .sort((x, y) => x.company.name.localeCompare(y.company.name, "ko"))
      .flatMap((a) =>
        s.products
          .filter((p) => a.contractPrices[p.id] != null)
          .sort((x, y) => x.sku.localeCompare(y.sku))
          .map((p) => [
            formatBizNo(a.company.bizNo),
            a.company.name,
            p.sku,
            p.name,
            a.contractPrices[p.id],
          ])
      )
  record(
    e.me,
    "excel.prices",
    { type: "account", id: accountId ?? "export", label: "공급가 내려받기" },
    `공급가 ${rows.length}줄을 내려받음${accountId ? ` — 거래처 ${accountId}` : ""}`
  )
  // 거래처를 골랐으면 파일 이름에 상호(1.12.0 · 다 — 못 쓰는 글자 뺌 · 40자 · 백엔드 fileSafe와 같다)
  const party = accountId
    ? fileSafe(
        s.accounts.find((x) => x.id === accountId)?.company.name ?? "",
        accountId
      )
    : undefined
  return okFile(toCsv([[...PRICE_CSV_HEADERS], ...rows]), undefined, party)
}

// ── 주문 일괄 등록(요청서 3 · 결정 ⑤ ⑥) ──────────────────────────────

const QTY_MAX = 100_000_000
const INT_MAX = 2_147_483_647
const ORDERS_MAX = 200
/** 받는 분 · 연락처 · 우편번호 · 주소 · 상세 · 메모 칸 */
const SHIP_COLS = [4, 5, 6, 7, 8, 9] as const
/** 연락처 꼴(계약 PhoneInput — 0으로 시작 · 숫자 9-11자리 · 하이픈 자유 · 결정 ⑮) */
const PHONE = /^0[0-9]{1,2}-?[0-9]{3,4}-?[0-9]{4}$/
const ORDER_STALE =
  "미리 보기 뒤 거래처나 상품이 바뀌었거나 10분이 지났습니다. 파일을 다시 올려 미리 보기를 확인한 뒤 반영하십시오."

type Shipping = {
  receiver: string
  phone: string
  zip: string
  address: string
  detail: string | null
}
type OrderPlan = {
  group: string
  accountId: string
  items: { productId: string; quantity: number; packPrice: number }[]
  shipping: Shipping
  memo: string | null
}[]

/** 배송지 — 거래처 주문서와 같은 검사(백엔드 addressOf) · 틀리면 null */
function addressOf(v: Shipping): Shipping | null {
  const text = (t: string, min: number, max: number) =>
    t.length >= min && t.length <= max
  if (
    !text(v.receiver, 1, 30) ||
    !PHONE.test(v.phone) ||
    !/^[0-9]{5}$/.test(v.zip) ||
    !text(v.address, 1, 120) ||
    !(v.detail === null || v.detail.length <= 60)
  )
    return null
  return v
}

/** 지문 — 걸린 거래처(상태 · 판 번호) · 상품(재고 · 판매 중지 · MOQ · 단위 · 기본가) */
const orderPrint = (plan: OrderPlan) => {
  const s = state()
  const aids = [...new Set(plan.map((x) => x.accountId))].sort()
  const pids = [
    ...new Set(plan.flatMap((x) => x.items.map((i) => i.productId))),
  ].sort()
  return JSON.stringify({
    accounts: aids.map((id) => {
      const a = s.accounts.find((x) => x.id === id)
      return [id, a?.status ?? null, a?.pricingVersion ?? null]
    }),
    products: pids.map((id) => {
      const p = s.products.find((x) => x.id === id)
      return [
        id,
        p ? [p.stockQty, p.discontinued, p.moq, p.step, p.listPrice] : null,
      ]
    }),
  })
}

/** POST /admin/excel/orders/preview — 200 · 422(file) */
export function previewOrderImport(
  cookie: string | undefined,
  form: CsvForm,
  st?: BizState
): MockResponse<OrderImportPreview, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const lines = readCsvFile(form, ORDER_IMPORT_CSV_HEADERS, "주문")
  if (!Array.isArray(lines)) return lines
  const s = state()
  const byBiz = dealerByBiz()
  const bySku = new Map(s.products.map((p) => [p.sku, p]))
  const used = new Map<string, number>()
  type Group = {
    group: string
    first: string[]
    acc: StoredAccount | null
    lines: { p: StoredProduct; quantity: number }[]
    errors: string[]
    rowErrors: boolean
  }
  const groups = new Map<string, Group>()
  const rows: OrderImportPreview["rows"] = []
  for (const { cells, line } of lines) {
    const c = (i: number) => clean(cells[i])
    const group = c(0)
    const bizRaw = c(1)
    const sku = c(2).toUpperCase()
    const qtyRaw = c(3).replaceAll(",", "")
    const errors: string[] = []
    if (group.length < 1 || group.length > 50)
      errors.push(
        `${line}행: 주문 묶음을 1-50자로 넣어 주십시오(같은 값인 줄이 한 주문).`
      )
    const a = byBiz.get(bizRaw.replaceAll("-", "")) ?? null
    let acc: StoredAccount | null = null
    if (!a)
      errors.push(
        `${line}행: 사업자등록번호 ${bizRaw || "(빈 칸)"}인 거래처가 없습니다.`
      )
    else if (a.status !== "approved")
      errors.push(`${line}행: 정지된 거래처입니다 — 정지를 푼 뒤 등록하십시오.`)
    else {
      acc = a
      const grade = s.grades.find((x) => x.id === a.grade)
      if (!grade?.permissions.transfer)
        errors.push(
          `${line}행: 이 거래처의 등급은 무통장 입금을 쓸 수 없습니다(일괄 등록은 무통장 — 결정 ⑤).`
        )
    }
    const p = bySku.get(sku) ?? null
    if (!p)
      errors.push(`${line}행: 품번 ${sku || "(빈 칸)"}인 상품이 없습니다.`)
    else if (acc && (p.discontinued || !offered(acc, p)))
      errors.push(
        `${line}행: ${p.sku}는 이 거래처가 살 수 없는 상품입니다(판매 중지 · 판매 상품 · 공개 대상).`
      )
    const quantity = /^[0-9]+$/.test(qtyRaw) ? Number(qtyRaw) : null
    if (quantity === null || quantity < 1 || quantity > QTY_MAX)
      errors.push(
        `${line}행: 수량을 1-${QTY_MAX.toLocaleString("ko-KR")} 정수(묶음)로 넣어 주십시오.`
      )
    else if (p) {
      if (quantity < p.moq)
        errors.push(`${line}행: 최소 주문 ${p.moq}묶음 · 수량 ${quantity}`)
      else if (quantity % p.step)
        errors.push(
          `${line}행: 주문 단위 ${p.step}묶음의 배수로 · 수량 ${quantity}`
        )
      const total = (used.get(p.id) ?? 0) + quantity
      used.set(p.id, total)
      if (total > p.stockQty)
        errors.push(
          `${line}행: 재고 ${p.stockQty} · 수량 ${total}(파일 안 같은 상품 합)`
        )
    }
    // 묶음 — 거래처 · 받는 곳은 첫 줄 값, 다른 줄은 비우거나 같게
    let g = groups.get(group)
    if (!g && group) {
      g = {
        group,
        first: [...cells],
        acc,
        lines: [],
        errors: [],
        rowErrors: false,
      }
      groups.set(group, g)
    } else if (g) {
      const first = g.first
      if (acc && g.acc && acc.id !== g.acc.id)
        errors.push(`${line}행: 같은 주문 묶음에 다른 거래처가 있습니다.`)
      if (SHIP_COLS.some((i) => c(i) !== "" && c(i) !== clean(first[i])))
        errors.push(
          `${line}행: 받는 분 · 연락처 · 우편번호 · 주소 · 상세 · 메모는 묶음 첫 줄과 같게 하거나 비워 두십시오.`
        )
    }
    if (g) {
      if (errors.length) g.rowErrors = true
      else if (p && quantity !== null) g.lines.push({ p, quantity })
    }
    rows.push({
      line,
      group,
      bizNo: bizRaw,
      sku,
      quantity,
      kind: errors.length ? "error" : "ok",
      errors,
    })
  }
  if (groups.size > ORDERS_MAX)
    return invalidFile(
      `주문 묶음이 ${ORDERS_MAX}개를 넘습니다. 나눠서 올려 주십시오.`
    )
  const plan: OrderPlan = []
  const orders: OrderImportPreview["orders"] = []
  for (const g of groups.values()) {
    const f = (i: number) => clean(g.first[i])
    const shipping = addressOf({
      receiver: f(4),
      phone: f(5),
      zip: zipOf(f(6)),
      address: f(7),
      detail: f(8) || null,
    })
    if (!shipping)
      g.errors.push(
        "받는 분(30자) · 연락처(0으로 시작하는 번호) · 우편번호(숫자 5자리) · 주소(120자) · 상세(60자)를 묶음 첫 줄에서 확인해 주십시오."
      )
    const memo = f(9) || null
    if (memo && memo.length > 200) g.errors.push("메모는 200자까지입니다.")
    const acc = g.acc
    let total: number | null = null
    if (acc && g.lines.length) {
      const priced = g.lines.map((l) => ({
        packPrice: priceFor(acc, l.p).price.packPrice,
        quantity: l.quantity,
      }))
      if (priced.some((x) => x.packPrice < 1))
        g.errors.push("0원인 품목이 있습니다 — 거래처 가격을 확인하십시오.")
      total = totalsOf(priced, s.settings.vatRate).total
      if (total > INT_MAX)
        g.errors.push(
          `한 주문 합계는 ${INT_MAX.toLocaleString("ko-KR")}원을 넘을 수 없습니다 — 묶음을 나눠 주십시오.`
        )
    }
    const bad = g.errors.length > 0 || g.rowErrors
    if (!bad && acc && shipping)
      plan.push({
        group: g.group,
        accountId: acc.id,
        items: g.lines.map((l) => ({
          productId: l.p.id,
          quantity: l.quantity,
          packPrice: priceFor(acc, l.p).price.packPrice,
        })),
        shipping,
        memo,
      })
    orders.push({
      group: g.group,
      accountId: acc?.id ?? null,
      companyName: acc?.company.name ?? null,
      lineCount: g.lines.length,
      total: bad ? null : total,
      errors: g.errors,
    })
  }
  const errorRows = rows.filter((r) => r.kind === "error").length
  const hasErrors = errorRows > 0 || orders.some((o) => o.errors.length > 0)
  const token = savePlan("orders", e.me.id, hasErrors, orderPrint(plan), plan)
  return ok({
    token,
    counts: {
      orders: plan.length,
      lines: rows.length - errorRows,
      error: errorRows,
    },
    orders,
    rows,
  })
}

/** 다음 주문 번호 — 한국 날짜 yymmdd + 일련번호(목 데이터 번호 뒤로 · 겹치지 않게) */
function nextOrderNumber(now: number): string {
  const seq =
    Math.max(
      0,
      ...state().orders.map((o) => Number(o.number.split("-")[1]) || 0)
    ) + 1
  return `${kstYymmdd(now)}-${String(seq).padStart(4, "0")}`
}

/** POST /admin/excel/orders/apply — 200 · 400 · 403 IMPORT_FORBIDDEN · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS */
export function applyOrderImport(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<OrderImportResult, UploadRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key) return needKey()
  const token = tokenOf(body)
  if (!token) return badRequest("미리 보기 token을 보내 주십시오.")
  return once<OrderImportResult, UploadRejected | Problem>(
    `order-import:${e.me.id}`,
    key,
    { token },
    () => {
      const t = takePlan<OrderPlan>(
        "orders",
        e.me,
        token,
        orderPrint,
        ORDER_STALE
      )
      if (!("plan" in t)) return t
      const s = state()
      const now = Date.now()
      const at = new Date(now).toISOString()
      const made: OrderImportResult["orders"] = []
      for (const o of t.plan) {
        const lines = o.items.map((i) => {
          const p = s.products.find((x) => x.id === i.productId)!
          p.stockQty -= i.quantity
          return {
            productId: p.id,
            sku: p.sku,
            name: p.name,
            spec: p.spec,
            pack: { ...p.pack },
            packPrice: i.packPrice,
            quantity: i.quantity,
            lineTotal: i.packPrice * i.quantity,
            returnable: p.returnable,
          }
        })
        const number = nextOrderNumber(now)
        const order: StoredOrder = {
          id: `or-${number}`,
          number,
          accountId: o.accountId,
          status: "awaiting_payment",
          placedAt: at,
          lines,
          totals: totalsOf(lines, s.settings.vatRate),
          shipping: { ...o.shipping },
          memo: o.memo,
          priceSource: "admin",
          createdBy: e.me.name,
          quoteId: null,
          payment: {
            method: "transfer",
            status: "pending",
            paidAt: null,
            failReason: null,
            deadline: new Date(
              endOfKstDay(now, s.settings.transferDeadlineDays)
            ).toISOString(),
            refundedAt: null,
            refundedBy: null,
          },
          shipment: null,
          claim: null,
          history: [{ status: "awaiting_payment", at }],
          agreements: [],
          staffMemo: null,
        }
        s.orders.push(order)
        made.push({ group: o.group, id: order.id, number })
      }
      if (made.length)
        record(
          e.me,
          "order.import",
          { type: "order", id: "import", label: "주문 일괄 등록" },
          `주문 ${made.length}건을 등록함 — ${made[0].number} - ${made.at(-1)!.number}`
        )
      t.done()
      return ok({ created: made.length, orders: made })
    }
  )
}
