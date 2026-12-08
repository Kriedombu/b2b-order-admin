// 브라우저에서 부르는 명령 — 계약(contract/openapi.yaml)의 POST · PATCH · DELETE 그대로(타입은 schema.d.ts에서). 사용자 웹 lib/api/client.ts 꼴
// 같은 시도는 같은 Idempotency-Key로 보낸다 — 두 번 눌러도, 연결이 끊겨 다시 보내도 서버에서는 한 번이다(로그인 · 로그아웃은 키 없음)
// 결과 모양은 서버 조회(lib/api/server.ts)와 같다: 성공 { ok, status, data } · 실패 { ok: false, status, problem }
// 응답은 interpret 한 곳에서 나눈다 — 계약 problem · 연결 끊김(status 0 — 다시 시도) · 서버 오류(problem이 아닌 5xx — 다시 시도) · 예상 밖 응답(problem이 아닌 4xx · JSON이 아닌 2xx)
// 검토 모드의 ?state=는 review로 받아 머리글 X-Review-State로 목에 전한다(계약 밖 · 같은 화면 상태로 거절 · 오류를 흉내)
import { REVIEW_MODE, REVIEW_STATE_HEADER } from "@/components/review/mode"

import type {
  AccountCompanyPatch,
  AccountOffer,
  AccountStatusRejected,
  AccountSuspendInput,
  AccountPricingPatch,
  AdminInvite,
  AdminOrderAdvance,
  AdminOrderPatch,
  AdminOrderCancel,
  AdminOrderRejected,
  AdminOrderSeen,
  AdminPricingRejected,
  AdminQuoteRejected,
  BannerInput,
  BannerPatch,
  FaqInput,
  FaqPatch,
  InquiryAnswer,
  NoticeInput,
  NoticePatch,
  AdminInviteAccept,
  AdminPatch,
  AdminRejected,
  CategoryInput,
  CategoryPatch,
  GradeInput,
  GradePatch,
  InUseRejected,
  InviteRejected,
  ApiResult,
  LoginFailed,
  LoginInput,
  LoginLocked,
  MePatch,
  OkBody,
  PasswordChange,
  ProductImageArrangement,
  ProductImageRejected,
  ProductInput,
  ProductPatch,
  QuoteOffer,
  ReasonInput,
  OrderExportRequest,
  AuditExportRequest,
  SettingsPatch,
  UploadRejected,
  ShipmentInput,
  SignupDecision,
  SignupDecisionRejected,
  Problem,
} from "./types"
import { common } from "@/lib/copy/common"

/** 연결이 끊겼을 때(요청 · 응답 읽기 실패 — status 0) — 다시 시도할 수 있다 */
export const NETWORK_PROBLEM: Problem = {
  type: "about:blank",
  title: common.api.network.title,
  status: 0,
  code: "NETWORK",
  detail: common.api.network.detail,
}

/**
 * problem+json이 아닌 5xx(앞단 502 · 503 HTML 등 · 계약 밖) — 서버가 처리하지 못했다. 다시 시도할 수 있다(W7 D13 — 끊김과 나눔).
 * 글은 백엔드가 /api/admin*에 내는 500 problem+json code INTERNAL(계약 1.7.0 ServerError)과 같다 — 같은 글인지 보는 검사는 없다(CHANGELOG.md CC-45)
 */
export const SERVER_PROBLEM: Problem = {
  type: "about:blank",
  title: common.api.server.title,
  status: 500,
  code: "SERVER_ERROR",
  detail: common.api.server.detail,
}

/** 예상 밖 응답 — problem+json이 아닌 4xx(앞단 프록시가 막은 HTML 등) · JSON이 아닌 2xx. 곧바로 다시 보내도 같을 수 있어 다시 시도하지 않는다 */
export const UNEXPECTED_PROBLEM: Problem = {
  type: "about:blank",
  title: common.api.unexpected.title,
  status: 400,
  code: "UNEXPECTED_RESPONSE",
  detail: common.api.unexpected.detail,
}

