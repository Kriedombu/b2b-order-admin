// 업무 값 한 곳 — 어드민 업무 화면(가입 신청 · 거래처 · 상품 · 견적 · 주문 …)의 상태 이름 · 정렬 이름 · 표기. 목(lib/mock) · 화면이 같이 쓴다
// 플랫폼 값(역할 · 권한 · 감사 행동)은 lib/platform.ts. 목록은 계약 타입에 묶었다(Record) — 계약 enum이 바뀌면 여기서 타입 오류가 난다
import type { StatusTone } from "@/components/kit/status-badge"
import type {
  AccountOffer,
  AccountPriceFilter,
  AccountSort,
  AdminDashboard,
  DealerStatus,
  AdminOrderAction,
  AdminOrderSort,
  AdminPaymentSort,
  AdminInquirySort,
  AdminProductSort,
  AdminQuoteSort,
  Carrier,
  OrderHistoryEvent,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  QuoteStatus,
  StatsAccountSort,
  StatsUnit,
  ProductSaleFilter,
  ProductAudience,
  StockLevel,
  PriceSource,
  SignupSort,
  SignupStatus,
  ProductSearchField,
  DealerSearchField,
} from "@/lib/api/types"
import { b2b } from "@/lib/copy/b2b"

import {
  Ban,
  CalendarX,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  PackageOpen,
  RotateCcw,
  Send,
  Truck,
  Undo2,
} from "lucide-react"

// ── 가입 신청(M02) ───────────────────────────────────────────────────

export const SIGNUP_STATUS_LABEL: Record<SignupStatus, string> = {
  pending: b2b.signup.status.pending,
  rejected: b2b.signup.status.rejected,
}
export const SIGNUP_STATUSES = Object.keys(
  SIGNUP_STATUS_LABEL
) as SignupStatus[]
export const SIGNUP_STATUS_OPTIONS = SIGNUP_STATUSES.map((id) => ({
  id,
  label: SIGNUP_STATUS_LABEL[id],
}))
export const isSignupStatus = (v: unknown): v is SignupStatus =>
  typeof v === "string" && Object.hasOwn(SIGNUP_STATUS_LABEL, v)
/** 상태 배지 — 대기는 기다림(warning) · 반려는 위험(danger). 색 + 글자 + 아이콘 */
export const SIGNUP_TONES: Record<string, StatusTone> = {
  [SIGNUP_STATUS_LABEL.pending]: { color: "warning", icon: Clock },
  [SIGNUP_STATUS_LABEL.rejected]: { color: "danger", icon: CircleX },
}

export const SIGNUP_SORT_LABEL: Record<SignupSort, string> = {
  appliedAt: b2b.signup.sort.oldest,
  "-appliedAt": b2b.signup.sort.newest,
}
export const SIGNUP_SORT_DEFAULT: SignupSort = "appliedAt"
export const SIGNUP_SORT_OPTIONS = (
  Object.keys(SIGNUP_SORT_LABEL) as SignupSort[]
).map((id) => ({ id, label: SIGNUP_SORT_LABEL[id] }))
export const isSignupSort = (v: unknown): v is SignupSort =>
  typeof v === "string" && Object.hasOwn(SIGNUP_SORT_LABEL, v)

/** 반려 사유 — 거래처가 가입 상태 화면에서 그대로 읽는다(사용자 웹 U20) */
export const REJECT_REASON_MIN = 2
export const REJECT_REASON_MAX = 300
/** 승인 때 등급의 기본값(사용자 웹 목 decideSignup과 같다) */
export const DEFAULT_GRADE = "B"

// ── 거래처 · 가격(M03) ───────────────────────────────────────────────

export const ACCOUNT_SORT_LABEL: Record<AccountSort, string> = {
  companyName: b2b.account.sort.name,
  "-companyName": b2b.account.sort.nameDesc,
}
export const ACCOUNT_SORT_DEFAULT: AccountSort = "companyName"
export const ACCOUNT_SORT_OPTIONS = (
  Object.keys(ACCOUNT_SORT_LABEL) as AccountSort[]
).map((id) => ({ id, label: ACCOUNT_SORT_LABEL[id] }))
export const isAccountSort = (v: unknown): v is AccountSort =>
  typeof v === "string" && Object.hasOwn(ACCOUNT_SORT_LABEL, v)

/** 지금 가격의 근거(A5) — 담당자 화면에만(거래처 화면은 근거를 보이지 않는다) */
export const PRICE_SOURCE_LABEL: Record<PriceSource, string> = {
  contract: b2b.account.priceSource.contract,
  discount: b2b.account.priceSource.discount,
  list: b2b.account.priceSource.list,
}

export const PRICE_FILTER_LABEL: Record<AccountPriceFilter, string> = {
  contract: b2b.account.priceFilter.contract,
  offered: b2b.account.priceFilter.offered,
  blocked: b2b.account.priceFilter.blocked,
  visible: b2b.account.priceFilter.visible,
  discontinued: b2b.account.priceFilter.discontinued,
  unoffered: b2b.account.priceFilter.unoffered,
}
/** 화면 보기 차례(1.13.0 · 7차 10 — 「거래처에 보임」 · 「판매 중지」 · 「판매 안 함」 겹치지 않음 + 「상품별 공급가 있음」). 옛 값 offered · blocked는 고르기에 두지 않는다(주소로 오면 칩만) */
export const PRICE_FILTER_OPTIONS = (
  ["visible", "discontinued", "unoffered", "contract"] as const
).map((id) => ({ id, label: PRICE_FILTER_LABEL[id] }))
export const isPriceFilter = (v: unknown): v is AccountPriceFilter =>
  typeof v === "string" && Object.hasOwn(PRICE_FILTER_LABEL, v)

