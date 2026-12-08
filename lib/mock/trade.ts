// 목 거래 — 견적(M06) · 주문(M07) · 결제 · 입금(M08). 계약 adminListQuotes · adminGetQuote · offerQuote · adminListOrders · adminGetOrder · updateOrder ·
// updateOrderStatus · updateShipment · confirmTransfer · adminListPayments
//  - 담당자 동작 셋은 사용자 웹 시험 약속(lib/mock/staff.ts — 읽기만)과 같은 칸을 바꾼다(어드민 화면 정리 §4):
//    offerQuote ↔ testStaffOfferQuote(줄마다 quotedPackPrice · validUntil · status offered) · confirmTransfer ↔ testStaffConfirmTransfer(결제 paid · paidAt · failReason null · 주문 paid)
//    updateOrderStatus ↔ testStaffAdvanceOrder(전이표 A41 — 취소 완료는 재고를 되돌리고 카드는 결제 취소 · 무통장은 환불 대기 · 반품 완료는 환불 대기 · 환불 완료는 결제만)
//  - 더한 것(계약 변경): 화면이 본 상태 from → 409 STATUS_CHANGED(MA29) · 되돌리기 둘(MA24 · CC-10 — 입금 확인 되돌리기는 최고 관리자만) · 송장 고치기(CC-11) · 담당자 메모(CC-09)
//  - 거래처에 가는 메일(A16 · MA20)은 사용자 웹 목에만 있다 — 어드민 목은 보내지 않는다(W4b 백엔드부터)
//  - 기한 지남(expired)은 저장하지 않고 조회 때 계산한다(사용자 웹과 같다). 입금 기한 작업(자동 취소)은 시스템 일 — 어드민 목에는 없다(결과만 본다)
//  - 검토 상태: 목록 error · none · empty · long · many / 상세 error · long / 명령 conflict(다른 창에서 이미 바뀜 — 409)
import type {
  AdminOrderAction,
  AdminOrderDetail,
  AdminOrderPage,
  AdminOrderRejected,
  AdminOrderSummary,
  AdminRole,
  AdminPaymentPage,
  AdminPaymentRow,
  AdminQuoteDetail,
  AdminQuotePage,
  AdminQuoteRejected,
  AdminQuoteSummary,
  FieldError,
  OrderQuery,
  OrderStatus,
  PaymentQuery,
  Problem,
  QuoteQuery,
  QuoteStatus,
} from "@/lib/api/types"
import {
  CARRIERS as CARRIER_NAMES,
  isCarrier,
  isOrderSort,
  isOrderStatus,
  isBank,
  isPaymentMethod,
  isPaymentSort,
  isPaymentStatus,
  isQuoteSort,
  isQuoteStatus,
  josa,
  ORDER_STATUS_LABEL,
  orderStatusLabel,
  PAYMENT_STATUS_LABEL,
  QUOTE_REPLY_MAX,
  QUOTE_VALID_DAYS_DEFAULT,
  REASON_INPUT_MAX,
  REASON_INPUT_MIN,
  STAFF_MEMO_MAX,
  totalsOf,
  TRACKING_PATTERN,
} from "@/lib/b2b"
import { formatDate, formatWon } from "@/lib/format"
import { can } from "@/lib/platform"

import { record } from "./audit"
import {
  badRequest,
  failure,
  invalid,
  LONG_COMPANY,
  pageOf,
  paging,
  type BizState,
} from "./biz"
import { offered, priceFor } from "./dealers"
import { once, ok, problem, type MockResponse } from "./http"
import { enter, forbidden } from "./session"
import {
  CARRIERS,
  endOfKstDay,
  kstYymmdd,
  state,
  type StoredAccount,
  type StoredOrder,
  type StoredQuote,
} from "./store"
import { matches } from "@/lib/mock/search"

const nowIso = () => new Date().toISOString()
const accountOf = (id: string) =>
  state().accounts.find((a) => a.id === id) as StoredAccount
const productOf = (id: string) => state().products.find((p) => p.id === id)
const vatRate = () => state().settings.vatRate
const LONG_NAME =
  "아주긴이름의친환경재생지크라프트택배박스특대형이중골판지보강형시험용상품"
/** 한국 시간 YYYY-MM-DD(기간 거르기 — 주문일) */
const kstDate = (iso: string) =>
  new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10)

// ── 견적(M06) ────────────────────────────────────────────────────────

/** 견적서 보냄 + 유효기한 지남이면 기한 지남(사용자 웹 quoteStatusOf와 같다) */
const quoteStatusOf = (q: StoredQuote): QuoteStatus =>
  q.status === "offered" &&
  q.validUntil !== null &&
  Date.now() > Date.parse(q.validUntil)
    ? "expired"
    : q.status

const quoteTotals = (q: StoredQuote) =>
  q.lines.every((l) => l.quotedPackPrice != null)
    ? totalsOf(
        q.lines.map((l) => ({
          packPrice: l.quotedPackPrice!,
          quantity: l.quantity,
        })),
        vatRate()
      )
    : null

function quoteSummaryOf(q: StoredQuote): AdminQuoteSummary {
  return {
    id: q.id,
    number: q.number,
    status: quoteStatusOf(q),
    requestedAt: q.requestedAt,
    accountId: q.accountId,
    companyName: accountOf(q.accountId).company.name,
    lineCount: q.lines.length,
    firstLineName: q.lines[0]?.snap.name ?? "",
    validUntil: q.validUntil,
    total: quoteTotals(q)?.total ?? null,
    orderId: q.orderId,
    // 전환 시각(1.10.0 · 마-06) — 그 주문을 받은 때
    convertedAt: q.orderId
      ? (state().orders.find((o) => o.id === q.orderId)?.placedAt ?? null)
      : null,
  }
}

/** 새로 쓰는 견적서의 유효기한 기본값 — 오늘 + 견적 유효 일수 24:00 한국 시간(MA06) */
const defaultValidUntil = () =>
  new Date(
    endOfKstDay(
      Date.now(),
      state().settings.quoteValidDays ?? QUOTE_VALID_DAYS_DEFAULT
    )
  ).toISOString()

/** 다시 요청으로 이어진 앞 · 뒤 견적(1.11.0 · 가) */
const nextOf = (q: StoredQuote) =>
  state().quotes.find((x) => x.previousQuoteId === q.id)
function quoteLinks(
  q: StoredQuote
): Pick<AdminQuoteDetail, "previousQuote" | "nextQuote"> {
  const prev = q.previousQuoteId
    ? state().quotes.find((x) => x.id === q.previousQuoteId)
    : undefined
  const next = nextOf(q)
  return {
    previousQuote: prev
      ? {
          id: prev.id,
          number: prev.number,
          status: quoteStatusOf(prev),
          rejectReason: prev.status === "rejected" ? prev.rejectReason : null,
        }
      : null,
    nextQuote: next
      ? { id: next.id, number: next.number, status: quoteStatusOf(next) }
      : null,
  }
}

function quoteDetailOf(q: StoredQuote): AdminQuoteDetail {
  const a = accountOf(q.accountId)
  const o = q.orderId
    ? state().orders.find((x) => x.id === q.orderId)
    : undefined
  return {
    ...quoteSummaryOf(q),
    // 1.10.0 — 담당자 답(9-②) · 거절 사유(9-①)
    reply: q.reply,
    rejectReason: q.status === "rejected" ? q.rejectReason : null,
    // 다시 요청으로 이어진 견적(1.11.0 · 가 — 원래 견적의 거절 사유까지 · 백엔드 quoteDetailOf와 같은 값)
    ...quoteLinks(q),
    // 품목 글은 요청 때 사본(1.12.0 · 가) · 지금 상태(공개 · 가격 · 판매 중지 · 재고)는 지금 상품에서 — 상품이 없으면 팔 수 없음(current null · 판매 중지 · 재고 0)
    lines: q.lines.map((l) => {
      const p = productOf(l.productId)
      const pr = p && offered(a, p) ? priceFor(a, p) : null
      return {
        productId: l.productId,
        sku: l.snap.sku,
        name: l.snap.name,
        spec: l.snap.spec,
        pack: { ...l.snap.pack },
        quantity: l.quantity,
        quotedPackPrice: l.quotedPackPrice,
        current: pr && { packPrice: pr.price.packPrice, source: pr.source },
        discontinued: p ? p.discontinued : true,
        stockQty: p ? p.stockQty : 0,
      }
    }),
    memo: q.memo,
    totals: quoteTotals(q),
    gradeName:
      state().grades.find((g) => g.id === a.grade)?.name ?? a.grade ?? "",
    defaultValidUntil: defaultValidUntil(),
    order: o
      ? { id: o.id, number: o.number, status: o.status, placedAt: o.placedAt }
      : null,
    // 보낸 이력 — 최근 판부터(판 번호는 보낸 순서)
    offers: q.offers
      .map((v, i, all) => ({
        no: i + 1,
        sentAt: v.sentAt,
        sentBy: v.sentBy,
        validUntil: v.validUntil,
        total: totalsOf(
          v.lines.map((l) => ({
            packPrice: l.quotedPackPrice,
            quantity:
              q.lines.find((x) => x.productId === l.productId)?.quantity ?? 0,
          })),
          vatRate()
        ).total,
        // 그 판과 함께 보낸 답(1.11.0 · 나 — 백엔드 offerRecords와 같은 규칙): 보낼 때 판에 넣은 답 ·
        // 1.11.0 전 판(목 데이터)은 답을 몰라 마지막 판만 견적의 답 · 그 앞은 null
        reply:
          v.reply !== undefined
            ? v.reply
            : i === all.length - 1
              ? q.reply
              : null,
        lines: v.lines.map((l) => ({ ...l })),
      }))
      .reverse(),
  }
}

const quoteNotFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "견적을 찾을 수 없습니다",
    `${id} 견적이 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )

/** 많음(many) — 견적 60건(쪽 넘김을 재려고). 목록에서만 보이는 견본이라 상세는 404 */
function manyQuotes(): AdminQuoteSummary[] {
  const base = state().quotes.map(quoteSummaryOf)
  return Array.from({ length: 60 }, (_, i) => {
    const b = base[i % base.length]
    return {
      ...b,
      id: `qz-${i + 1}`,
      number: `Q000000-${String(i + 1).padStart(3, "0")}`,
      requestedAt: new Date(Date.now() - i * 3_600_000).toISOString(),
    }
  })
}

const QUOTE_ORDER: Record<QuoteStatus, number> = {
  requested: 0,
  offered: 1,
  expired: 1,
  converted: 1,
  rejected: 1,
  withdrawn: 1,
}

/** GET /admin/quotes */
export function listQuotes(
  cookie: string | undefined,
  query: QuoteQuery,
  st?: BizState
): MockResponse<AdminQuotePage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, status, sort = "todo" } = query
  if (status !== undefined && !isQuoteStatus(status))
    return badRequest(
      "상태(status)는 requested · offered · converted · expired · rejected · withdrawn 가운데 하나입니다."
    )
  if (!isQuoteSort(sort))
    return badRequest(
      "정렬(sort)은 todo · requestedAt · -requestedAt 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().quotes.map(quoteSummaryOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") rows = manyQuotes()
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 2 === 0
        ? { ...r, companyName: LONG_COMPANY, firstLineName: LONG_NAME }
        : r
    )
  if (q) rows = rows.filter((r) => matches(q, r.number, r.companyName))
  if (status) rows = rows.filter((r) => r.status === status)
  const at = (r: AdminQuoteSummary) => Date.parse(r.requestedAt)
  rows.sort((a, b) =>
    sort === "requestedAt"
      ? at(a) - at(b)
      : sort === "-requestedAt"
        ? at(b) - at(a)
        : // 처리할 것 먼저 — 요청됨은 오래된 것부터(먼저 온 요청을 먼저) · 나머지는 최근 것부터
          QUOTE_ORDER[a.status] - QUOTE_ORDER[b.status] ||
          (a.status === "requested" ? at(a) - at(b) : at(b) - at(a))
  )
  return ok(pageOf(rows, page, size))
}

/** GET /admin/quotes/{id} */
export function getQuote(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<AdminQuoteDetail> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const q = state().quotes.find((x) => x.id === id)
  if (!q) return quoteNotFound(id)
  const d = quoteDetailOf(q)
  return ok(
    st === "long"
      ? {
          ...d,
          companyName: LONG_COMPANY,
          memo: "아주 긴 요청 메모가 화면을 깨지 않는지 보는 글입니다. ".repeat(
            10
          ),
          lines: d.lines.map((l) => ({ ...l, name: LONG_NAME })),
        }
      : d
  )
}

/** POST /admin/quotes/{id}/offer — 200 · 400 · 404 · 409 QUOTE_ALREADY_CONVERTED · 422 */
export function offerQuote(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminQuoteDetail, AdminQuoteRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "견적서(lines — 품목마다 productId · quotedPackPrice, validUntil)를 JSON 객체로 보내 주십시오."
    )
  const b = body as { lines?: unknown; validUntil?: unknown; reply?: unknown }
  if (!Array.isArray(b.lines))
    return badRequest("견적 품목(lines)은 배열로 보내 주십시오.")
  if (b.reply !== undefined && b.reply !== null && typeof b.reply !== "string")
    return badRequest("담당자 답(reply)은 글로 보내 주십시오.")
  return once<AdminQuoteDetail, AdminQuoteRejected | Problem>(
    `quote-offer:${id}:${e.me.id}`,
    key,
    b,
    () => {
      const q = state().quotes.find((x) => x.id === id)
      if (!q) return quoteNotFound(id)
      // 이미 전환됨 — 검사보다 먼저(시험 약속과 같은 순서)
      if (st === "conflict" || q.status === "converted")
        return problem(
          409,
          "QUOTE_ALREADY_CONVERTED",
          "이미 주문으로 전환된 견적입니다",
          "거래처가 이 견적서로 주문을 냈습니다. 견적서를 다시 보낼 수 없습니다 — 전환한 주문은 상세의 「전환 현황」에서 확인하십시오.",
          { quoteStatus: "converted" as QuoteStatus }
        ) as MockResponse<never, AdminQuoteRejected>
      if (q.status === "rejected" || q.status === "withdrawn")
        return quoteClosed(q)
      const requoted = requotedClosed(q)
      if (requoted) return requoted
      const sent = b.lines as {
        productId?: unknown
        quotedPackPrice?: unknown
      }[]
      const errors: FieldError[] = []
      const prices = new Map<string, number>()
      for (const l of q.lines) {
        const v = sent.find((x) => x.productId === l.productId)?.quotedPackPrice
        const p = productOf(l.productId)
        if (typeof v !== "number" || !Number.isInteger(v) || v < 0)
          errors.push({
            field: `lines.${l.productId}`,
            message: `${p?.sku ?? l.productId} 견적 단가를 0 이상 정수(원 · 묶음 하나)로 넣어 주십시오.`,
          })
        else prices.set(l.productId, v)
      }
      const until =
        typeof b.validUntil === "string" ? Date.parse(b.validUntil) : NaN
      if (Number.isNaN(until))
        errors.push({
          field: "validUntil",
          message: "유효기한을 날짜로 넣어 주십시오.",
        })
      else if (until <= Date.now())
        errors.push({
          field: "validUntil",
          message:
            "유효기한은 오늘 이후로 넣어 주십시오(지난 날짜면 거래처가 전환할 수 없습니다).",
        })
      // 담당자 답(1.10.0 · 9-② — 빈 글 · 없으면 null · 다시 보내면 새 답으로)
      const reply =
        typeof b.reply === "string" && b.reply.trim() ? b.reply.trim() : null
      if (reply && reply.length > QUOTE_REPLY_MAX)
        errors.push({
          field: "reply",
          message: "담당자 답변은 1,000자까지입니다. 줄여 주십시오.",
        })
      if (errors.length) return invalid(errors)
      q.reply = reply
      const again = q.status === "offered"
      for (const l of q.lines) l.quotedPackPrice = prices.get(l.productId)!
      q.validUntil = new Date(until).toISOString()
      q.status = "offered"
      q.offers.push({
        sentAt: nowIso(),
        sentBy: e.me.name,
        validUntil: q.validUntil,
        reply,
        lines: q.lines.map((l) => ({
          productId: l.productId,
          quotedPackPrice: l.quotedPackPrice!,
        })),
      })
      const t = quoteTotals(q)!
      record(
        e.me,
        "quote.offer",
        {
          type: "quote",
          id: q.id,
          label: `${q.number} ${accountOf(q.accountId).company.name}`,
        },
        `${again ? "견적서 다시 보냄" : "견적서 보냄"} — 합계 ${formatWon(t.total)}(부가세 포함) · 유효기한 ${formatDate(new Date(until - 1))}`
      )
      return ok(quoteDetailOf(q))
    }
  )
}

/** 끝난 견적(거절 · 거둠)이라 더 할 수 없음 — 409 QUOTE_CLOSED(1.10.0 — 백엔드 quoteClosed와 같은 글 · 거둠은 사용자 웹 연산이라 목에서는 목 데이터 qt-08로만) */
const quoteClosed = (q: StoredQuote) =>
  problem(
    409,
    "QUOTE_CLOSED",
    "이미 끝난 견적입니다",
    q.status === "withdrawn"
      ? "거래처가 견적 요청을 거뒀습니다. 목록을 새로고침해 주십시오."
      : "이미 거절한 견적입니다. 목록을 새로고침해 주십시오.",
    { quoteStatus: q.status as QuoteStatus }
  ) as MockResponse<never, AdminQuoteRejected>

/** 거래처가 같은 품목으로 다시 요청한 견적(1.11.0 · 가) — 보내기 · 거절 409 QUOTE_CLOSED(같은 품목 견적 두 건이 살아 있지 않게 · 백엔드 requotedClosed와 같은 글) */
const requotedClosed = (q: StoredQuote) => {
  const nx = nextOf(q)
  return nx
    ? (problem(
        409,
        "QUOTE_CLOSED",
        "이미 끝난 견적입니다",
        `거래처가 같은 품목으로 다시 요청했습니다. 새 견적 ${nx.number}에서 처리하십시오.`,
        { quoteStatus: quoteStatusOf(q) }
      ) as MockResponse<never, AdminQuoteRejected>)
    : null
}

/** 시험 도구 — 거래처의 「같은 품목으로 다시 요청」(사용자 웹 연산 requoteQuote · 1.11.0 · 가)을 목에서 흉내(어드민 목에는 거래처 세션이 없다).
 *  검토 모드의 POST /api/admin/review/requote(계약 밖)가 부른다. 판정 차례 · 글은 백엔드 src/shop/quotes.ts requoteQuote와 같다:
 *  404 → 409 NOT_REQUOTABLE(요청됨 · 견적서 유효 · 전환됨 · 이미 다시 요청함 — nextQuoteId) → QUOTE_NOT_ALLOWED → LINE_UNAVAILABLE → QTY_RULE.
 *  새 견적은 같은 줄 순서 · 품목 · 수량 · 요청됨 · previousQuote = 원래 견적 */
export function requoteForReview(
  quoteId: string,
  memo: string | null
): MockResponse<{ id: string; number: string }, Problem> {
  const old = state().quotes.find((x) => x.id === quoteId)
  if (!old)
    return problem(
      404,
      "NOT_FOUND",
      "견적을 찾을 수 없습니다",
      "견적을 찾을 수 없습니다. 견적 내역에서 다시 찾아 주십시오."
    )
  const next = nextOf(old)
  const st = quoteStatusOf(old)
  if (!["rejected", "withdrawn", "expired"].includes(st) || next)
    return problem(
      409,
      "NOT_REQUOTABLE",
      "다시 요청할 수 없는 견적입니다",
      "진행 중이거나 이미 다시 요청한 견적입니다. 새로고침해 지금 상태를 확인해 주십시오.",
      next ? { nextQuoteId: next.id } : {}
    )
  const a = accountOf(old.accountId)
  const grade = state().grades.find((g) => g.id === a.grade)
  if (grade && !grade.permissions.quote)
    return problem(
      409,
      "QUOTE_NOT_ALLOWED",
      "견적을 요청할 수 없는 등급입니다",
      "이 거래처 등급은 견적 요청 권한이 없습니다."
    )
  const codes = old.lines.map((l) => {
    const p = productOf(l.productId)
    if (!p || p.discontinued || !offered(a, p)) return "LINE_UNAVAILABLE"
    if (l.quantity < p.moq || l.quantity % p.step) return "QTY_RULE"
    return null
  })
  if (codes.includes("LINE_UNAVAILABLE"))
    return problem(
      409,
      "LINE_UNAVAILABLE",
      "같은 품목으로 요청할 수 없습니다",
      "판매하지 않거나 공개되지 않은 품목이 있습니다. 견적함에 다시 담아 요청해 주십시오."
    )
  if (codes.includes("QTY_RULE"))
    return problem(
      409,
      "QTY_RULE",
      "주문 수량 기준이 바뀐 품목이 있습니다",
      "최소 주문 수량이나 주문 단위가 바뀌어 같은 수량으로 요청할 수 없습니다. 견적함에 다시 담아 요청해 주십시오."
    )
  const n = state().quotes.length + 1
  const now = Date.now()
  const q: StoredQuote = {
    id: `qt-${n}`,
    number: `Q${kstYymmdd(now)}-${String(n).padStart(3, "0")}`,
    accountId: a.id,
    status: "requested",
    rejectReason: null,
    reply: null,
    requestedAt: new Date(now).toISOString(),
    memo: memo?.trim() ? memo.trim() : null,
    validUntil: null,
    orderId: null,
    previousQuoteId: old.id,
    // 다시 요청도 새 요청 — 그 순간의 상품 값을 사본으로(옛 견적의 사본을 물려받지 않는다 · 1.12.0 · 가)
    lines: old.lines.map((l) => {
      const p = productOf(l.productId)
      return {
        productId: l.productId,
        quantity: l.quantity,
        quotedPackPrice: null,
        snap: p
          ? {
              sku: p.sku,
              name: p.name,
              spec: p.spec,
              pack: { per: p.pack.per, unit: p.pack.unit },
            }
          : l.snap,
      }
    }),
    offers: [],
  }
  state().quotes.push(q)
  return ok({ id: q.id, number: q.number }, 201)
}

/** POST /admin/quotes/{id}/reject — 견적 거절(1.10.0 · 9-①). 요청됨 · 견적서 보냄(기한 지남 포함)만 · 사유 2-200자 · 감사 quote.reject.
 *  검사 순서는 백엔드와 같다 — 400(reason 글 아님) → 422(길이) → 404 → 409(전환됨 QUOTE_ALREADY_CONVERTED · 거절 QUOTE_CLOSED) */
export function rejectQuote(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminQuoteDetail, AdminQuoteRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const raw = (body as { reason?: unknown } | null)?.reason
  if (typeof raw !== "string")
    return badRequest("거절 사유(reason)를 글로 보내 주십시오.")
  const reason = raw.trim()
  if (reason.length < REASON_INPUT_MIN || reason.length > REASON_INPUT_MAX)
    return invalid([
      {
        field: "reason",
        message: `거절 사유를 ${REASON_INPUT_MIN}자 이상 ${REASON_INPUT_MAX}자 이하로 넣어 주십시오. 거래처가 견적 상세에서 그대로 읽습니다.`,
      },
    ])
  return once<AdminQuoteDetail, AdminQuoteRejected | Problem>(
    `quote-reject:${id}:${e.me.id}`,
    key,
    { reason },
    () => {
      const q = state().quotes.find((x) => x.id === id)
      if (!q) return quoteNotFound(id)
      if (st === "conflict" || q.status === "converted")
        return problem(
          409,
          "QUOTE_ALREADY_CONVERTED",
          "이미 주문으로 전환된 견적입니다",
          "거래처가 이 견적서로 주문을 냈습니다. 거절할 수 없습니다 — 전환한 주문은 상세의 「전환 현황」에서 확인하십시오.",
          { quoteStatus: "converted" as QuoteStatus }
        ) as MockResponse<never, AdminQuoteRejected>
      if (q.status === "rejected" || q.status === "withdrawn")
        return quoteClosed(q)
      const requoted = requotedClosed(q)
      if (requoted) return requoted
      q.status = "rejected"
      q.rejectReason = reason
      record(
        e.me,
        "quote.reject",
        {
          type: "quote",
          id: q.id,
          label: `${q.number} ${accountOf(q.accountId).company.name}`,
        },
        `견적 거절 — 사유: ${reason}`
      )
      return ok(quoteDetailOf(q))
    }
  )
}

// ── 주문(M07) ────────────────────────────────────────────────────────

function paymentOf(o: StoredOrder) {
  return {
    method: o.payment.method,
    status: o.payment.status,
    amount: o.totals.total,
    depositTo:
      o.payment.method === "transfer"
        ? { ...state().settings.depositAccount }
        : null,
    // 결제 기한은 입금 대기 주문이면 수단과 상관없이(카드 미결제 · 결제 실패도 — 사용자 웹 · 계약 Payment.deadline과 같다)
    deadline: o.status === "awaiting_payment" ? o.payment.deadline : null,
    paidAt: o.payment.paidAt,
    failReason: o.payment.failReason,
    // 환불 칸(1.10.0 · R18 — 백엔드와 같은 규칙: 환불한 때가 있으면 주문 합계 전액)
    refundAmount: o.payment.refundedAt ? o.totals.total : null,
    refundedAt: o.payment.refundedAt,
  }
}

function orderSummaryOf(o: StoredOrder): AdminOrderSummary {
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    placedAt: o.placedAt,
    accountId: o.accountId,
    companyName: accountOf(o.accountId).company.name,
    total: o.totals.total,
    lineCount: o.lines.length,
    firstLineName: o.lines[0]?.name ?? "",
    payment: paymentOf(o),
    // 견적에서 온 주문(1.11.0 · 다 — 상세에서 요약으로 올림 · 백엔드 orderSummaryOf와 같은 값)
    quote: quoteRefOf(o.quoteId),
  }
}

/** 주문이 온 견적 { id · number } — 없으면 null(1.11.0 · 다 — 목록 · 상세 같은 칸) */
function quoteRefOf(id: string | null): AdminOrderSummary["quote"] {
  const q = id ? state().quotes.find((x) => x.id === id) : undefined
  return q ? { id: q.id, number: q.number } : null
}

/** 지금 담당자가 할 수 있는 것(MA08) — 전이표(A41) + 바로잡기(MA24) + 1.8.0(카드 결제 확인 B06 · 담당자 취소 Q09).
 *  입금 확인 되돌리기 · 담당자 취소는 최고 관리자에게만(결정 12-4) */
function actionsOf(o: StoredOrder, role: AdminRole): AdminOrderAction[] {
  const canRevert = can(role, "revert_payment")
  const out: AdminOrderAction[] = []
  const pay = o.payment
  if (o.status === "awaiting_payment" && pay.method === "transfer")
    out.push("confirm_transfer")
  if (o.status === "awaiting_payment" && pay.method === "card")
    out.push("confirm_card")
  if (o.status === "paid") out.push("prepare")
  if (o.status === "preparing") out.push("ship")
  if (o.status === "cancel_requested") out.push("complete_cancel")
  if (o.status === "return_requested") out.push("complete_return")
  // 요청 거절(1.10.0 · 6-① — 사유 필수 · 요청 전 상태로 · 백엔드와 같은 자리)
  if (o.status === "cancel_requested" || o.status === "return_requested")
    out.push("reject_claim")
  if (pay.status === "refund_pending") out.push("complete_refund")
  if (o.status === "shipped") out.push("edit_shipment")
  if (o.status === "preparing") out.push("revert_prepare")
  if (
    canRevert &&
    o.status === "paid" &&
    pay.method === "transfer" &&
    pay.status === "paid" &&
    Date.now() <= Date.parse(pay.deadline)
  )
    out.push("revert_transfer")
  // 맨 끝 — 주 단추가 되지 않게(입금 대기 · 결제 완료 · 출고 준비만 · 취소 요청 중은 「취소 완료」로)
  if (
    can(role, "cancel_order") &&
    (o.status === "awaiting_payment" ||
      o.status === "paid" ||
      o.status === "preparing")
  )
    out.push("cancel_order")
  return out
}

/** 계좌 번호 가림(계약 1.8.0 RefundAccount · B09) — 끝 4자리만 숫자 · 앞 숫자는 * · 하이픈 자리 그대로 */
export function maskAccountNumber(n: string): string {
  let keep = 4
  return [...n]
    .reverse()
    .map((c) => (/[0-9]/.test(c) ? (keep-- > 0 ? c : "*") : c))
    .reverse()
    .join("")
}

/** 응답의 요청 — 환불 계좌는 결제가 환불 대기일 때만 전체(관리자 · 결정 R05) */
function claimOf(o: StoredOrder): AdminOrderDetail["claim"] {
  if (!o.claim) return null
  const acc = o.claim.refundAccount
  const full = o.payment.status === "refund_pending"
  return {
    ...o.claim,
    refundAccount: acc && {
      ...acc,
      number: full ? acc.number : maskAccountNumber(acc.number),
      masked: !full,
    },
  }
}

function orderDetailOf(o: StoredOrder, role: AdminRole): AdminOrderDetail {
  const a = accountOf(o.accountId)
  return {
    // 요약에 견적(quote — 1.11.0 · 다)까지 들어 있다
    ...orderSummaryOf(o),
    lines: structuredClone(o.lines),
    totals: { ...o.totals },
    shipping: { ...o.shipping },
    memo: o.memo,
    priceSource: o.priceSource,
    shipment: o.shipment && { ...o.shipment },
    claim: claimOf(o),
    // 이력 사건 줄(1.10.0 · 마-11) — 저장하지 않은 줄은 상태 바뀜
    history: o.history.map((h) => ({ ...h, event: h.event ?? "status" })),
    // 1.10.0 — 환불 처리자(R18) · 일괄 등록한 관리자(요청서 3 — 거래처가 낸 주문은 null)
    refundedBy: o.payment.refundedBy,
    createdBy: o.createdBy ?? null,
    account: {
      id: a.id,
      companyName: a.company.name,
      managerName: a.manager.name,
      phone: a.manager.phone,
      email: a.email,
    },
    staffMemo: o.staffMemo,
    actions: actionsOf(o, role),
  }
}

const orderNotFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "주문을 찾을 수 없습니다",
    `${id} 주문이 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )

/** 거절 + 지금 상태(화면이 새 상태를 보인다 — MA29) */
const rejected = (
  o: StoredOrder,
  code: AdminOrderRejected["code"],
  title: string,
  detail: string,
  extra: { pgStatus?: string | null } = {}
) =>
  problem(409, code, title, detail, {
    orderStatus: o.status,
    paymentStatus: o.payment.status,
    ...extra,
  }) as MockResponse<never, AdminOrderRejected>

const orderTarget = (o: StoredOrder) => ({
  type: "order",
  id: o.id,
  label: `${o.number} ${accountOf(o.accountId).company.name}`,
})

/** 많음(many) — 주문 80건(쪽 넘김을 재려고). 목록에서만 보이는 견본이라 상세는 404 */
function manyOrders(): AdminOrderSummary[] {
  const base = state().orders.map(orderSummaryOf)
  return Array.from({ length: 80 }, (_, i) => {
    const b = base[i % base.length]
    return {
      ...b,
      id: `oz-${i + 1}`,
      number: `000000-${String(9000 + i)}`,
      placedAt: new Date(Date.now() - i * 5 * 3_600_000).toISOString(),
      total: b.total + i * 1000,
    }
  })
}

/** GET /admin/orders */
export function listOrders(
  cookie: string | undefined,
  query: OrderQuery,
  st?: BizState
): MockResponse<AdminOrderPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const {
    q: rawQ,
    accountId,
    status,
    method,
    from,
    to,
    sort = "-placedAt",
  } = query
  if (status !== undefined && !isOrderStatus(status))
    return badRequest("상태(status)는 주문 상태 가운데 하나입니다.")
  if (method !== undefined && !isPaymentMethod(method))
    return badRequest("결제 수단(method)은 transfer · card 가운데 하나입니다.")
  const day = /^\d{4}-\d{2}-\d{2}$/
  if (
    (from !== undefined && !day.test(from)) ||
    (to !== undefined && !day.test(to))
  )
    return badRequest("기간(from · to)은 YYYY-MM-DD입니다.")
  if (!isOrderSort(sort))
    return badRequest(
      "정렬(sort)은 -placedAt · placedAt · -total · total 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().orders.map(orderSummaryOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") rows = manyOrders()
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 2 === 0
        ? { ...r, companyName: LONG_COMPANY, firstLineName: LONG_NAME }
        : r
    )
  if (q) rows = rows.filter((r) => matches(q, r.number, r.companyName))
  // 거래처 거르기(1.10.0 · 13-③ — 거래처 상세 「주문 전체 보기」 · 없는 거래처면 빈 목록)
  if (accountId !== undefined)
    rows = rows.filter((r) => r.accountId === accountId)
  if (status) rows = rows.filter((r) => r.status === status)
  if (method) rows = rows.filter((r) => r.payment.method === method)
  if (from) rows = rows.filter((r) => kstDate(r.placedAt) >= from)
  if (to) rows = rows.filter((r) => kstDate(r.placedAt) <= to)
  const key = sort.replace("-", "") as "placedAt" | "total"
  const dir = sort.startsWith("-") ? -1 : 1
  rows.sort((a, b) => {
    const c =
      key === "total"
        ? a.total - b.total
        : Date.parse(a.placedAt) - Date.parse(b.placedAt)
    return c * dir || b.number.localeCompare(a.number)
  })
  return ok(pageOf(rows, page, size))
}