/** problem+json이 아닌 실패 응답 — 5xx는 다시 시도할 수 있는 서버 오류로(끊김 글이 아니다), 4xx는 예상 밖 응답으로 */
export const notProblem = (status: number): Problem =>
  status >= 500
    ? { ...SERVER_PROBLEM, status }
    : { ...UNEXPECTED_PROBLEM, status }

/** 다시 시도해도 되는 실패인가 — 연결 끊김 · 서버 오류(5xx) */
export const isRetryable = (r: { ok: boolean; status: number }) =>
  !r.ok && (r.status === 0 || r.status >= 500)

/**
 * 받은 응답 하나를 결과로 — 응답 해석은 이 함수 한 곳(서버 조회가 fetch로 바뀌면 그쪽도 이것을 쓴다)
 *   - 2xx: 본문이 없으면(204) data null, JSON이면 그 값. JSON이 아니면 성공으로 보지 않는다(예상 밖 응답)
 *   - 실패: Content-Type이 application/problem+json이고 code가 문자열이면 계약 problem 그대로, 그 밖은 notProblem
 */
export function interpret<T, P extends Problem = Problem>(
  status: number,
  contentType: string | null,
  text: string
): ApiResult<T, P | Problem> {
  const media = (contentType ?? "").split(";")[0].trim().toLowerCase()
  let json: unknown = undefined
  try {
    json = text ? JSON.parse(text) : undefined
  } catch {
    json = undefined
  }
  if (status >= 200 && status < 300) {
    if (!text) return { ok: true, status, data: null as T }
    if (json !== undefined && /^application\/([\w.+-]+\+)?json$/.test(media))
      return { ok: true, status, data: json as T }
    return { ok: false, status, problem: { ...UNEXPECTED_PROBLEM, status } }
  }
  if (
    media === "application/problem+json" &&
    json !== null &&
    typeof json === "object" &&
    typeof (json as { code?: unknown }).code === "string"
  )
    return { ok: false, status, problem: json as P }
  return { ok: false, status, problem: notProblem(status) }
}

type Send = {
  body?: unknown
  /** multipart 본문(1.4.0 사진 올리기) — content-type은 정하지 않는다(브라우저가 경계 문자열과 함께 단다) */
  form?: FormData
  /** Idempotency-Key — 명령(만들기 · 고치기 · 지우기) */
  key?: string
  /** 검토 상태(?state=) — 검토 모드에서만 머리글로 */
  review?: string | null
}

async function send<T, P extends Problem>(
  // GET은 확인 창이 열린 뒤 부르는 읽기(1.10.0 getPricingImpact) — 서버 화면의 조회는 lib/api/server-biz.ts
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  { body, form, key, review }: Send = {}
): Promise<ApiResult<T, P | Problem>> {
  const headers: Record<string, string> = {}
  if (body !== undefined && !form) headers["content-type"] = "application/json"
  if (key) headers["Idempotency-Key"] = key
  if (REVIEW_MODE && review) headers[REVIEW_STATE_HEADER] = review
  try {
    const res = await fetch(`/api${path}`, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    })
    const text = await res.text()
    return interpret<T, P>(res.status, res.headers.get("content-type"), text)
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

// ── 세션 ─────────────────────────────────────────────────────────────

/** GET /admin/me — 이 세션의 비밀번호 다시 확인 창(1.11.0 · 사 — AdminMe.reauthUntil). 내려받기 창이 열릴 때 지금 값을 다시 읽는다 */
export function readMe() {
  return send<OkBody<"adminGetMe">, Problem>("GET", "/admin/me")
}

/** POST /admin/session — 로그인. 204면 세션 쿠키가 생긴다 · 401 LoginFailed(remaining) · 429 LoginLocked(retryAfter) */
export function login(body: LoginInput) {
  return send<null, LoginFailed | LoginLocked>("POST", "/admin/session", {
    body,
  })
}

/** DELETE /admin/session — 로그아웃(세션이 없어도 204) */
export function logout() {
  return send<null, Problem>("DELETE", "/admin/session")
}

/** PATCH /admin/me — 내 이름. 422 칸 오류 */
export function updateMe(body: MePatch, key: string, review?: string | null) {
  return send<OkBody<"adminUpdateMe">, Problem>("PATCH", "/admin/me", {
    body,
    key,
    review,
  })
}

/** POST /admin/me/password — 비밀번호 바꾸기(204 · 이 세션은 남고 다른 세션은 끝남). 422면 problem.errors(current · next) */
export function changePassword(
  body: PasswordChange,
  key: string,
  review?: string | null
) {
  return send<null, Problem>("POST", "/admin/me/password", {
    body,
    key,
    review,
  })
}

// ── 관리자 계정 ──────────────────────────────────────────────────────

/** POST /admin/staff — 초대(키 필수). 409 EMAIL_TAKEN · 422 칸 오류 */
export function inviteAdmin(
  body: AdminInvite,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminInviteStaff", 201>, Problem>(
    "POST",
    "/admin/staff",
    {
      body,
      key,
      review,
    }
  )
}