/** 퍼센트 — 0.075 → 「7.5%」 · 0 → 「0%」(표의 숫자 열) */
export const formatPercent = (r: number) => `${Math.round(r * 10_000) / 100}%`

/** 할인율 — 0.075 → 「7.5%」 · 0 → 「없음」 */
export const formatRate = (r: number) =>
  r > 0 ? `${Math.round(r * 10_000) / 100}%` : b2b.account.rateNone

/** 할인율 입력(퍼센트 글) → 비율. 0 이상 100 미만 · 소수 둘째 자리까지(만분율 — 사용자 웹 목의 할인가 계산과 같은 정밀도). 틀리면 이유 글 */
export function parseRatePercent(raw: string): number | string {
  const t = raw.trim().replace(/%$/, "").trim()
  if (!t) return b2b.account.rateErrors.empty
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return b2b.account.rateErrors.format
  return Math.round(Number(t) * 100) / 10_000
}

/** 판매 가능 상품 한 줄 — 「전체」 · 「전체 − 1개」 · 「분류 3개」 */
export const offerText = (o: AccountOffer) =>
  o.mode === "all"
    ? o.except.length
      ? b2b.account.offer.allExcept(o.except.length)
      : b2b.account.offer.all
    : b2b.account.offer.categories(o.categories.length)

// ── 거래처 상태(1.10.0 · 8-① — 정지 · 정지 풀기는 최고 관리자만 · 결정 ①) ──────

export const DEALER_STATUS_LABEL: Record<DealerStatus, string> = {
  approved: b2b.dealer.status.approved,
  suspended: b2b.dealer.status.suspended,
}
export const DEALER_STATUS_OPTIONS = (
  Object.keys(DEALER_STATUS_LABEL) as DealerStatus[]
).map((id) => ({ id, label: DEALER_STATUS_LABEL[id] }))
export const isDealerStatus = (v: unknown): v is DealerStatus =>
  typeof v === "string" && Object.hasOwn(DEALER_STATUS_LABEL, v)
/** 상태 배지 — 거래 중은 완료(success) · 정지는 막힘(danger + 금지 아이콘) */
export const DEALER_TONES: Record<string, StatusTone> = {
  [DEALER_STATUS_LABEL.approved]: { color: "success", icon: CircleCheck },
  [DEALER_STATUS_LABEL.suspended]: { color: "danger", icon: Ban },
}
/** 정지 사유 길이(계약 AccountSuspendInput) — 목의 검사와 화면 칸이 같이 쓴다 */
export const SUSPEND_REASON_MIN = 2
export const SUSPEND_REASON_MAX = 200

// ── 등급(M04) ────────────────────────────────────────────────────────

export const GRADE_NAME_MAX = 20
/** 등급 화면 설명 — 서버 쪽(로딩 · 오류)과 화면 부품이 같이 쓴다("use client" 파일의 값은 서버에서 문자열이 아니라 참조가 된다) */
export const GRADES_DESCRIPTION = b2b.grades.description

// ── 상품 · 분류(M05) ─────────────────────────────────────────────────

export const PRODUCT_SORT_LABEL: Record<AdminProductSort, string> = {
  sku: b2b.product.sort.sku,
  "-sku": b2b.product.sort.skuDesc,
  name: b2b.product.sort.name,
  "-name": b2b.product.sort.nameDesc,
  listPrice: b2b.product.sort.priceAsc,
  "-listPrice": b2b.product.sort.priceDesc,
  stockQty: b2b.product.sort.stockAsc,
  "-stockQty": b2b.product.sort.stockDesc,
}
export const PRODUCT_SORT_DEFAULT: AdminProductSort = "sku"
export const PRODUCT_SORT_OPTIONS = (
  Object.keys(PRODUCT_SORT_LABEL) as AdminProductSort[]
).map((id) => ({ id, label: PRODUCT_SORT_LABEL[id] }))
export const isProductSort = (v: unknown): v is AdminProductSort =>
  typeof v === "string" && Object.hasOwn(PRODUCT_SORT_LABEL, v)

export const STOCK_LABEL: Record<StockLevel, string> = {
  in: b2b.product.stock.in,
  low: b2b.product.stock.low,
  out: b2b.product.stock.out,
}
export const STOCK_OPTIONS = (Object.keys(STOCK_LABEL) as StockLevel[]).map(
  (id) => ({ id, label: b2b.product.stockOption(STOCK_LABEL[id]) })
)
export const isStockLevel = (v: unknown): v is StockLevel =>
  typeof v === "string" && Object.hasOwn(STOCK_LABEL, v)

export const SALE_LABEL: Record<ProductSaleFilter, string> = {
  selling: b2b.product.sale.selling,
  discontinued: b2b.product.sale.discontinued,
}
export const SALE_OPTIONS = (
  Object.keys(SALE_LABEL) as ProductSaleFilter[]
).map((id) => ({ id, label: SALE_LABEL[id] }))
export const isSaleFilter = (v: unknown): v is ProductSaleFilter =>
  typeof v === "string" && Object.hasOwn(SALE_LABEL, v)

