// 서버 화면이 부르는 업무 조회 — 계약(contract/openapi.yaml)의 어드민 업무 연산 그대로(플랫폼 조회는 lib/api/server.ts).
// 목 모드는 같은 프로세스의 목(lib/mock)을 바로 부르고, 백엔드 모드(W5)는 call이 계약 경로를 fetch한다(lib/api/server.ts — 쿠키 admin_session만 · x-internal-secret)
// review는 검토 상태(?state=) — 계약 밖 값(검토 모드가 아니면 버린다 · 백엔드 모드는 머리글 x-review-state로)
import "server-only"

import { bizState } from "@/lib/mock/biz"
import * as catalog from "@/lib/mock/catalog"
import * as content from "@/lib/mock/content"
import * as dashboard from "@/lib/mock/dashboard"
import * as dealers from "@/lib/mock/dealers"
import * as grades from "@/lib/mock/grades"
import * as settings from "@/lib/mock/settings"
import * as signups from "@/lib/mock/signups"
import * as stats from "@/lib/mock/stats"
import * as trade from "@/lib/mock/trade"

import { call, pathOf } from "./server"
import type {
  AccountPriceQuery,
  AccountQuery,
  ApiResult,
  InquiryQuery,
  NoticeQuery,
  OkBody,
  OrderQuery,
  PaymentQuery,
  ProductQuery,
  QuoteQuery,
  SignupQuery,
} from "./types"

// ── 가입 신청(M02) ───────────────────────────────────────────────────

/** GET /admin/signups */
export function listSignups(
  query: SignupQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListSignups">>> {
  return call(
    (c) => signups.listSignups(c, query, bizState(review)),
    pathOf("/admin/signups", query),
    review
  )
}