/** PATCH /admin/staff/{id} — 역할 바꾸기 · 비활성화 · 다시 활성화. 409 AdminRejected(SELF_LOCKOUT) */
/** POST /admin/staff/{id}/invite — 초대 메일 다시 보내기(1.3.0) */
export function resendInvite(id: string, key: string, review?: string | null) {
  return send<OkBody<"adminResendInvite">, Problem>(
    "POST",
    `/admin/staff/${encodeURIComponent(id)}/invite`,
    { key, review }
  )
}

/** POST /admin/invites/accept — 초대 수락 · 비밀번호 정하기(로그인 전 · 1.3.0). 204 · 409 TOKEN_USED · TOKEN_EXPIRED · 422 */
export function acceptInvite(body: AdminInviteAccept, review?: string | null) {
  return send<null, InviteRejected | Problem>("POST", "/admin/invites/accept", {
    body,
    review,
  })
}

export function updateAdmin(
  id: string,
  body: AdminPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminUpdateStaff">, AdminRejected>(
    "PATCH",
    `/admin/staff/${encodeURIComponent(id)}`,
    { body, key, review }
  )
}

// ── 가입 신청(M02) ───────────────────────────────────────────────────

/** POST /admin/signups/{id}/decide — 승인 · 반려. 409 SIGNUP_NOT_PENDING(이미 처리됨) · 422 칸 오류(grade · reason) */
export function decideSignup(
  id: string,
  body: SignupDecision,
  key: string,
  review?: string | null
) {
  return send<OkBody<"decideSignup">, SignupDecisionRejected>(
    "POST",
    `/admin/signups/${encodeURIComponent(id)}/decide`,
    { body, key, review }
  )
}

// ── 거래처 · 가격(M03) ───────────────────────────────────────────────

/** POST /admin/accounts/{id}/pricing — 등급 · 할인율 · 판매 가능 상품 · 상품별 공급가(보낸 칸만 + 화면이 본 판 번호 expectedPricingVersion · 1.8.0). 409 PRICING_CHANGED(다른 창에서 바뀜 — current) · 422 칸 오류 */
export function setAccountPricing(
  id: string,
  body: AccountPricingPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"setAccountPricing">, AdminPricingRejected | Problem>(
    "POST",
    `/admin/accounts/${encodeURIComponent(id)}/pricing`,
    { body, key, review }
  )
}

/** PUT /admin/accounts/{id}/biz-cert — 사업자등록증 교체(1.11.0 · 아 — 최고 관리자만 · multipart file + reason) */
export function replaceAccountBizCert(
  id: string,
  file: File,
  reason: string,
  key: string,
  review?: string | null
) {
  const form = new FormData()
  form.append("file", file)
  form.append("reason", reason)
  return send<OkBody<"adminReplaceAccountBizCert">, Problem>(
    "PUT",
    `/admin/accounts/${encodeURIComponent(id)}/biz-cert`,
    { form, key, review }
  )
}