/** 공개 대상(1.10.0 · 요청서 2 · 결정 ③ ④) — 기본 「전체」 */
export const AUDIENCE_LABEL: Record<ProductAudience, string> = {
  all: b2b.product.audience.all,
  selected: b2b.product.audience.selected,
}
export const AUDIENCE_OPTIONS = [
  {
    id: "all",
    label: AUDIENCE_LABEL.all,
    help: b2b.product.audienceHelp.all,
  },
  {
    id: "selected",
    label: AUDIENCE_LABEL.selected,
    help: b2b.product.audienceHelp.selected,
  },
] as const
/** 공개 대상 거래처 상한(계약 ProductInput.audienceAccountIds) */
export const AUDIENCE_MAX = 200

/** 재고 수준 — 거래처 화면과 같은 규칙(사용자 웹 목 stockLevel): 0 이하 없음 · 적음 기준 이하 적음 */
export const stockLevelOf = (qty: number, low: number): StockLevel =>
  qty <= 0 ? "out" : qty <= low ? "low" : "in"

/** 분류 아이콘 — 거래처 화면(사용자 웹)이 그리는 이름만(목 데이터의 분류 여덟) */
export const CATEGORY_ICONS = [
  { id: "box", label: b2b.categories.icons.box },
  { id: "mailer", label: b2b.categories.icons.mailer },
  { id: "tape", label: b2b.categories.icons.tape },
  { id: "cushion", label: b2b.categories.icons.cushion },
  { id: "film", label: b2b.categories.icons.film },
  { id: "label", label: b2b.categories.icons.label },
  { id: "band", label: b2b.categories.icons.band },
  { id: "glove", label: b2b.categories.icons.glove },
] as const
export const CATEGORY_NAME_MAX = 20
export const CATEGORIES_DESCRIPTION = b2b.categories.description
/** 품번 꼴 — 대문자 둘 · 하이픈 · 숫자 넷(목 데이터와 같다) */
export const SKU_PATTERN = /^[A-Z]{2}-\d{4}$/

// ── 주문(M07) ────────────────────────────────────────────────────────

/** 주문 상태 이름 — 수단을 모를 때의 이름. 수단을 알면 orderStatusLabel(무통장 입금 대기는 「입금 대기」 — 판단 가) */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: b2b.order.status.awaitingPayment,
  paid: b2b.order.status.paid,
  preparing: b2b.order.status.preparing,
  shipped: b2b.order.status.shipped,
  canceled: b2b.order.status.canceled,
  auto_canceled: b2b.order.status.autoCanceled,
  cancel_requested: b2b.order.status.cancelRequested,
  return_requested: b2b.order.status.returnRequested,
  returned: b2b.order.status.returned,
}
/** 무통장 주문의 입금 대기 이름(1.10.0 판단 가 — 웹 · 어드민 모두 「입금 대기」 · 카드는 「결제 대기」) */
export const AWAITING_TRANSFER_LABEL = b2b.order.awaitingTransfer
/** 주문 상태 이름 — 수단을 알면 무통장 입금 대기는 「입금 대기」(판단 가) */
export const orderStatusLabel = (s: OrderStatus, method?: PaymentMethod) =>
  s === "awaiting_payment" && method === "transfer"
    ? AWAITING_TRANSFER_LABEL
    : ORDER_STATUS_LABEL[s]
export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]
/** 상태 거르기 보기 — 수단을 거르고 있으면 그 수단의 이름으로 */
export const orderStatusOptions = (method?: PaymentMethod) =>
  ORDER_STATUSES.map((id) => ({ id, label: orderStatusLabel(id, method) }))
export const ORDER_STATUS_OPTIONS = orderStatusOptions()
export const isOrderStatus = (v: unknown): v is OrderStatus =>
  typeof v === "string" && Object.hasOwn(ORDER_STATUS_LABEL, v)
/** 주문 상태 배지 — 담당자가 할 일이 있는 상태(입금 대기 · 출고 준비 · 요청 둘)는 눈에 띄게. 색 + 글자 + 아이콘 */
export const ORDER_TONES: Record<string, StatusTone> = {
  [ORDER_STATUS_LABEL.awaiting_payment]: { color: "warning", icon: Clock },
  [AWAITING_TRANSFER_LABEL]: { color: "warning", icon: Clock },
  [ORDER_STATUS_LABEL.paid]: { color: "accent", icon: CircleCheck },
  [ORDER_STATUS_LABEL.preparing]: { color: "accent", icon: PackageOpen },
  [ORDER_STATUS_LABEL.shipped]: { color: "success", icon: Truck },
  [ORDER_STATUS_LABEL.canceled]: { color: "default", icon: Ban },
  [ORDER_STATUS_LABEL.auto_canceled]: { color: "default", icon: Ban },
  [ORDER_STATUS_LABEL.cancel_requested]: { color: "danger", icon: CircleAlert },
  [ORDER_STATUS_LABEL.return_requested]: { color: "danger", icon: CircleAlert },
  [ORDER_STATUS_LABEL.returned]: { color: "default", icon: Undo2 },
}

export const ORDER_SORT_LABEL: Record<AdminOrderSort, string> = {
  "-placedAt": b2b.order.sort.newest,
  placedAt: b2b.order.sort.oldest,
  "-total": b2b.order.sort.totalDesc,
  total: b2b.order.sort.totalAsc,
}
export const ORDER_SORT_DEFAULT: AdminOrderSort = "-placedAt"
export const ORDER_SORT_OPTIONS = (
  Object.keys(ORDER_SORT_LABEL) as AdminOrderSort[]
).map((id) => ({ id, label: ORDER_SORT_LABEL[id] }))
export const isOrderSort = (v: unknown): v is AdminOrderSort =>
  typeof v === "string" && Object.hasOwn(ORDER_SORT_LABEL, v)