/** GET /admin/orders/{id} — 보면 감사 기록 「주문 조회」(배송지 · 환불 계좌 — 검수 7-5) */
export function getOrder(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<AdminOrderDetail> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const o = state().orders.find((x) => x.id === id)
  if (!o) return orderNotFound(id)
  record(e.me, "order.view", orderTarget(o), "주문 상세를 열었음")
  const d = orderDetailOf(o, e.me.role)
  return ok(
    st === "long"
      ? {
          ...d,
          companyName: LONG_COMPANY,
          // 일괄 등록 주문 꼴(1.10.0 — 관리자 등록 · 단가 근거 admin) — 화면 「관리자 등록(이름)」을 본다
          createdBy: e.me.name,
          priceSource: "admin" as const,
          account: { ...d.account, companyName: LONG_COMPANY },
          lines: d.lines.map((l) => ({ ...l, name: LONG_NAME })),
          memo: "아주 긴 배송 요청이 화면을 깨지 않는지 보는 글입니다. ".repeat(
            6
          ),
        }
      : d
  )
}

/** PATCH /admin/orders/{id} — 담당자 메모(빈 글이면 지움) */
export function updateOrder(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const b = (body ?? {}) as { staffMemo?: unknown }
  if (
    !("staffMemo" in b) ||
    (b.staffMemo !== null && typeof b.staffMemo !== "string")
  )
    return badRequest("관리자 메모(staffMemo — 글 또는 null)를 보내 주십시오.")
  return once<AdminOrderDetail, Problem>(
    `order-memo:${id}:${e.me.id}`,
    key,
    b,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      const text = typeof b.staffMemo === "string" ? b.staffMemo.trim() : ""
      if (text.length > STAFF_MEMO_MAX)
        return invalid([
          {
            field: "staffMemo",
            message: `관리자 메모는 ${STAFF_MEMO_MAX}자까지입니다. 줄여 주십시오.`,
          },
        ])
      const next = text || null
      if (next !== o.staffMemo) {
        o.staffMemo = next
        record(
          e.me,
          "order.memo",
          orderTarget(o),
          next ? "관리자 메모를 고침" : "관리자 메모를 지움"
        )
      }
      return ok(orderDetailOf(o, e.me.role))
    }
  )
}