/** GET /admin/accounts/{id}/pricing/impact — 판매 상품 방식 · 판매 제한을 바꾸면 걸리는 수(1.10.0 · 정책 ⑰ — 읽기만 · 확인 창이 연 뒤 부른다) */
export function getPricingImpact(
  id: string,
  offer: AccountOffer,
  review?: string | null
) {
  const q = new URLSearchParams({ mode: offer.mode })
  if (offer.mode === "all") for (const x of offer.except) q.append("except", x)
  else for (const x of offer.categories) q.append("categories", x)
  return send<OkBody<"adminGetPricingImpact">, Problem>(
    "GET",
    `/admin/accounts/${encodeURIComponent(id)}/pricing/impact?${q}`,
    { review }
  )
}

/** POST /admin/accounts/{id}/suspend — 거래처 정지(1.10.0 · 8-① — 최고 관리자만 · 사유 2-200자). 409 ALREADY_SUSPENDED · 422 reason */
export function suspendAccount(
  id: string,
  body: AccountSuspendInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminSuspendAccount">, AccountStatusRejected>(
    "POST",
    `/admin/accounts/${encodeURIComponent(id)}/suspend`,
    { body, key, review }
  )
}

/** POST /admin/accounts/{id}/resume — 거래처 정지 풀기(1.10.0 · 8-① — 최고 관리자만). 409 NOT_SUSPENDED */
export function resumeAccount(id: string, key: string, review?: string | null) {
  return send<OkBody<"adminResumeAccount">, AccountStatusRejected>(
    "POST",
    `/admin/accounts/${encodeURIComponent(id)}/resume`,
    { key, review }
  )
}

/** PATCH /admin/accounts/{id} — 회사 정보(상호 · 대표자 · 주소 · 회사 전화 — 보낸 칸만) + 사유(v1.1 · CC-39). 422 칸 오류 */
export function updateAccount(
  id: string,
  body: AccountCompanyPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminUpdateAccount">, Problem>(
    "PATCH",
    `/admin/accounts/${encodeURIComponent(id)}`,
    { body, key, review }
  )
}

// ── 등급(M04) ────────────────────────────────────────────────────────

/** POST /admin/grades — 등급 더하기(키 필수). 422 칸(name · permissions) */
export function createGrade(body: GradeInput, key: string) {
  return send<OkBody<"createGrade", 201>, Problem>("POST", "/admin/grades", {
    body,
    key,
  })
}

/** PATCH /admin/grades/{id} — 이름 · 이용 권한(보낸 칸만) */
export function updateGrade(id: string, body: GradePatch, key: string) {
  return send<OkBody<"updateGrade">, Problem>(
    "PATCH",
    `/admin/grades/${encodeURIComponent(id)}`,
    { body, key }
  )
}

/** DELETE /admin/grades/{id} — 거래처가 있으면 409 GRADE_IN_USE */
export function deleteGrade(id: string, key: string) {
  return send<null, InUseRejected>(
    "DELETE",
    `/admin/grades/${encodeURIComponent(id)}`,
    { key }
  )
}

// ── 상품 · 분류(M05) ─────────────────────────────────────────────────

/** POST /admin/products — 상품 만들기(키 필수). 409 SKU_TAKEN · 422 칸 */
export function createProduct(
  body: ProductInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminCreateProduct", 201>, Problem>(
    "POST",
    "/admin/products",
    {
      body,
      key,
      review,
    }
  )
}

/** PATCH /admin/products/{id} — 보낸 칸만(기본가 · 재고 · 판매 중지 · MOQ · 단위 …). 422 칸 */
export function updateProduct(
  id: string,
  body: ProductPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateProduct">, Problem>(
    "PATCH",
    `/admin/products/${encodeURIComponent(id)}`,
    { body, key, review }
  )
}