/** 담당자 행동 — 주문 상세 머리의 단추 이름(같은 동작은 같은 말 — 기준 ⑤) */
export const ORDER_ACTION_LABEL: Record<AdminOrderAction, string> = {
  confirm_transfer: b2b.order.action.confirmTransfer,
  prepare: b2b.order.action.prepare,
  ship: b2b.order.action.ship,
  complete_cancel: b2b.order.action.completeCancel,
  complete_return: b2b.order.action.completeReturn,
  complete_refund: b2b.order.action.completeRefund,
  edit_shipment: b2b.order.action.editShipment,
  revert_prepare: b2b.order.action.revertPrepare,
  revert_transfer: b2b.order.action.revertTransfer,
  confirm_card: b2b.order.action.confirmCard,
  cancel_order: b2b.order.action.cancelOrder,
  reject_claim: b2b.order.action.rejectClaim,
}
/** 단추 이름 — 무통장 「취소 완료」는 환불이 따로 남는다(1.8.0 R17 · 운영-11 — 「취소 완료」가 환불까지 끝난 듯 읽혔다). 카드는 취소가 곧 환불이라 그대로 */
export const orderActionLabel = (
  action: AdminOrderAction,
  method: "transfer" | "card"
) =>
  action === "complete_cancel" && method === "transfer"
    ? b2b.order.completeCancelTransfer
    : ORDER_ACTION_LABEL[action]
/** 이력 사건 글(1.10.0 · 마-11 — 상태 밖의 일. status는 배지만) */
export const ORDER_EVENT_LABEL: Record<OrderHistoryEvent, string | null> = {
  status: null,
  shipment_updated: b2b.order.event.shipmentUpdated,
  claim_rejected: b2b.order.event.claimRejected,
  claim_withdrawn: b2b.order.event.claimWithdrawn,
  refunded: b2b.order.event.refunded,
}
/** 되돌리기 · 바로잡기(MA24) — 머리에서 덜 눈에 띄게(테두리 단추 · 뒤쪽) */
export const ORDER_FIX_ACTIONS: readonly AdminOrderAction[] = [
  "edit_shipment",
  "revert_prepare",
  "revert_transfer",
]

/** 택배사 — 조회 페이지 링크만(연동 없음 · A15). 목 저장소 CARRIERS와 같은 이름 */
export const CARRIERS: readonly Carrier[] = b2b.carriers
export const isCarrier = (v: unknown): v is Carrier =>
  typeof v === "string" && (CARRIERS as readonly string[]).includes(v)
/** 송장 번호 — 숫자 · 하이픈 8~20자 */
export const TRACKING_PATTERN = /^[0-9-]{8,20}$/
export const STAFF_MEMO_MAX = 500
/** 거절 사유 길이(계약 1.10.0 ReasonInput — 견적 거절 · 취소 · 반품 요청 거절 · 거래처가 그대로 읽는다) */
export const REASON_INPUT_MIN = 2
export const REASON_INPUT_MAX = 200

// ── 결제 · 입금(M08) ─────────────────────────────────────────────────

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: b2b.payment.method.transfer,
  card: b2b.payment.method.card,
}
export const PAYMENT_METHOD_OPTIONS = (
  Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]
).map((id) => ({ id, label: PAYMENT_METHOD_LABEL[id] }))
export const isPaymentMethod = (v: unknown): v is PaymentMethod =>
  typeof v === "string" && Object.hasOwn(PAYMENT_METHOD_LABEL, v)

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: b2b.payment.status.pending,
  paid: b2b.payment.status.paid,
  failed: b2b.payment.status.failed,
  canceled: b2b.payment.status.canceled,
  refund_pending: b2b.payment.status.refundPending,
  refunded: b2b.payment.status.refunded,
}
/** 결제 상태 이름 — 수단을 알면 무통장 대기는 「입금 대기」(판단 가) */
export const paymentStatusLabel = (s: PaymentStatus, method?: PaymentMethod) =>
  s === "pending" && method === "transfer"
    ? AWAITING_TRANSFER_LABEL
    : PAYMENT_STATUS_LABEL[s]
/** 결제 상태 거르기 보기 — 수단을 거르고 있으면 그 수단의 이름으로 */
export const paymentStatusOptions = (method?: PaymentMethod) =>
  (Object.keys(PAYMENT_STATUS_LABEL) as PaymentStatus[]).map((id) => ({
    id,
    label: paymentStatusLabel(id, method),
  }))
export const PAYMENT_STATUS_OPTIONS = paymentStatusOptions()
export const isPaymentStatus = (v: unknown): v is PaymentStatus =>
  typeof v === "string" && Object.hasOwn(PAYMENT_STATUS_LABEL, v)
export const PAYMENT_TONES: Record<string, StatusTone> = {
  [PAYMENT_STATUS_LABEL.pending]: { color: "warning", icon: Clock },
  [AWAITING_TRANSFER_LABEL]: { color: "warning", icon: Clock },
  [PAYMENT_STATUS_LABEL.paid]: { color: "success", icon: CircleCheck },
  [PAYMENT_STATUS_LABEL.failed]: { color: "danger", icon: CircleX },
  [PAYMENT_STATUS_LABEL.canceled]: { color: "default", icon: Ban },
  // 환불 대기는 주의(warning) — 사용자 웹과 같게(6차 ④ 비교표 · 2026-11-14 · 전 danger)
  [PAYMENT_STATUS_LABEL.refund_pending]: { color: "warning", icon: RotateCcw },
  [PAYMENT_STATUS_LABEL.refunded]: { color: "default", icon: Undo2 },
}

