// 계약(contract/openapi.yaml)에서 만든 타입(schema.d.ts)의 짧은 이름 + 응답 모양
// 타입을 고치려면 계약을 고치고 `pnpm contract:types` — 이 파일 · schema.d.ts에 모양을 손으로 쓰지 않는다
import type { components, operations } from "./schema"

type S = components["schemas"]

export type Problem = S["Problem"]
export type FieldError = S["FieldError"]
// 어드민 플랫폼 — 계약 사본에서는 사용자 웹 스키마(Me · LoginRequest …)와 겹치지 않게 Admin 접두가 붙었다. 이 레포의 코드는 짧은 이름을 그대로 쓴다
export type LoginFailed = S["AdminLoginFailed"]
export type LoginLocked = S["AdminLoginLocked"]
export type LoginInput = S["AdminLoginInput"]
export type Me = S["AdminMe"]
export type MePatch = S["AdminMePatch"]
export type PasswordChange = S["AdminPasswordChange"]
export type AdminRole = S["AdminRole"]
export type AdminStatus = S["AdminStatus"]
export type AdminSort = S["AdminSort"]
export type Admin = S["Admin"]
export type AdminDetail = S["AdminDetail"]
export type AdminPage = S["AdminPage"]
export type AdminInvite = S["AdminInvite"]
export type AdminPatch = S["AdminPatch"]
export type AdminRejected = S["AdminRejected"]
export type AdminInviteAccept = S["AdminInviteAccept"]
export type InviteRejected = S["InviteRejected"]
export type TestMail = S["TestMail"]
export type AuditAction = S["AuditAction"]
export type AuditEntry = S["AuditEntry"]
export type AuditPage = S["AuditPage"]
export type AuditExportRequest = S["AuditExportRequest"]