/** GET /admin/signups/{id} — 승인된 계정 · 없는 id는 404. 보면 감사 기록에 조회가 남는다 */
export function getSignup(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetSignup">>> {
  return call(
    (c) => signups.getSignup(c, id, bizState(review)),
    `/admin/signups/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/grades — 등급 · 이용 권한 · 거래처 수(승인 때 고르기 · 등급 화면) */
export function listGrades(
  review?: string | null
): Promise<ApiResult<OkBody<"adminListGrades">>> {
  return call(
    (c) => grades.listGrades(c, bizState(review)),
    "/admin/grades",
    review
  )
}

// ── 거래처 · 가격(M03) ───────────────────────────────────────────────

/** GET /admin/accounts */
export function listAccounts(
  query: AccountQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListAccounts">>> {
  return call(
    (c) => dealers.listAccounts(c, query, bizState(review)),
    pathOf("/admin/accounts", query),
    review
  )
}

/** GET /admin/accounts/{id} — 승인 전 · 반려 · 없는 id는 404. 보면 감사 기록에 조회가 남는다 */
export function getAccount(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetAccount">>> {
  return call(
    (c) => dealers.getAccount(c, id, bizState(review)),
    `/admin/accounts/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/accounts/{id}/prices — 상품별 지금 가격과 근거 */
export function listAccountPrices(
  id: string,
  query: AccountPriceQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListAccountPrices">>> {
  return call(
    (c) => dealers.listAccountPrices(c, id, query, bizState(review)),
    pathOf(`/admin/accounts/${encodeURIComponent(id)}/prices`, query),
    review
  )
}

// ── 상품 · 분류(M05) ─────────────────────────────────────────────────

/** GET /admin/products */
export function listProducts(
  query: ProductQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListProducts">>> {
  return call(
    (c) => catalog.listProducts(c, query, bizState(review)),
    pathOf("/admin/products", query),
    review
  )
}

/** GET /admin/products/{id} */
export function getProduct(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetProduct">>> {
  return call(
    (c) => catalog.getProduct(c, id, bizState(review)),
    `/admin/products/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/categories — 정한 순서 · 상품 수 */
export function listCategories(
  review?: string | null
): Promise<ApiResult<OkBody<"adminListCategories">>> {
  return call(
    (c) => catalog.listCategories(c, bizState(review)),
    "/admin/categories",
    review
  )
}

// ── 견적(M06) · 주문(M07) · 결제 · 입금(M08) ────────────────────────

/** GET /admin/quotes */
export function listQuotes(
  query: QuoteQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListQuotes">>> {
  return call(
    (c) => trade.listQuotes(c, query, bizState(review)),
    pathOf("/admin/quotes", query),
    review
  )
}

/** GET /admin/quotes/{id} */
export function getQuote(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetQuote">>> {
  return call(
    (c) => trade.getQuote(c, id, bizState(review)),
    `/admin/quotes/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/orders */
export function listOrders(
  query: OrderQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListOrders">>> {
  return call(
    (c) => trade.listOrders(c, query, bizState(review)),
    pathOf("/admin/orders", query),
    review
  )
}

/** GET /admin/orders/{id} — 보면 감사 기록에 「주문 조회」 */
export function getOrder(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetOrder">>> {
  return call(
    (c) => trade.getOrder(c, id, bizState(review)),
    `/admin/orders/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/payments */
export function listPayments(
  query: PaymentQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListPayments">>> {
  return call(
    (c) => trade.listPayments(c, query, bizState(review)),
    pathOf("/admin/payments", query),
    review
  )
}

// ── 대시보드 · 고객 지원 · 콘텐츠(M09 · M10) ────────────────────────

/** GET /admin/dashboard — 처리할 일 · 오늘 · 이번 달 매출 */
export function getDashboard(
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetDashboard">>> {
  return call(
    (c) => dashboard.getDashboard(c, bizState(review)),
    "/admin/dashboard",
    review
  )
}

/** GET /admin/inquiries */
export function listInquiries(
  query: InquiryQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListInquiries">>> {
  return call(
    (c) => content.listInquiries(c, query, bizState(review)),
    pathOf("/admin/inquiries", query),
    review
  )
}

/** GET /admin/inquiries/{id} */
export function getInquiry(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetInquiry">>> {
  return call(
    (c) => content.getInquiry(c, id, bizState(review)),
    `/admin/inquiries/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/notices */
export function listNotices(
  query: NoticeQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListNotices">>> {
  return call(
    (c) => content.listNotices(c, query, bizState(review)),
    pathOf("/admin/notices", query),
    review
  )
}

/** GET /admin/notices/{id} */
export function getNotice(
  id: string
): Promise<ApiResult<OkBody<"adminGetNotice">>> {
  return call(
    (c) => content.getNotice(c, id),
    `/admin/notices/${encodeURIComponent(id)}`
  )
}

/** GET /admin/faqs */
export function listFaqs(
  review?: string | null
): Promise<ApiResult<OkBody<"adminListFaqs">>> {
  return call(
    (c) => content.listFaqs(c, bizState(review)),
    "/admin/faqs",
    review
  )
}

/** GET /admin/banners */
export function listBanners(
  review?: string | null
): Promise<ApiResult<OkBody<"adminListBanners">>> {
  return call(
    (c) => content.listBanners(c, bizState(review)),
    "/admin/banners",
    review
  )
}

// ── 통계 · 운영 설정(M11 · M13) ──────────────────────────────────────

/** GET /admin/stats — 단위(일 · 주 · 월)마다 매출 · 주문 수 · 거래처별 구매 */
export function getStats(
  query: { unit?: string; sort?: string; from?: string; to?: string },
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetStats">>> {
  return call(
    (c) => stats.getStats(c, query, bizState(review)),
    pathOf("/admin/stats", query),
    review
  )
}

/** GET /admin/settings */
export function getSettings(
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetSettings">>> {
  return call(
    (c) => settings.getSettings(c, bizState(review)),
    "/admin/settings",
    review
  )
}