export const PAYMENT_SORT_LABEL: Record<AdminPaymentSort, string> = {
  todo: b2b.payment.sort.todo,
  "-placedAt": b2b.payment.sort.newest,
  "-amount": b2b.payment.sort.amountDesc,
}
export const PAYMENT_SORT_DEFAULT: AdminPaymentSort = "todo"
export const PAYMENT_SORT_OPTIONS = (
  Object.keys(PAYMENT_SORT_LABEL) as AdminPaymentSort[]
).map((id) => ({ id, label: PAYMENT_SORT_LABEL[id] }))
export const isPaymentSort = (v: unknown): v is AdminPaymentSort =>
  typeof v === "string" && Object.hasOwn(PAYMENT_SORT_LABEL, v)

const KST_MS = 9 * 3_600_000
const DAY_MS = 86_400_000
/** 한국 시간 달력 날의 번호(1970-01-01 = 0) */
const kstDayNo = (ms: number) => Math.floor((ms + KST_MS) / DAY_MS)
/** 서버 화면이 요청마다 한 번 정하는 지금 시각 — 브라우저 쪽으로 넘겨 남은 때를 같은 글로 그린다(그리기 중 Date.now를 부르지 않게) */
export const requestNow = () => Date.now()
export type Due = { text: string; tone: "over" | "today" | "later" }
/** 입금 기한까지 남은 때(MA31) — 기한은 그날 24:00(= 다음 날 00:00)이라 마감 날은 기한 1ms 앞의 날. 지남 · 오늘 마감 · n일 남음 */
export function dueOf(deadline: string, now: number): Due {
  const end = Date.parse(deadline)
  // 24:00 그 순간까지는 기한 안(입금 기한 작업과 같은 경계) · 지난 뒤에도 자동 취소 작업(5분마다 — UW-08)이 돌기 전까지는 대기로 보인다(W3 AD-04)
  if (now > end) return { text: b2b.payment.due.over, tone: "over" }
  const days = kstDayNo(end - 1) - kstDayNo(now)
  return days <= 0
    ? { text: b2b.payment.due.today, tone: "today" }
    : { text: b2b.payment.due.later(days), tone: "later" }
}

// ── 견적(M06) ────────────────────────────────────────────────────────

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  // 사용자 웹과 같은 말(W8 개선 R19 — 웹 components/order/format.ts)
  requested: b2b.quote.status.requested,
  offered: b2b.quote.status.offered,
  converted: b2b.quote.status.converted,
  expired: b2b.quote.status.expired,
  // 1.10.0 — 담당자가 거절(9-③) · 거래처가 요청을 거둠(9-①)
  rejected: b2b.quote.status.rejected,
  withdrawn: b2b.quote.status.withdrawn,
}
export const QUOTE_STATUS_OPTIONS = (
  Object.keys(QUOTE_STATUS_LABEL) as QuoteStatus[]
).map((id) => ({ id, label: QUOTE_STATUS_LABEL[id] }))
export const isQuoteStatus = (v: unknown): v is QuoteStatus =>
  typeof v === "string" && Object.hasOwn(QUOTE_STATUS_LABEL, v)
export const QUOTE_TONES: Record<string, StatusTone> = {
  [QUOTE_STATUS_LABEL.requested]: { color: "warning", icon: Clock },
  [QUOTE_STATUS_LABEL.offered]: { color: "accent", icon: Send },
  [QUOTE_STATUS_LABEL.converted]: { color: "success", icon: CircleCheck },
  [QUOTE_STATUS_LABEL.expired]: { color: "default", icon: CalendarX },
  [QUOTE_STATUS_LABEL.rejected]: { color: "danger", icon: CircleX },
  [QUOTE_STATUS_LABEL.withdrawn]: { color: "default", icon: Undo2 },
}
export const QUOTE_SORT_LABEL: Record<AdminQuoteSort, string> = {
  todo: b2b.quote.sort.todo,
  requestedAt: b2b.quote.sort.oldest,
  "-requestedAt": b2b.quote.sort.newest,
}
export const QUOTE_SORT_DEFAULT: AdminQuoteSort = "todo"
export const QUOTE_SORT_OPTIONS = (
  Object.keys(QUOTE_SORT_LABEL) as AdminQuoteSort[]
).map((id) => ({ id, label: QUOTE_SORT_LABEL[id] }))
export const isQuoteSort = (v: unknown): v is AdminQuoteSort =>
  typeof v === "string" && Object.hasOwn(QUOTE_SORT_LABEL, v)