// 업무(사용자 웹 계약 사본의 스키마) — 목 상태(lib/mock/store.ts)와 어드민 화면이 쓴다
export type AccountStatus = S["AccountStatus"]
export type Permissions = S["Permissions"]
export type Company = S["Company"]
export type Manager = S["Manager"]
export type TaxInfo = S["TaxInfo"]
export type Category = S["Category"]
export type Address = S["Address"]
export type Agreement = S["Agreement"]
export type BankAccount = S["BankAccount"]
export type OrderLine = S["OrderLine"]
export type OrderStatus = S["OrderStatus"]
export type PaymentMethod = S["PaymentMethod"]
export type PaymentStatus = S["PaymentStatus"]
export type Claim = S["Claim"]
export type Totals = S["Totals"]
export type Settings = S["Settings"]
export type Grade = S["Grade"]
export type SignupStatus = S["SignupStatus"]
export type SignupSort = S["SignupSort"]
export type SignupSummary = S["SignupSummary"]
export type SignupPage = S["SignupPage"]
export type SignupDetail = S["SignupDetail"]
export type SignupDecision = S["SignupDecision"]
export type SignupDecided = S["SignupDecided"]
export type SignupDecisionRejected = S["SignupDecisionRejected"]
export type AccountSort = S["AccountSort"]
export type AccountOffer = S["AccountOffer"]
export type AccountSummary = S["AccountSummary"]
export type AccountPage = S["AccountPage"]
export type AccountDetail = S["AccountDetail"]
export type AccountOrderLine = S["AccountOrderLine"]
export type PriceSource = S["PriceSource"]
export type AccountPriceFilter = S["AccountPriceFilter"]
/** 검색 칸(1.11.0 · 라) */
export type ProductSearchField = S["ProductSearchField"]
export type DealerSearchField = S["DealerSearchField"]
export type AccountPriceRow = S["AccountPriceRow"]
export type AccountPricePage = S["AccountPricePage"]
export type AccountPricingPatch = S["AccountPricingPatch"]
export type AdminPricingRejected = S["AdminPricingRejected"]
export type AccountCompanyPatch = S["AccountCompanyPatch"]
// 1.10.0 가 거래처 · 가입 — 정지 · 해제(8-①) · 가격 조건 영향 수(정책 ⑰)
export type DealerStatus = S["DealerStatus"]
export type AccountSuspendInput = S["AccountSuspendInput"]
export type AccountStatusRejected = S["AccountStatusRejected"]
export type PricingImpact = S["PricingImpact"]
export type Price = S["Price"]
export type Pack = S["Pack"]
export type StockLevel = S["StockLevel"]
export type ProductAudience = S["ProductAudience"]
export type GradeInput = S["GradeInput"]
export type GradePatch = S["GradePatch"]
export type InUseRejected = S["InUseRejected"]
export type ProductSaleFilter = S["ProductSaleFilter"]
export type AdminProductSort = S["AdminProductSort"]
export type AdminProduct = S["AdminProduct"]
export type AdminProductPage = S["AdminProductPage"]
export type AdminProductDetail = S["AdminProductDetail"]
export type ProductImage = S["ProductImage"]
export type AdminProductImages = S["AdminProductImages"]
export type ProductImageArrangement = S["ProductImageArrangement"]
export type ProductImageRejected = S["ProductImageRejected"]
export type ProductInput = S["ProductInput"]
export type ProductPatch = S["ProductPatch"]
export type AdminCategory = S["AdminCategory"]
export type CategoryInput = S["CategoryInput"]
export type CategoryPatch = S["CategoryPatch"]
export type QuoteStatus = S["QuoteStatus"]
export type QuoteOffer = S["QuoteOffer"]
export type AdminQuoteSort = S["AdminQuoteSort"]
export type AdminQuoteSummary = S["AdminQuoteSummary"]
export type AdminQuoteLine = S["AdminQuoteLine"]
export type AdminQuoteDetail = S["AdminQuoteDetail"]
export type AdminQuotePage = S["AdminQuotePage"]
export type AdminQuoteRejected = S["AdminQuoteRejected"]
export type Payment = S["Payment"]
export type Shipment = S["Shipment"]
export type AdminOrderSort = S["AdminOrderSort"]
export type AdminOrderSummary = S["AdminOrderSummary"]
export type AdminOrderAction = S["AdminOrderAction"]
export type AdminOrderDetail = S["AdminOrderDetail"]
export type AdminOrderPage = S["AdminOrderPage"]
export type AdminOrderPatch = S["AdminOrderPatch"]
export type AdminOrderAdvance = S["AdminOrderAdvance"]
export type AdminOrderRejected = S["AdminOrderRejected"]
export type AdminOrderSeen = S["AdminOrderSeen"]
export type AdminOrderCancel = S["AdminOrderCancel"]
export type ReasonInput = S["ReasonInput"]
export type OrderHistoryEvent = S["OrderHistoryEvent"]
export type RefundAccount = S["RefundAccount"]
export type Carrier = S["Carrier"]
export type ShipmentInput = S["ShipmentInput"]
export type AdminPaymentSort = S["AdminPaymentSort"]
export type AdminPaymentRow = S["AdminPaymentRow"]
export type AdminPaymentPage = S["AdminPaymentPage"]
export type AdminDashboard = S["AdminDashboard"]
export type SalesFigure = S["SalesFigure"]
export type AdminInquirySort = S["AdminInquirySort"]
export type AdminInquiry = S["AdminInquiry"]
export type AdminInquiryPage = S["AdminInquiryPage"]
export type InquiryAnswer = S["InquiryAnswer"]
export type Notice = S["Notice"]
export type NoticePage = S["NoticePage"]
export type NoticeInput = S["NoticeInput"]
export type NoticePatch = S["NoticePatch"]
export type Faq = S["Faq"]
export type FaqInput = S["FaqInput"]
export type FaqPatch = S["FaqPatch"]
export type AdminBanner = S["AdminBanner"]
export type BannerInput = S["BannerInput"]
export type BannerPatch = S["BannerPatch"]
export type StatsUnit = S["StatsUnit"]
export type StatsAccountSort = S["StatsAccountSort"]
export type AdminStats = S["AdminStats"]
export type AdminSettings = S["AdminSettings"]
export type SettingsPatch = S["SettingsPatch"]
export type ProductUploadPreview = S["ProductUploadPreview"]
export type ProductUploadResult = S["ProductUploadResult"]
export type UploadRejected = S["UploadRejected"]
export type PriceImportPreview = S["PriceImportPreview"]
export type PriceImportResult = S["PriceImportResult"]
export type OrderImportPreview = S["OrderImportPreview"]
export type OrderImportResult = S["OrderImportResult"]
export type OrderExportRequest = S["OrderExportRequest"]

type Operation = keyof operations
type JsonOf<R> = R extends { content: { "application/json": infer T } }
  ? T
  : never

/** 계약의 성공 응답 본문 — 연산 이름(operationId)과 상태 코드로 꺼낸다 */
export type OkBody<
  Op extends Operation,
  Code extends keyof operations[Op]["responses"] = 200 &
    keyof operations[Op]["responses"],
> = JsonOf<operations[Op]["responses"][Code]>

/** 계약의 조회 조건(query) */
export type QueryOf<Op extends Operation> = NonNullable<
  operations[Op]["parameters"]["query"]
>

export type AdminQuery = QueryOf<"adminListStaff">
export type AuditQuery = QueryOf<"adminListAudit">
export type SignupQuery = QueryOf<"adminListSignups">
export type AccountQuery = QueryOf<"adminListAccounts">
export type AccountPriceQuery = QueryOf<"adminListAccountPrices">
export type ProductQuery = QueryOf<"adminListProducts">
export type QuoteQuery = QueryOf<"adminListQuotes">
export type OrderQuery = QueryOf<"adminListOrders">
export type PaymentQuery = QueryOf<"adminListPayments">
export type InquiryQuery = QueryOf<"adminListInquiries">
export type NoticeQuery = QueryOf<"adminListNotices">

/**
 * 서버 조회(lib/api/server.ts)와 브라우저 명령(lib/api/client.ts)이 같은 모양으로 돌려준다.
 * 실패는 RFC 9457 Problem Details + code. 연결이 끊기면 status 0 · code "NETWORK" · problem+json이 아닌 5xx는 code "SERVER_ERROR"(lib/api/client.ts)
 */
export type ApiResult<T, P extends Problem = Problem> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; problem: P }