/**
 * POST /admin/products/{id}/images — 사진 한 장 올리기(1.4.0 · multipart small · large JPEG — 브라우저가 줄인 두 크기).
 * Idempotency-Key를 받지 않는다(계약 — 두 번 올리면 한 장 더 붙는다 · 화면이 올리는 동안 단추를 막는다). 경로에 키 · 확장자를 넣지 않는다(Proxy matcher가 .jpg로 끝나는 경로를 건너뛴다)
 * replace(바꿀 사진 키)가 있으면 그 자리에 새 사진 · 옛 사진은 빠진다(한 번의 올리기 — 5장이어도 됨 · W2 판정 G8)
 * 대표(1.5.0): 첫 사진이면 대표 · 바꾼 사진이 대표였으면 새 사진이 대표 · 그 밖에는 그대로 — 응답 cover
 * 409 IMAGE_INVALID · IMAGE_LIMIT · IMAGES_CHANGED(replace가 붙어 있지 않음) · 503 STORAGE_UNAVAILABLE
 */
export function uploadProductImage(
  id: string,
  small: Blob,
  large: Blob,
  review?: string | null,
  replace?: string
) {
  const form = new FormData()
  form.append("small", small, "small.jpg")
  form.append("large", large, "large.jpg")
  if (replace) form.append("replace", replace)
  return send<OkBody<"adminUploadProductImage", 201>, ProductImageRejected>(
    "POST",
    `/admin/products/${encodeURIComponent(id)}/images`,
    { form, review }
  )
}

/** PATCH /admin/products/{id}/images — 순서 · 대표 · 빼기(최종 키 목록 전체 + 최종 대표 cover · base · baseCover = 불러온 목록 · 대표 — 1.5.0 대표는 순서와 따로). 409 IMAGES_CHANGED(목록이나 대표가 바뀜) · 422 모르는 키 · 겹침 · cover 규칙 */
export function arrangeProductImages(
  id: string,
  body: ProductImageArrangement,
  review?: string | null
) {
  return send<OkBody<"adminArrangeProductImages">, ProductImageRejected>(
    "PATCH",
    `/admin/products/${encodeURIComponent(id)}/images`,
    { body, review }
  )
}

/** POST /admin/categories — 분류 더하기(키 필수) */
export function createCategory(body: CategoryInput, key: string) {
  return send<OkBody<"adminCreateCategory", 201>, Problem>(
    "POST",
    "/admin/categories",
    {
      body,
      key,
    }
  )
}

/** PATCH /admin/categories/{id} — 이름 · 아이콘 · 자리 */
export function updateCategory(id: string, body: CategoryPatch, key: string) {
  return send<OkBody<"adminUpdateCategory">, Problem>(
    "PATCH",
    `/admin/categories/${encodeURIComponent(id)}`,
    { body, key }
  )
}

/** DELETE /admin/categories/{id} — 상품이 있으면 409 CATEGORY_IN_USE */
export function deleteCategory(id: string, key: string) {
  return send<null, InUseRejected>(
    "DELETE",
    `/admin/categories/${encodeURIComponent(id)}`,
    { key }
  )
}

/** 새 시도의 키 */
export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// ── 견적(M06) · 주문(M07) · 결제 · 입금(M08) ────────────────────────

const orderPath = (id: string) => `/admin/orders/${encodeURIComponent(id)}`

/** POST /admin/quotes/{id}/offer — 견적서 보내기 · 다시 보내기. 409 이미 전환됨 · 422 칸 */
export function offerQuote(
  id: string,
  body: QuoteOffer,
  key: string,
  review?: string | null
) {
  return send<OkBody<"offerQuote">, AdminQuoteRejected | Problem>(
    "POST",
    `/admin/quotes/${encodeURIComponent(id)}/offer`,
    { body, key, review }
  )
}