/** 부가세율 — 운영 설정 vatRate와 같다(견적서 쓰기의 미리 보기 합계용 · 저장되는 합계는 서버가 계산). M13 운영 설정 단위에서 설정을 읽게 바꾼다 */
export const VAT_RATE = 0.1
/** 담당자 답 길이(계약 1.10.0 QuoteOffer.reply · 9-② — 0-1,000자) */
export const QUOTE_REPLY_MAX = 1000
/** 견적서 유효기한의 기본 일수(MA06 — 운영 설정에 없으면) */
export const QUOTE_VALID_DAYS_DEFAULT = 30
/** 한국 날짜 YYYY-MM-DD의 24:00(= 다음 날 00:00 한국 시간) ISO — 유효기한 · 기한은 그날 끝까지 */
export const endOfKstDate = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00+09:00`) + DAY_MS).toISOString()

/** 부가세 — 공급가 합계 × 세율의 원 미만 버림(A38 — 사용자 웹 목 totalsOf와 같은 규칙) */
export function totalsOf(
  lines: { packPrice: number; quantity: number }[],
  vatRate: number
) {
  const subtotal = lines.reduce((a, l) => a + l.packPrice * l.quantity, 0)
  const vat = Math.floor((subtotal * Math.round(vatRate * 1000)) / 1000)
  return { subtotal, vat, shipping: 0, total: subtotal + vat }
}

// ── 표기 ─────────────────────────────────────────────────────────────

/** 사업자등록번호 — 「123-45-67890」(숫자 10자리가 아니면 그대로) */
export const formatBizNo = (v: string) =>
  /^\d{10}$/.test(v) ? `${v.slice(0, 3)}-${v.slice(3, 5)}-${v.slice(5)}` : v

/** 사업자등록번호 검증 숫자(국세청 규칙 — 가중치 1 3 7 1 3 7 1 3 5 · 9번째 자리 ×5의 10의 자리를 더함) — 사용자 웹 lib/mock/account.ts bizNoValid와 같다 */
export function bizNoValid(v: string): boolean {
  if (!/^[0-9]{10}$/.test(v)) return false
  const d = [...v].map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = w.reduce((s, x, i) => s + x * d[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return (10 - (sum % 10)) % 10 === d[9]
}

/** 파일 크기 — 「284KB」 · 「1.2MB」 */
export const formatBytes = (n: number) =>
  n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(n / 1024))}KB`

/** 끝 글자(닫는 『』 · 「」 · 괄호 앞)에 받침이 있나 — 숫자는 읽는 소리로(0 · 1 · 3 · 6 · 7 · 8은 받침), 한글이 아니면 없음으로 */
function batchim(word: string): { has: boolean; rieul: boolean } {
  const last = word.replace(/[』」)\]\s]+$/, "").slice(-1)
  if (/\d/.test(last))
    return { has: "013678".includes(last), rieul: "178".includes(last) }
  const c = last.charCodeAt(0) - 0xac00
  if (c < 0 || c > 11171) return { has: false, rieul: false }
  return { has: c % 28 !== 0, rieul: c % 28 === 8 }
}
/** 조사 짝 — 문구 파일의 값(「을/를」 · 「은/는」 · 「이/가」 · 「이면/면」 · 「으로/로」) */
type JosaPair = (typeof b2b.josa)[keyof typeof b2b.josa]
/** 이름 뒤 조사 — 받침에 따라 고른다: josa("박스", "을/를") → 「박스를」 · josa("단위 2", "이면/면") → 「단위 2면」. 「으로/로」는 ㄹ 받침이면 「로」 */
export function josa(word: string, pair: JosaPair): string {
  const [withB, withoutB] = pair.split("/")
  const b = batchim(word)
  const use = pair === b2b.josa.euro ? b.has && !b.rieul : b.has
  return `${word}${use ? withB : withoutB}`
}
/** 「을/를」 — 품번 BX-0103을 · 『골판지 박스』를 */
export const eul = (word: string): string => josa(word, b2b.josa.eul)

/** 거래처 홈 배너 띠에 보이는 수(W7 D03 · 결정 R04) — 사용자 웹 components/home/home-sections.tsx Banners가 노출 배너 앞 3개(큰 하나 + 작은 둘)만 그린다.
 *  어드민은 노출을 이 수까지만 켜게 한다(서버 쪽 막기는 백엔드 몫 — 계약 밖). 사용자 웹이 수를 바꾸면 같이 바꾼다 */
export const HOME_BANNER_MAX = 3

/** 판매 가능 상품 둘이 같은가 — 키 순서 · 고른 순서와 무관하게(방식이 같고 뺄 상품 · 고른 분류의 집합이 같으면) */
export function sameOffer(
  a: { mode: string; except: string[]; categories: string[] },
  b: { mode: string; except: string[]; categories: string[] }
): boolean {
  const set = (x: string[]) => [...new Set(x)].sort().join("\u0000")
  return (
    a.mode === b.mode &&
    set(a.except) === set(b.except) &&
    set(a.categories) === set(b.categories)
  )
}

// ── 고객 지원 · 콘텐츠(M09 · M10) ────────────────────────────────────

export type InquiryStatus = "waiting" | "answered"
export const INQUIRY_STATUS_LABEL: Record<InquiryStatus, string> = {
  waiting: b2b.inquiry.status.waiting,
  answered: b2b.inquiry.status.answered,
}
export const INQUIRY_STATUS_OPTIONS = (
  Object.keys(INQUIRY_STATUS_LABEL) as InquiryStatus[]
).map((id) => ({ id, label: INQUIRY_STATUS_LABEL[id] }))
export const isInquiryStatus = (v: unknown): v is InquiryStatus =>
  typeof v === "string" && Object.hasOwn(INQUIRY_STATUS_LABEL, v)
export const INQUIRY_TONES: Record<string, StatusTone> = {
  [INQUIRY_STATUS_LABEL.waiting]: { color: "warning", icon: Clock },
  [INQUIRY_STATUS_LABEL.answered]: { color: "success", icon: CircleCheck },
}
export const INQUIRY_SORT_LABEL: Record<AdminInquirySort, string> = {
  todo: b2b.inquiry.sort.todo,
  "-createdAt": b2b.inquiry.sort.newest,
}
export const INQUIRY_SORT_DEFAULT: AdminInquirySort = "todo"
export const INQUIRY_SORT_OPTIONS = (
  Object.keys(INQUIRY_SORT_LABEL) as AdminInquirySort[]
).map((id) => ({ id, label: INQUIRY_SORT_LABEL[id] }))
export const isInquirySort = (v: unknown): v is AdminInquirySort =>
  typeof v === "string" && Object.hasOwn(INQUIRY_SORT_LABEL, v)