function move(o: StoredOrder, status: OrderStatus) {
  o.status = status
  o.history.push({ status, at: nowIso() })
}
/** 재고 되돌리기(A27 — 취소 완료) */
function restock(o: StoredOrder) {
  for (const l of o.lines) {
    const p = productOf(l.productId)
    if (p) p.stockQty += l.quantity
  }
}

/** 요청 전 상태(1.10.0 · 6-①) — 이력에서 마지막 요청 줄의 바로 앞 상태(백엔드는 요청 기록 표에 둔다 · 목은 이력으로 셈) */
function beforeClaim(o: StoredOrder): OrderStatus {
  const i = o.history.findLastIndex((h) => h.status === o.status)
  const prev = o.history
    .slice(0, Math.max(i, 0))
    .findLast((h) => h.status !== o.status)
  return prev?.status ?? (o.status === "return_requested" ? "shipped" : "paid")
}

/** POST /admin/orders/{id}/claim/reject — 취소 · 반품 요청 거절(1.10.0 · 6-①). 사유 2-200자 · 요청 전 상태로 · claim null · 이력 claim_rejected · 재고 · 결제 그대로 · 감사 order.claim_reject.
 *  검사 순서는 백엔드와 같다 — 400 → 422 → 404 → 409 TRANSITION_NOT_ALLOWED(열린 요청 없음) */