/** POST /admin/quotes/{id}/reject — 견적 거절(1.10.0 · 9-① — 사유 2-200자). 409 QUOTE_CLOSED · QUOTE_ALREADY_CONVERTED · 422 reason */
export function rejectQuote(
  id: string,
  body: ReasonInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminRejectQuote">, AdminQuoteRejected | Problem>(
    "POST",
    `/admin/quotes/${encodeURIComponent(id)}/reject`,
    { body, key, review }
  )
}

/** POST /admin/orders/{id}/status — 상태 넘기기 · 되돌리기. 409 지금 상태 · 다른 창에서 바뀜 · 403 · 422 송장 */
export function updateOrderStatus(
  id: string,
  body: AdminOrderAdvance,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateOrderStatus">, AdminOrderRejected | Problem>(
    "POST",
    `${orderPath(id)}/status`,
    { body, key, review }
  )
}

/** PATCH /admin/orders/{id}/shipment — 송장 고치기(출고 완료에서만) */
export function updateShipment(
  id: string,
  body: ShipmentInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateShipment">, AdminOrderRejected | Problem>(
    "PATCH",
    `${orderPath(id)}/shipment`,
    { body, key, review }
  )
}

/** PATCH /admin/orders/{id} — 담당자 메모 */
export function updateOrder(
  id: string,
  body: AdminOrderPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateOrder">, Problem>("PATCH", orderPath(id), {
    body,
    key,
    review,
  })
}

/** POST /admin/orders/{id}/cancel — 담당자 주문 취소(1.8.0 Q09 · 최고 관리자만 — 운영자 403). 422 reason · refundAccount(무통장 결제 완료) · 409 TRANSITION_NOT_ALLOWED · STATUS_CHANGED · PG_CANCEL_FAILED · 502 PG_UNAVAILABLE */
export function cancelOrderByStaff(
  id: string,
  body: AdminOrderCancel,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminCancelOrder">, AdminOrderRejected | Problem>(
    "POST",
    `${orderPath(id)}/cancel`,
    { body, key, review }
  )
}

/** POST /admin/orders/{id}/claim/reject — 취소 · 반품 요청 거절(1.10.0 · 6-① — 사유 2-200자 · 요청 전 상태로). 409 TRANSITION_NOT_ALLOWED(열린 요청 없음) · 422 reason */
export function rejectClaim(
  id: string,
  body: ReasonInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminRejectClaim">, AdminOrderRejected | Problem>(
    "POST",
    `${orderPath(id)}/claim/reject`,
    { body, key, review }
  )
}

/** POST /admin/orders/{id}/confirm-card — 카드 결제 확인(1.8.0 B06 — 서버가 결제 대행사에 조회). 409 PG_NOT_APPROVED(pgStatus) · PG_AMOUNT_MISMATCH · TRANSITION_NOT_ALLOWED · STATUS_CHANGED · 502 PG_UNAVAILABLE */
export function confirmCardPayment(
  id: string,
  body: AdminOrderSeen,
  key: string,
  review?: string | null
) {
  return send<OkBody<"adminConfirmCardPayment">, AdminOrderRejected | Problem>(
    "POST",
    `${orderPath(id)}/confirm-card`,
    { body, key, review }
  )
}

/** POST /admin/orders/{id}/confirm-transfer — 무통장 입금 확인. 409 입금 대기가 아님 */
export function confirmTransfer(
  id: string,
  key: string,
  review?: string | null
) {
  return send<OkBody<"confirmTransfer">, AdminOrderRejected | Problem>(
    "POST",
    `${orderPath(id)}/confirm-transfer`,
    { key, review }
  )
}

// ── 고객 지원 · 콘텐츠(M09 · M10) ────────────────────────────────────

/** POST /admin/inquiries/{id}/answer — 답변 쓰기 · 고치기. 422 칸 */
export function answerInquiry(
  id: string,
  body: InquiryAnswer,
  key: string,
  review?: string | null
) {
  return send<OkBody<"answerInquiry">, Problem>(
    "POST",
    `/admin/inquiries/${encodeURIComponent(id)}/answer`,
    { body, key, review }
  )
}