/** 글 길이 [최소, 최대] — 계약(InquiryAnswer · NoticeInput · FaqInput · BannerInput)과 같다 */
export const TEXT_LIMITS = {
  answer: [2, 2000],
  noticeTitle: [2, 80],
  noticeBody: [2, 5000],
  faqCategory: [1, 20],
  faqQuestion: [2, 120],
  faqAnswer: [2, 2000],
  bannerTitle: [2, 40],
  bannerSub: [0, 60],
  bannerHref: [2, 200],
} as const
/** 배너 링크 — 같은 사이트 주소(/로 시작 · //는 안 됨 · 빈칸 없음) */
export const isSiteHref = (v: string) => /^\/(?!\/)\S*$/.test(v)

// ── 대시보드 ─────────────────────────────────────────────────────────

/** 처리할 일 열쇠 — 계약 AdminDashboard.todo[].key */
export type TodoKey = AdminDashboard["todo"][number]["key"]
/** 처리할 일(MA21 — 취소 · 반품 요청은 목록 거르기가 상태 하나라 둘로 나눔 · 1.8.0 출고 준비 대기 · 환불 대기 — R10 · R17 · 아홉) — 이름 · 무엇을 하면 되는지 */
export const TODO_LABEL: Record<TodoKey, { label: string; hint: string }> = {
  signups: b2b.todo.signups,
  quotes: b2b.todo.quotes,
  transfers: b2b.todo.transfers,
  prepares: b2b.todo.prepares,
  shipments: b2b.todo.shipments,
  cancels: b2b.todo.cancels,
  returns: b2b.todo.returns,
  refunds: b2b.todo.refunds,
  inquiries: b2b.todo.inquiries,
}

// ── 통계 · 운영 설정(M11 · M13) ──────────────────────────────────────

export const STATS_UNIT_LABEL: Record<
  StatsUnit,
  { label: string; window: string }
> = {
  day: b2b.stats.unit.day,
  week: b2b.stats.unit.week,
  month: b2b.stats.unit.month,
}
export const STATS_UNITS = Object.keys(STATS_UNIT_LABEL) as StatsUnit[]
export const isStatsUnit = (v: unknown): v is StatsUnit =>
  typeof v === "string" && Object.hasOwn(STATS_UNIT_LABEL, v)
export const STATS_SORT_LABEL: Record<StatsAccountSort, string> = {
  "-net": b2b.stats.sort.netDesc,
  "-orders": b2b.stats.sort.ordersDesc,
  companyName: b2b.stats.sort.companyName,
}
export const STATS_SORT_DEFAULT: StatsAccountSort = "-net"
export const isStatsSort = (v: unknown): v is StatsAccountSort =>
  typeof v === "string" && Object.hasOwn(STATS_SORT_LABEL, v)

/** 운영 설정 범위 [최소, 최대] — 계약 SettingsPatch와 같다 */
export const SETTINGS_LIMITS = {
  transferDeadlineDays: [1, 14],
  returnPeriodDays: [1, 30],
  quoteValidDays: [1, 90],
} as const
export const DOC_LABEL = b2b.docs
/** 약관 판 — YYYY-MM-DD */
export const DOC_VERSION = /^\d{4}-\d{2}-\d{2}$/

// ── 엑셀(M12 — CSV만) ────────────────────────────────────────────────

/** 상품 CSV 머리 줄 — 내려받기 · 올리기 양식이 같다(이름 · 순서가 다르면 올리기 거절 — MR07 「샘플양식대로」) */
export const PRODUCT_CSV_HEADERS = b2b.csv.productHeaders
/** 판매 칸 글 */
export const SALE_CSV = b2b.csv.sale
/** 공급가 CSV 머리 줄(1.10.0 · 요청서 1-①) — 내려받기 · 올리기 양식이 같다. 상호 · 품명은 참고 칸(읽지 않는다) · 공급가 「-」 = 지움 */
export const PRICE_CSV_HEADERS = b2b.csv.priceHeaders
/** 공급가 칸의 「지움」 표시 */
export const PRICE_CSV_CLEAR = "-"
/** 가져오기 미리 보기 줄 결과(1.10.0) — 공급가 change · same · error / 주문 ok · error */
export const PRICE_IMPORT_KIND = b2b.csv.priceImportKind
export const ORDER_IMPORT_KIND = b2b.csv.orderImportKind
export const IMPORT_KIND_TONES: Record<string, StatusTone> = {
  [PRICE_IMPORT_KIND.change]: { color: "warning", icon: CircleAlert },
  [PRICE_IMPORT_KIND.same]: { color: "default", icon: CircleCheck },
  [PRICE_IMPORT_KIND.error]: { color: "danger", icon: CircleX },
  [ORDER_IMPORT_KIND.ok]: { color: "accent", icon: CircleCheck },
}
/** 주문 일괄 등록 CSV 머리 줄(1.10.0 · 요청서 3) — 주문 묶음이 같은 줄 = 한 주문 · 받는 분 ~ 메모는 묶음 첫 줄 값 */
export const ORDER_IMPORT_CSV_HEADERS = b2b.csv.orderImportHeaders
/** 올리기 상한 — 계약 ProductUploadRequest */
export const UPLOAD_MAX_ROWS = 1000
export const UPLOAD_MAX_BYTES = 1_048_576
/** 공급가 올리기 상한(6차 고침 12 · 백엔드 src/admin/imports.ts와 같다) — 파일 4MiB(데모 Vercel 요청 본문 4.5MB 안쪽) · 줄 수 대신 바뀌는 줄 1,000(바뀌지 않는 줄은 세지 않는다) */
export const PRICE_UPLOAD_MAX_BYTES = 4 * 1_048_576
export const PRICE_CHANGES_MAX = 1000
/** 공급가 파일 크기 초과 글(백엔드와 같은 글) */
export const PRICE_TOO_BIG = b2b.csv.priceTooBig(
  PRICE_UPLOAD_MAX_BYTES / 1_048_576
)
/** 주문 CSV 머리 줄(개인정보 — 받는 분 · 연락처 · 주소) */
export const ORDER_CSV_HEADERS = b2b.csv.orderHeaders