export function rejectClaim(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const raw = (body as { reason?: unknown } | null)?.reason
  if (typeof raw !== "string")
    return badRequest("거절 사유(reason)를 글로 보내 주십시오.")
  const reason = raw.trim()
  if (reason.length < REASON_INPUT_MIN || reason.length > REASON_INPUT_MAX)
    return invalid([
      {
        field: "reason",
        message: `거절 사유를 ${REASON_INPUT_MIN}자 이상 ${REASON_INPUT_MAX}자 이하로 넣어 주십시오. 거래처가 주문 상세에서 그대로 읽습니다.`,
      },
    ])
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `claim-reject:${id}:${e.me.id}`,
    key,
    { reason },
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      // 다른 곳에서 이미 처리됨(검토 상태 conflict — 다른 담당자가 먼저 취소 완료한 꼴)
      const now =
        st === "conflict" ? ({ ...o, status: "canceled" } as StoredOrder) : o
      if (
        now.status !== "cancel_requested" &&
        now.status !== "return_requested"
      )
        return rejected(
          now,
          "TRANSITION_NOT_ALLOWED",
          "열린 요청이 없습니다",
          `이 주문은 「${ORDER_STATUS_LABEL[now.status]}」입니다. 거래처가 먼저 요청을 거뒀거나 이미 처리됐습니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )
      const kind = o.status === "cancel_requested" ? "취소" : "반품"
      const back = beforeClaim(o)
      o.status = back
      o.claim = null
      o.history.push({ status: back, at: nowIso(), event: "claim_rejected" })
      record(
        e.me,
        "order.claim_reject",
        orderTarget(o),
        `${kind} 요청 거절(→ ${ORDER_STATUS_LABEL[back]}) — 사유: ${reason}`
      )
      return ok(orderDetailOf(o, e.me.role))
    }
  )
}

/** 송장 칸 검사 — 맞으면 [택배사, 번호], 틀리면 칸 오류 */
function shipmentOf(
  raw: unknown,
  prefix: string
): [string, string] | FieldError[] {
  const s = (raw ?? {}) as { carrier?: unknown; trackingNo?: unknown }
  const no = typeof s.trackingNo === "string" ? s.trackingNo.trim() : ""
  const errors: FieldError[] = []
  if (!isCarrier(s.carrier))
    errors.push({
      field: `${prefix}carrier`,
      message: `택배사를 선택하십시오(${CARRIER_NAMES.join(" · ")}).`,
    })
  if (!TRACKING_PATTERN.test(no))
    errors.push({
      field: `${prefix}trackingNo`,
      message: "송장 번호는 숫자 · 하이픈 8-20자로 넣어 주십시오.",
    })
  return errors.length ? errors : [s.carrier as string, no]
}

const TO = [
  "preparing",
  "shipped",
  "canceled",
  "returned",
  "refunded",
  "paid",
  "awaiting_payment",
] as const
type To = (typeof TO)[number]
/** 넘길 수 있는 앞 상태(전이표 A41 + 되돌리기 MA24) — refunded는 결제만 보므로 없음 */
const FROM: Record<Exclude<To, "refunded">, OrderStatus> = {
  preparing: "paid",
  shipped: "preparing",
  canceled: "cancel_requested",
  returned: "return_requested",
  paid: "preparing",
  awaiting_payment: "paid",
}

/** POST /admin/orders/{id}/status — 200 · 400 · 403 · 404 · 409 · 422 */
export function updateOrderStatus(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const b = (body ?? {}) as { to?: unknown; from?: unknown; shipment?: unknown }
  const to = b.to as To
  if (!TO.includes(to))
    return badRequest(`넘길 상태(to)는 ${TO.join(" · ")} 가운데 하나입니다.`)
  if (b.from !== undefined && !isOrderStatus(b.from))
    return badRequest("화면이 본 상태(from)는 주문 상태 가운데 하나입니다.")
  // 입금 확인 되돌리기는 최고 관리자만(MA24 ③)
  if (to === "awaiting_payment" && !can(e.me.role, "revert_payment"))
    return forbidden("revert_payment")
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `order-status:${id}:${e.me.id}`,
    key,
    b,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      // 다른 창에서 이미 바뀜(MA29) — 검토 상태 conflict는 「다른 담당자가 먼저 넘긴」 꼴을 흉내 낸다
      if (st === "conflict" || (b.from !== undefined && b.from !== o.status)) {
        const now =
          st === "conflict" ? { ...o, status: "canceled" as const } : o
        return rejected(
          now as StoredOrder,
          "STATUS_CHANGED",
          "다른 곳에서 이미 바뀐 주문입니다",
          `이 주문은 지금 「${ORDER_STATUS_LABEL[now.status]}」입니다. 화면을 새로 고쳐 지금 상태를 확인한 뒤 다시 처리하십시오.`
        )
      }
      const before = o.status
      const said: string[] = []
      // 카드 결제의 취소 완료 · 환불 완료는 결제 대행사에 전액 취소를 요청한다(1.3.0 — 백엔드가 부른다). 목은 PG가 없어 늘 받아 준다 —
      // 검토 상태로 거절 · 응답 없음을 흉내 낸다. 둘 다 아무것도 바꾸지 않는다(검사는 앞의 전이표 검사 뒤에 — pgRefusal)
      const pgRefusal = () =>
        o.payment.method !== "card"
          ? null
          : st === "pg_fail"
            ? rejected(
                o,
                "PG_CANCEL_FAILED",
                "결제 대행사가 카드 취소를 받지 않았습니다",
                "환불할 수 있는 기간이 지났습니다. 주문 · 재고 · 결제는 그대로입니다. 결제 대행사 관리 화면에서 사유를 확인하십시오."
              )
            : st === "pg_down"
              ? problem(
                  502,
                  "PG_UNAVAILABLE",
                  "결제 대행사가 답하지 않았습니다",
                  "주문은 그대로입니다. 잠시 뒤 같은 단추를 다시 누르십시오 — 두 번 취소되지 않습니다."
                )
              : null

      if (to === "refunded") {
        // 환불 완료 — 주문 상태는 그대로, 결제만(A12 · A31)
        if (o.payment.status !== "refund_pending")
          return rejected(
            o,
            "TRANSITION_NOT_ALLOWED",
            "환불 대기 주문이 아닙니다",
            `결제가 지금 「${PAYMENT_STATUS_LABEL[o.payment.status]}」입니다. 환불 완료는 환불 대기일 때만 할 수 있습니다.`
          )
        const pg = pgRefusal()
        if (pg) return pg
        o.payment.status = "refunded"
        o.payment.refundedAt = nowIso()
        o.payment.refundedBy = e.me.name
        // 이력 사건 줄(1.10.0 마-11) — 주문 상태는 그대로
        o.history.push({ status: o.status, at: nowIso(), event: "refunded" })
        record(
          e.me,
          "order.status",
          orderTarget(o),
          `결제 환불 대기 → 환불 완료 — ${formatWon(o.totals.total)}`
        )
        return ok(orderDetailOf(o, e.me.role))
      }

      if (o.status !== FROM[to])
        return rejected(
          o,
          "TRANSITION_NOT_ALLOWED",
          "지금 상태에서는 할 수 없습니다",
          `이 주문은 「${ORDER_STATUS_LABEL[o.status]}」입니다. 「${ORDER_STATUS_LABEL[FROM[to]]}」에서만 ${josa(`「${ORDER_STATUS_LABEL[to]}」`, "으로/로")} ${to === "paid" || to === "awaiting_payment" ? "되돌릴" : "넘길"} 수 있습니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )

      if (to === "shipped") {
        const sh = shipmentOf(b.shipment, "shipment.")
        if (!Array.isArray(sh) || typeof sh[0] !== "string")
          return invalid(sh as FieldError[])
        const [carrier, trackingNo] = sh as [string, string]
        o.shipment = {
          carrier,
          trackingNo,
          trackingUrl: CARRIERS[carrier],
          shippedAt: nowIso(),
        }
        said.push(`송장 ${carrier} ${trackingNo}`)
      }
      if (to === "awaiting_payment") {
        // 입금 확인 되돌리기 — 무통장 · 출고 준비 전 · 입금 기한 안(지났으면 되돌리는 순간 자동 취소 대상)
        if (o.payment.method !== "transfer" || o.payment.status !== "paid")
          return rejected(
            o,
            "TRANSITION_NOT_ALLOWED",
            "무통장 입금으로 확인한 주문이 아닙니다",
            "입금 확인 되돌리기는 무통장 입금으로 결제 완료된 주문만 할 수 있습니다."
          )
        // 기한 그 순간(24:00)까지는 기한 안 — 사용자 웹 입금 기한 작업 · 시험 약속과 같은 경계(지나면 = 넘은 뒤)
        if (Date.now() > Date.parse(o.payment.deadline))
          return rejected(
            o,
            "REVERT_DEADLINE_PASSED",
            "입금 기한이 지나 되돌릴 수 없습니다",
            `입금 기한(${formatDate(Date.parse(o.payment.deadline) - 1)})이 지나, 되돌리면 바로 자동 취소 대상이 됩니다. 잘못 확인한 입금이면 거래처와 연락해 처리하고 관리자 메모에 남기십시오.`
          )
        o.payment.status = "pending"
        o.payment.paidAt = null
        // 무통장만 되돌리므로 판단 가 「입금 대기」(백엔드 23e9cc8과 같은 글)
        said.push("결제 완료 → 입금 대기")
      }

      if (to === "canceled") {
        const pg = pgRefusal()
        if (pg) return pg
      }
      move(o, to)
      if (to === "canceled") {
        // 취소 완료 — 재고를 되돌린다(A27). 카드는 결제 취소(PG — W4b · MA28), 무통장은 환불 대기(A12)
        restock(o)
        o.payment.status =
          o.payment.method === "card" ? "canceled" : "refund_pending"
        // 카드 결제 취소는 그 자리에서 돌려준 것 — 순매출은 처리한 날에 뺀다(MA14). 무통장은 환불 완료 때
        if (o.payment.method === "card" && o.payment.paidAt) {
          o.payment.refundedAt = nowIso()
          o.payment.refundedBy = e.me.name
        }
        said.push(
          `재고 되돌림 · 결제 ${o.payment.method === "card" ? "취소" : "환불 대기"}`
        )
      }
      // 반품 완료 — 환불 대기(A31). 돌아온 상품의 재고는 담당자가 검수 뒤 상품 화면에서(MA10)
      if (to === "returned") {
        o.payment.status = "refund_pending"
        said.push("결제 환불 대기")
      }
      record(
        e.me,
        "order.status",
        orderTarget(o),
        [
          // 상태 이름은 판단 가(무통장 입금 대기 · 카드 결제 대기 — 되돌리기 줄이 「결제 완료 → 입금 대기」)
          `${orderStatusLabel(before, o.payment.method)} → ${orderStatusLabel(to, o.payment.method)}`,
          ...said,
        ].join(" · ")
      )
      return ok(orderDetailOf(o, e.me.role))
    },
    // 결제 대행사 거절 · 응답 없음은 기억하지 않는다 — 다시 누르면 다시 요청한다(계약 「같은 요청을 다시 보내도 두 번 취소되지 않는다」)
    (r) =>
      r.status !== 502 &&
      !(!r.ok && (r.body as { code?: string }).code === "PG_CANCEL_FAILED")
  )
}

/** PATCH /admin/orders/{id}/shipment — 송장 고치기(출고 완료에서만 · MA24 ①) */
export function updateShipment(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("송장(carrier · trackingNo)을 JSON 객체로 보내 주십시오.")
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `order-shipment:${id}:${e.me.id}`,
    key,
    body,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      // 다른 곳에서 이미 바뀜(검토 상태 conflict — 다른 담당자가 먼저 취소 처리한 꼴)
      if (st === "conflict")
        return rejected(
          { ...o, status: "canceled" } as StoredOrder,
          "STATUS_CHANGED",
          "다른 곳에서 이미 바뀐 주문입니다",
          "이 주문은 지금 「취소」입니다. 화면을 새로 고쳐 지금 상태를 확인한 뒤 다시 처리하십시오."
        )
      if (o.status !== "shipped" || !o.shipment)
        return rejected(
          o,
          "NOT_SHIPPED",
          "출고 완료 주문이 아닙니다",
          `이 주문은 「${ORDER_STATUS_LABEL[o.status]}」입니다. 송장은 출고 완료 주문에서만 고칠 수 있습니다.`
        )
      const sh = shipmentOf(body, "")
      if (typeof sh[0] !== "string") return invalid(sh as FieldError[])
      const [carrier, trackingNo] = sh as [string, string]
      const prev = `${o.shipment.carrier} ${o.shipment.trackingNo}`
      if (
        carrier !== o.shipment.carrier ||
        trackingNo !== o.shipment.trackingNo
      ) {
        o.shipment = {
          ...o.shipment,
          carrier,
          trackingNo,
          trackingUrl: CARRIERS[carrier],
        }
        // 이력 사건 줄(1.10.0 마-11 — 거래처 메일은 보내지 않는다)
        o.history.push({
          status: o.status,
          at: nowIso(),
          event: "shipment_updated",
        })
        record(
          e.me,
          "order.shipment",
          orderTarget(o),
          `송장 ${prev} → ${carrier} ${trackingNo}`
        )
      }
      return ok(orderDetailOf(o, e.me.role))
    }
  )
}