/** POST /admin/notices — 공지 쓰기(키 필수) */
export function createNotice(
  body: NoticeInput,
  key: string,
  review?: string | null
) {
  return send<OkBody<"createNotice", 201>, Problem>("POST", "/admin/notices", {
    body,
    key,
    review,
  })
}

/** PATCH /admin/notices/{id} — 보낸 칸만 */
export function updateNotice(
  id: string,
  body: NoticePatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateNotice">, Problem>(
    "PATCH",
    `/admin/notices/${encodeURIComponent(id)}`,
    { body, key, review }
  )
}

/** DELETE /admin/notices/{id} */
export function deleteNotice(id: string, key: string) {
  return send<null, Problem>(
    "DELETE",
    `/admin/notices/${encodeURIComponent(id)}`,
    { key }
  )
}

/** POST /admin/faqs — FAQ 더하기(키 필수) */
export function createFaq(body: FaqInput, key: string) {
  return send<OkBody<"createFaq", 201>, Problem>("POST", "/admin/faqs", {
    body,
    key,
  })
}

/** PATCH /admin/faqs/{id} — 보낸 칸만 · 자리 */
export function updateFaq(id: string, body: FaqPatch, key: string) {
  return send<OkBody<"updateFaq">, Problem>(
    "PATCH",
    `/admin/faqs/${encodeURIComponent(id)}`,
    { body, key }
  )
}

/** DELETE /admin/faqs/{id} */
export function deleteFaq(id: string, key: string) {
  return send<null, Problem>(
    "DELETE",
    `/admin/faqs/${encodeURIComponent(id)}`,
    {
      key,
    }
  )
}

/** POST /admin/banners — 배너 더하기(키 필수) */
export function createBanner(body: BannerInput, key: string) {
  return send<OkBody<"createBanner", 201>, Problem>("POST", "/admin/banners", {
    body,
    key,
  })
}

/** PATCH /admin/banners/{id} — 보낸 칸만 · 노출 · 자리 */
export function updateBanner(id: string, body: BannerPatch, key: string) {
  return send<OkBody<"updateBanner">, Problem>(
    "PATCH",
    `/admin/banners/${encodeURIComponent(id)}`,
    { body, key }
  )
}

/** DELETE /admin/banners/{id} */
export function deleteBanner(id: string, key: string) {
  return send<null, Problem>(
    "DELETE",
    `/admin/banners/${encodeURIComponent(id)}`,
    { key }
  )
}

// ── 운영 설정(M13) ───────────────────────────────────────────────────

/** PATCH /admin/settings — 보낸 칸만. 422 칸 */
export function updateSettings(
  body: SettingsPatch,
  key: string,
  review?: string | null
) {
  return send<OkBody<"updateSettings">, Problem>("PATCH", "/admin/settings", {
    body,
    key,
    review,
  })
}

// ── 엑셀(M12 — CSV) ──────────────────────────────────────────────────

/** POST /admin/excel/products/preview — 올린 CSV 미리 보기(바꾸지 않는다). 422 file */
export function previewProductUpload(
  csv: string,
  fileName: string | null,
  review?: string | null
) {
  return send<OkBody<"adminPreviewProductUpload">, Problem>(
    "POST",
    "/admin/excel/products/preview",
    { body: { csv, fileName }, review }
  )
}

/** POST /admin/excel/products/apply — 미리 보기 반영(키 필수). 409 지났음 · 오류 줄 있음 */
export function applyProductUpload(token: string, key: string) {
  return send<OkBody<"adminApplyProductUpload">, UploadRejected | Problem>(
    "POST",
    "/admin/excel/products/apply",
    { body: { token }, key }
  )
}

/** CSV 파일 바이트 그대로(multipart 칸 file — 계약 CsvFileUpload · 1.10.0). 인코딩은 서버가 판별한다(UTF-8 먼저 · 깨지면 CP949) — 화면은 읽지 않는다 */
const csvForm = (file: Blob, name: string) => {
  const form = new FormData()
  form.append("file", file, name)
  return form
}