// ── 상품 사진(1.4.0 초안 — 백엔드 레포 docs/이미지-설계안.md) ─────────────
/** 상품당 최대 장수(사용자 결정 2026-10-27 — 설계안 §3 Q1) */
export const IMAGE_LIMIT = 5
/** 두 크기의 긴 변(px) — small 카드 · 줄 · large 상세(설계안 §3 Q3). 어드민 브라우저가 canvas로 줄여 JPEG로 올린다 */
export const IMAGE_SIZES = { small: 400, large: 1200 } as const
/** 한 파일 상한(바이트) — 2MB(데모 전환 · 계약 1.14.0 · 사용자 「업로드 제한만 바꿔」 2026-11-17): 두 장(small · large) 한 요청이 Vercel 함수 본문 상한 4.5MB 안에 들게.
 *  줄인 JPEG는 보통 수백 KB(설계안 §2-5) — 넘으면 브라우저가 품질을 낮춰 다시 줄인다(lib/photo.ts). 전 4MB(백엔드 `src/images.ts` `IMAGE_FILE_MAX` — 1.14.0에서 같은 값으로) */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024
/** 고를 수 있는 형식(설계안 §3 Q2 — HEIC 등은 거절) */
export const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp"] as const

/** 목록 기본 거르기(W8 라-03 · 마-04 · 마-05 · 마-16) — 메뉴로 열면 처리할 것만 본다.
 *  주소에 값이 없으면 기본 · 「전체」는 주소 값 `all`(목록 훅 useListNav의 defaults가 칩을 풀면 넣는다) · 모르는 값도 전체 */
export const LIST_DEFAULTS = {
  signups: { status: "pending" },
  quotes: { status: "requested" },
  payments: { method: "transfer", status: "pending" },
  inquiries: { status: "waiting" },
} as const
export function withDefault<T extends string>(
  raw: string | undefined,
  is: (v: unknown) => v is T,
  def: T
): T | undefined {
  if (raw === undefined) return def
  return is(raw) ? raw : undefined
}

/** 은행 고르기 목록(1.10.0 · 왕복-21 · 결정 ⑭) — 백엔드 상수(src/shop/rules.ts BANKS)와 같은 값 · 목 GET /settings banks가 준다.
 *  화면은 응답의 banks를 쓴다(이 상수는 목만) · 목록에 없으면 「기타: 은행 이름」 */
export const BANKS = b2b.banks
/** 「기타: 은행 이름」의 머리 — 목록에 없는 은행(결정 ⑭) */
export const BANK_OTHER_PREFIX = b2b.bankOtherPrefix
/** 은행 칸 — 목록 안 이름 또는 「기타: 은행 이름」 · 30자까지(백엔드 src/shop/rules.ts isBank와 같은 판정 · 목이 쓴다) */
export const isBank = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= 30 &&
  ((BANKS as readonly string[]).includes(v) || /^기타: \S.*$/.test(v))

// ── 검색 칸(1.11.0 · 라 — 계약 ProductSearchField · DealerSearchField · 기본 all) ──
const SF = b2b.searchField
export const PRODUCT_FIELD_LABEL: Record<ProductSearchField, string> = {
  all: SF.all,
  name: SF.name,
  sku: SF.sku,
  spec: SF.spec,
}
export const DEALER_FIELD_LABEL: Record<DealerSearchField, string> = {
  all: SF.all,
  company: SF.company,
  bizNo: SF.bizNo,
  manager: SF.manager,
  email: SF.email,
}
export const PRODUCT_FIELD_OPTIONS = Object.entries(PRODUCT_FIELD_LABEL).map(
  ([id, label]) => ({ id, label })
)
export const DEALER_FIELD_OPTIONS = Object.entries(DEALER_FIELD_LABEL).map(
  ([id, label]) => ({ id, label })
)
export const isProductField = (v: unknown): v is ProductSearchField =>
  typeof v === "string" && Object.hasOwn(PRODUCT_FIELD_LABEL, v)
export const isDealerField = (v: unknown): v is DealerSearchField =>
  typeof v === "string" && Object.hasOwn(DEALER_FIELD_LABEL, v)
/** 검색 칩 글 — 전체면 기존 글(plain), 칸을 골랐으면 「검색(칸): 글」 */
export const searchCondLabel = (
  q: string,
  fieldLabel: string | undefined,
  plain: (q: string) => string
) => (fieldLabel ? SF.cond(fieldLabel, q) : plain(q))