/** POST /admin/orders/{id}/confirm-transfer — 200 · 404 · 409 NOT_AWAITING_TRANSFER */
export function confirmTransfer(
  cookie: string | undefined,
  id: string,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `confirm-transfer:${id}:${e.me.id}`,
    key,
    null,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      if (
        st === "conflict" ||
        o.status !== "awaiting_payment" ||
        o.payment.method !== "transfer"
      ) {
        const now =
          st === "conflict"
            ? ({
                ...o,
                status: "paid",
                payment: { ...o.payment, status: "paid" },
              } as StoredOrder)
            : o
        return rejected(
          now,
          "NOT_AWAITING_TRANSFER",
          "무통장 입금 대기 주문이 아닙니다",
          now.payment.method === "card"
            ? "카드 결제 주문입니다. 카드 결제는 결제 대행사가 확인합니다."
            : `이 주문은 지금 「${ORDER_STATUS_LABEL[now.status]}」입니다. 다른 담당자가 먼저 확인했거나 입금 기한이 지나 자동 취소됐을 수 있습니다. 화면을 새로 고쳐 확인하십시오.`
        )
      }
      Object.assign(o.payment, {
        status: "paid",
        paidAt: nowIso(),
        failReason: null,
      })
      move(o, "paid")
      record(
        e.me,
        "payment.confirm",
        orderTarget(o),
        `무통장 입금 확인 — ${formatWon(o.totals.total)}`
      )
      return ok(orderDetailOf(o, e.me.role))
    }
  )
}

// ── 결제 · 입금(M08) ─────────────────────────────────────────────────

function paymentRowOf(o: StoredOrder): AdminPaymentRow {
  const a = accountOf(o.accountId)
  return {
    orderId: o.id,
    orderNumber: o.number,
    accountId: a.id,
    companyName: a.company.name,
    payer: a.manager.name,
    method: o.payment.method,
    status: o.payment.status,
    amount: o.totals.total,
    // 결제 기한은 입금 대기 주문이면 수단과 상관없이(카드 미결제 · 결제 실패도 — 사용자 웹 · 계약 Payment.deadline과 같다)
    deadline: o.status === "awaiting_payment" ? o.payment.deadline : null,
    paidAt: o.payment.paidAt,
    orderStatus: o.status,
    placedAt: o.placedAt,
  }
}

/** 처리할 것 — 무통장 · 입금 대기(입금 확인을 기다리는 줄) */
const awaitingTransfer = (r: AdminPaymentRow) =>
  r.method === "transfer" &&
  r.status === "pending" &&
  r.orderStatus === "awaiting_payment"

/** GET /admin/payments */
export function listPayments(
  cookie: string | undefined,
  query: PaymentQuery,
  st?: BizState
): MockResponse<AdminPaymentPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, method, status, sort = "todo" } = query
  if (method !== undefined && !isPaymentMethod(method))
    return badRequest("결제 수단(method)은 transfer · card 가운데 하나입니다.")
  if (status !== undefined && !isPaymentStatus(status))
    return badRequest("결제 상태(status)는 결제 상태 가운데 하나입니다.")
  if (!isPaymentSort(sort))
    return badRequest(
      "정렬(sort)은 todo · -placedAt · -amount 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().orders.map(paymentRowOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many")
    rows = Array.from({ length: 70 }, (_, i) => {
      const b = rows[i % rows.length]
      return {
        ...b,
        orderId: `oz-${i + 1}`,
        orderNumber: `000000-${String(9000 + i)}`,
        amount: b.amount + i * 1000,
      }
    })
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 2 === 0
        ? { ...r, companyName: LONG_COMPANY, payer: "아주긴이름의주문자담당자" }
        : r
    )
  if (q)
    rows = rows.filter((r) => matches(q, r.orderNumber, r.companyName, r.payer))
  if (method) rows = rows.filter((r) => r.method === method)
  if (status) rows = rows.filter((r) => r.status === status)
  const placed = (r: AdminPaymentRow) => Date.parse(r.placedAt)
  rows.sort((a, b) => {
    if (sort === "-amount") return b.amount - a.amount
    if (sort === "-placedAt") return placed(b) - placed(a)
    // 처리할 것 먼저 — 입금 대기(기한 가까운 것부터) → 그 밖(최근 주문부터)
    const ta = awaitingTransfer(a)
    const tb = awaitingTransfer(b)
    if (ta !== tb) return ta ? -1 : 1
    if (ta && tb) return Date.parse(a.deadline!) - Date.parse(b.deadline!)
    return placed(b) - placed(a)
  })
  return ok(pageOf(rows, page, size))
}

// ── 1.8.0 — 카드 결제 확인(B06) · 담당자 주문 취소(Q09) ─────────────

/** 결제 대행사 상태 → 담당자 말(계약 1.8.0 AdminOrderRejected.pgStatus — 백엔드와 같은 표 · 그 밖은 값 그대로) */
export const PG_STATUS_LABEL: Record<string, string> = {
  READY: "결제 시작 전",
  IN_PROGRESS: "카드 인증만 됨(승인 전)",
  ABORTED: "승인 실패",
  EXPIRED: "30분이 지나 만료",
  CANCELED: "결제 대행사에서 취소됨",
  PARTIAL_CANCELED: "일부 취소됨",
}
const pgStatusName = (v: string | null) =>
  v === null ? "결제 기록 없음" : (PG_STATUS_LABEL[v] ?? v)

/**
 * 결제 대행사 조회 흉내(목은 PG가 없다) — 검토 상태로 고른다. 백엔드는 주문 번호로 토스페이먼츠를 조회한다(GET /v1/payments/orders/{번호}).
 * pg_paid 승인됨(금액 같음) · pg_mismatch 승인됨(금액 다름) · pg_none 승인 실패(ABORTED) · pg_down 답하지 않음 · 그 밖 결제 기록 없음(null)
 */
function pgLookup(
  o: StoredOrder,
  st?: BizState
):
  | { kind: "approved"; amount: number }
  | { kind: "none"; pgStatus: string | null }
  | { kind: "unavailable" } {
  if (st === "pg_down") return { kind: "unavailable" }
  if (st === "pg_paid") return { kind: "approved", amount: o.totals.total }
  if (st === "pg_mismatch")
    return { kind: "approved", amount: o.totals.total + 1000 }
  return { kind: "none", pgStatus: st === "pg_none" ? "ABORTED" : null }
}
const pgDown = () =>
  problem(
    502,
    "PG_UNAVAILABLE",
    "결제 대행사가 답하지 않았습니다",
    "주문은 그대로입니다. 잠시 뒤 같은 단추를 다시 누르십시오 — 두 번 처리되지 않습니다."
  )
/** 결제 대행사 거절 · 응답 없음은 기억하지 않는다 — 다시 누르면 다시 묻는다 */
const keepUnlessPg = (
  r: MockResponse<AdminOrderDetail, AdminOrderRejected | Problem>
) =>
  r.status !== 502 &&
  !(!r.ok && (r.body as { code?: string }).code === "PG_CANCEL_FAILED")

/** 화면이 본 상태(from) — 꼴이 틀리면 400 문구 */
const fromOf = (body: unknown): OrderStatus | string => {
  const f = (body as { from?: unknown } | null)?.from
  return isOrderStatus(f)
    ? f
    : "화면이 본 상태(from)는 주문 상태 가운데 하나입니다."
}