/** POST /admin/excel/prices/preview — 공급가 올리기 미리 보기(1.10.0 · 바꾸지 않는다). 422 file */
export function previewPriceImport(
  file: Blob,
  name: string,
  review?: string | null
) {
  return send<OkBody<"adminPreviewPriceImport">, Problem>(
    "POST",
    "/admin/excel/prices/preview",
    { form: csvForm(file, name), review }
  )
}

/** POST /admin/excel/prices/apply — 공급가 반영(키 필수). 403 IMPORT_FORBIDDEN(남이 만든 미리 보기) · 409 지났음 · 오류 줄 있음 */
export function applyPriceImport(token: string, key: string) {
  return send<OkBody<"adminApplyPriceImport">, UploadRejected | Problem>(
    "POST",
    "/admin/excel/prices/apply",
    { body: { token }, key }
  )
}

/** POST /admin/excel/orders/preview — 주문 일괄 등록 미리 보기(1.10.0 · 바꾸지 않는다). 422 file */
export function previewOrderImport(
  file: Blob,
  name: string,
  review?: string | null
) {
  return send<OkBody<"adminPreviewOrderImport">, Problem>(
    "POST",
    "/admin/excel/orders/preview",
    { form: csvForm(file, name), review }
  )
}

/** POST /admin/excel/orders/apply — 주문 일괄 등록 반영(키 필수 · 전부 또는 아무것도). 403 IMPORT_FORBIDDEN · 409 지났음 · 오류 줄 있음 */
export function applyOrderImport(token: string, key: string) {
  return send<OkBody<"adminApplyOrderImport">, UploadRejected | Problem>(
    "POST",
    "/admin/excel/orders/apply",
    { body: { token }, key }
  )
}

/**
 * 주문 내려받기(POST /admin/excel/orders — 개인정보 · 비밀번호 다시 확인) — 성공이면 브라우저가 파일로 받게 한다.
 * 파일 응답이라 JSON 해석(send)을 쓰지 않는다 — 실패(403 · 422 · 5xx)는 interpret로 problem을 꺼낸다
 */
export async function downloadOrders(
  body: OrderExportRequest,
  signal?: AbortSignal
): Promise<ApiResult<null> | { ok: false; aborted: true }> {
  try {
    const res = await fetch("/api/admin/excel/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok)
      return interpret<null>(
        res.status,
        res.headers.get("content-type"),
        await res.text()
      ) as ApiResult<null>
    const blob = await res.blob()
    const cd = res.headers.get("content-disposition") ?? ""
    const name = decodeURIComponent(
      /filename\*=UTF-8''([^;]+)/.exec(cd)?.[1] ?? "orders.csv"
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, status: 200, data: null }
  } catch {
    // 사람이 「다운로드 취소」로 끊음(W8 운영-19) — 끊김 오류와 따로
    if (signal?.aborted) return { ok: false, aborted: true }
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

/** POST /admin/audit/export — 감사 기록 내려받기(1.10.0 · R29 · 결정 ⑬ — 최고 관리자 · 비밀번호 다시 확인 · 목록 거르기 그대로).
 *  성공이면 브라우저가 파일로 받는다(주문 내려받기와 같은 꼴) · 실패는 problem+json(422 password · 1만 줄 넘음 from) */
export async function downloadAudit(
  body: AuditExportRequest
): Promise<ApiResult<null>> {
  try {
    const res = await fetch("/api/admin/audit/export", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok)
      return interpret<null>(
        res.status,
        res.headers.get("content-type"),
        await res.text()
      ) as ApiResult<null>
    const blob = await res.blob()
    const cd = res.headers.get("content-disposition") ?? ""
    const name = decodeURIComponent(
      /filename\*=UTF-8''([^;]+)/.exec(cd)?.[1] ?? "audit.csv"
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, status: 200, data: null }
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}