/** POST /admin/orders/{id}/confirm-card — 카드 결제 확인(B06 · 1.8.0). 200 · 400 · 404 · 409 · 502 */
export function confirmCardPayment(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("화면이 본 상태(from)를 JSON 객체로 보내 주십시오.")
  const from = fromOf(body)
  if (!isOrderStatus(from)) return badRequest(from)
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `confirm-card:${id}:${e.me.id}`,
    key,
    body,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      if (st === "conflict" || from !== o.status) {
        const now =
          st === "conflict" ? ({ ...o, status: "canceled" } as StoredOrder) : o
        return rejected(
          now,
          "STATUS_CHANGED",
          "다른 곳에서 이미 바뀐 주문입니다",
          `이 주문은 지금 「${ORDER_STATUS_LABEL[now.status]}」입니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )
      }
      if (o.status !== "awaiting_payment" || o.payment.method !== "card")
        return rejected(
          o,
          "TRANSITION_NOT_ALLOWED",
          "카드 결제 대기 주문이 아닙니다",
          `이 주문은 「${ORDER_STATUS_LABEL[o.status]}」 · ${o.payment.method === "card" ? "카드" : "무통장 입금"}입니다. 카드 결제 확인은 카드 · 입금 대기 주문만 할 수 있습니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )
      const pg = pgLookup(o, st)
      if (pg.kind === "unavailable") return pgDown()
      if (pg.kind === "none")
        return rejected(
          o,
          "PG_NOT_APPROVED",
          "결제 대행사에 승인된 결제가 없습니다",
          `결제 대행사 상태: ${pgStatusName(pg.pgStatus)}. 거래처가 카드 결제를 끝내지 않았습니다. 결제 기한 안이면 거래처가 다시 결제할 수 있고, 주문을 정리하려면 「주문 취소」를 누르십시오.`,
          { pgStatus: pg.pgStatus }
        )
      if (pg.amount !== o.totals.total)
        return rejected(
          o,
          "PG_AMOUNT_MISMATCH",
          "승인 금액이 주문 합계와 다릅니다",
          `결제 대행사 승인 ${formatWon(pg.amount)} · 주문 합계 ${formatWon(o.totals.total)}. 결제 완료로 맞출 수 없습니다. 결제 대행사 관리 화면에서 확인한 뒤 「주문 취소」로 승인된 결제를 취소하십시오.`,
          { pgStatus: "DONE" }
        )
      Object.assign(o.payment, {
        status: "paid",
        paidAt: nowIso(),
        failReason: null,
      })
      move(o, "paid")
      record(
        e.me,
        "payment.confirm",
        orderTarget(o),
        `카드 결제 확인 — ${formatWon(o.totals.total)}(결제 대행사 승인)`
      )
      return ok(orderDetailOf(o, e.me.role))
    },
    keepUnlessPg
  )
}

const REFUND_FIELD = "refundAccount"
/** 환불 계좌(요청 — 전체 번호 · 계약 BankAccount) 검사 — 틀리면 칸 오류 */
function refundAccountOf(
  v: unknown,
  errors: FieldError[]
): { bank: string; number: string; holder: string } | null {
  const a = v as { bank?: unknown; number?: unknown; holder?: unknown } | null
  const bank = typeof a?.bank === "string" ? a.bank.trim() : ""
  const number = typeof a?.number === "string" ? a.number.trim() : ""
  const holder = typeof a?.holder === "string" ? a.holder.trim() : ""
  // 은행은 목록 이름 또는 「기타: 은행 이름」(isBank — 결정 ⑭ · 6차 ④ 8 · 백엔드 039bd31과 같음) · 예금주 30자까지(계약 BankAccount)
  if (
    !a ||
    !isBank(bank) ||
    !holder ||
    holder.length > 30 ||
    !/^[0-9-]{6,20}$/.test(number)
  ) {
    errors.push({
      field: REFUND_FIELD,
      message:
        "무통장으로 입금된 주문입니다. 환불할 계좌(은행은 목록에서 선택하거나 「기타: 은행 이름」 · 계좌 번호 · 예금주)를 넣어 주십시오.",
    })
    return null
  }
  return { bank, number, holder }
}

/** POST /admin/orders/{id}/cancel — 담당자 주문 취소(Q09 · 1.8.0 · 최고 관리자만). 200 · 400 · 403 · 404 · 409 · 422 · 502 */
export function cancelOrderByStaff(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminOrderDetail, AdminOrderRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!can(e.me.role, "cancel_order")) return forbidden("cancel_order")
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "화면이 본 상태(from) · 사유(reason)를 JSON 객체로 보내 주십시오."
    )
  const b = body as { reason?: unknown; refundAccount?: unknown }
  const from = fromOf(body)
  if (!isOrderStatus(from)) return badRequest(from)
  if (typeof b.reason !== "string")
    return badRequest("취소 사유(reason)를 글로 보내 주십시오.")
  return once<AdminOrderDetail, AdminOrderRejected | Problem>(
    `order-cancel:${id}:${e.me.id}`,
    key,
    body,
    () => {
      const o = state().orders.find((x) => x.id === id)
      if (!o) return orderNotFound(id)
      if (st === "conflict" || from !== o.status) {
        const now =
          st === "conflict" ? ({ ...o, status: "canceled" } as StoredOrder) : o
        return rejected(
          now,
          "STATUS_CHANGED",
          "다른 곳에서 이미 바뀐 주문입니다",
          `이 주문은 지금 「${ORDER_STATUS_LABEL[now.status]}」입니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )
      }
      if (o.status === "cancel_requested")
        return rejected(
          o,
          "TRANSITION_NOT_ALLOWED",
          "취소 요청이 들어온 주문입니다",
          "거래처가 이미 취소를 요청했습니다. 「취소 완료」로 처리하십시오."
        )
      if (
        o.status === "shipped" ||
        o.status === "return_requested" ||
        o.status === "returned"
      )
        return rejected(
          o,
          "TRANSITION_NOT_ALLOWED",
          "출고된 주문은 취소할 수 없습니다",
          "출고 뒤에는 반품으로 처리합니다. 거래처에게 반품 요청을 안내하십시오."
        )
      if (o.status === "canceled" || o.status === "auto_canceled")
        return rejected(
          o,
          "TRANSITION_NOT_ALLOWED",
          "이미 끝난 주문입니다",
          `이 주문은 「${ORDER_STATUS_LABEL[o.status]}」입니다. 화면을 새로 고쳐 지금 상태를 확인하십시오.`
        )
      const errors: FieldError[] = []
      const reason = (b.reason as string).trim()
      if (reason.length < 2 || reason.length > 300)
        errors.push({
          field: "reason",
          message: "취소 사유를 2자 이상 300자 이하로 넣어 주십시오.",
        })
      const transferPaid =
        o.payment.method === "transfer" && o.payment.status === "paid"
      const account = transferPaid
        ? refundAccountOf(b.refundAccount, errors)
        : null
      if (errors.length) return invalid(errors)
      // 카드 — 결제 대행사(목은 검토 상태로 흉내): 입금 대기면 주문 번호로 조회해 승인이 있으면 취소 · 결제 완료면 전액 취소
      if (o.payment.method === "card") {
        if (st === "pg_down") return pgDown()
        if (st === "pg_fail")
          return rejected(
            o,
            "PG_CANCEL_FAILED",
            "결제 대행사가 카드 취소를 받지 않았습니다",
            "환불할 수 있는 기간이 지났습니다. 주문 · 재고 · 결제는 그대로입니다. 결제 대행사 관리 화면에서 사유를 확인하십시오."
          )
      }
      const before = o.status
      const payBefore = o.payment.status
      restock(o)
      move(o, "canceled")
      o.payment.status = transferPaid ? "refund_pending" : "canceled"
      if (o.payment.method === "card" && o.payment.paidAt) {
        o.payment.refundedAt = nowIso()
        o.payment.refundedBy = e.me.name
      }
      o.claim = {
        kind: "cancel",
        reason,
        refundAccount: account,
        requestedAt: nowIso(),
        requestedBy: "staff",
      }
      record(
        e.me,
        "order.status",
        orderTarget(o),
        [
          `${ORDER_STATUS_LABEL[before]} → 취소(담당자)`,
          `재고 되돌림 · 결제 ${PAYMENT_STATUS_LABEL[payBefore]} → ${PAYMENT_STATUS_LABEL[o.payment.status]}`,
          `사유 ${reason}`,
        ].join(" · ")
      )
      return ok(orderDetailOf(o, e.me.role))
    },
    keepUnlessPg
  )
}
