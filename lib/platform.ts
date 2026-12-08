// 플랫폼 값 한 곳 — 「플랫폼」은 어느 어드민에나 있는 것(세션 · 내 계정 · 관리자 계정 · 역할 · 감사 기록)이다. 업무 화면과 달리 도메인을 모른다.
// 역할 · 계정 상태 · 감사 행동의 화면 이름과 역할별 권한. 목(lib/mock) · 화면 · 셸(메뉴 숨김)이 같이 쓴다 — 서버 전용 코드를 두지 않는다
// 목록은 계약 타입에 묶었다(Record) — 계약 enum이 바뀌면 여기서 타입 오류가 난다
import type {
  AdminRole,
  AdminSort,
  AdminStatus,
  AuditAction,
} from "@/lib/api/types"
import { platform } from "@/lib/copy/platform"

// ── 역할 · 권한 ──────────────────────────────────────────────────────

/** 역할은 고정 둘 — 역할 편집(자원 × 행동 행렬)은 두지 않는다(backlog) */
export const ROLE_LABEL: Record<AdminRole, string> = {
  super_admin: platform.role.superAdmin,
  operator: platform.role.operator,
}
export const ROLES = Object.keys(ROLE_LABEL) as AdminRole[]
export const ROLE_OPTIONS = ROLES.map((id) => ({ id, label: ROLE_LABEL[id] }))
export const isRole = (v: unknown): v is AdminRole =>
  typeof v === "string" && Object.hasOwn(ROLE_LABEL, v)

/** 권한 — 메뉴 숨김(lib/admin.ts NavItem.need) · 쪽의 403 · 목 API의 403이 같은 표를 본다 */
export type Permission =
  | "admins"
  | "audit"
  | "revert_payment"
  | "pii_export"
  | "cancel_order"
  // 1.10.0 — 거래처 정지 · 해제(결정 ①) · 승인된 거래처의 사업자등록증 다시 보기(8-③) — 백엔드 src/admin/dealers.ts와 같은 이름
  | "suspend_account"
  | "biz_cert"
const GRANTS: Record<AdminRole, readonly Permission[]> = {
  super_admin: [
    "admins",
    "audit",
    "revert_payment",
    "pii_export",
    "cancel_order",
    "suspend_account",
    "biz_cert",
  ],
  operator: [],
}
export const can = (role: AdminRole, need: Permission) =>
  GRANTS[role].includes(need)
/** 권한마다 「무엇이 없어 못 하는지」 — 403 문구(이유 + 다음에 할 일) */
export const PERMISSION_NOTE: Record<Permission, string> = {
  admins: platform.permissionNote.admins,
  audit: platform.permissionNote.audit,
  pii_export: platform.permissionNote.piiExport,
  cancel_order: platform.permissionNote.cancelOrder,
  suspend_account: platform.permissionNote.suspendAccount,
  biz_cert: platform.permissionNote.bizCert,
  revert_payment: platform.permissionNote.revertPayment,
}

// ── 관리자 계정 ──────────────────────────────────────────────────────

export const ADMIN_STATUS_LABEL: Record<AdminStatus, string> = {
  active: platform.adminStatus.active,
  invited: platform.adminStatus.invited,
  disabled: platform.adminStatus.disabled,
}
export const ADMIN_STATUSES = Object.keys(ADMIN_STATUS_LABEL) as AdminStatus[]
export const ADMIN_STATUS_OPTIONS = ADMIN_STATUSES.map((id) => ({
  id,
  label: ADMIN_STATUS_LABEL[id],
}))
export const isAdminStatus = (v: unknown): v is AdminStatus =>
  typeof v === "string" && Object.hasOwn(ADMIN_STATUS_LABEL, v)

export const ADMIN_SORT_LABEL: Record<AdminSort, string> = {
  name: platform.adminSort.nameAsc,
  "-name": platform.adminSort.nameDesc,
  "-lastLoginAt": platform.adminSort.lastLoginDesc,
  lastLoginAt: platform.adminSort.lastLoginAsc,
}
export const ADMIN_SORT_DEFAULT: AdminSort = "name"
export const ADMIN_SORT_OPTIONS = (
  Object.keys(ADMIN_SORT_LABEL) as AdminSort[]
).map((id) => ({ id, label: ADMIN_SORT_LABEL[id] }))
export const isAdminSort = (v: unknown): v is AdminSort =>
  typeof v === "string" && Object.hasOwn(ADMIN_SORT_LABEL, v)

/** 이름 · 비밀번호 규칙 — 목의 검사와 화면 도움말이 같은 글을 쓴다 */
export const NAME_MAX = 40
export const PASSWORD_MIN = 8
/** 비밀번호를 처음 정할 때(초대 수락 — 지금 비밀번호가 없다) */
export const PASSWORD_RULE_FIRST = platform.password.ruleFirst(PASSWORD_MIN)
export const PASSWORD_RULE = platform.password.rule(PASSWORD_RULE_FIRST)
/** 비밀번호 규칙에 어긋나면 칸 오류 문구, 맞으면 null — 목(비밀번호 바꾸기 · 초대 수락)과 화면이 함께 쓴다 */
export function passwordProblem(pw: string): string | null {
  if (pw.length < PASSWORD_MIN || !/[A-Za-z가-힣]/.test(pw) || !/\d/.test(pw))
    return platform.password.problem(PASSWORD_MIN)
  return null
}

/** 초대 링크가 쓸 수 있는 시간(보낸 때부터 · 한 번만 — 계약 adminInviteStaff · 1.3.0) */
export const INVITE_HOURS = 72

// ── 감사 기록 ────────────────────────────────────────────────────────

/** 행동 이름 — 플랫폼 행동 + 업무 행동(화면 단위(W1)마다 계약 AuditAction과 함께 더한다 — 가입 신청 M02) */
export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
  "session.login": platform.auditAction.sessionLogin,
  "session.login_failed": platform.auditAction.sessionLoginFailed,
  "session.logout": platform.auditAction.sessionLogout,
  "me.update": platform.auditAction.meUpdate,
  "me.password": platform.auditAction.mePassword,
  "admin.invite": platform.auditAction.adminInvite,
  "admin.accept": platform.auditAction.adminAccept,
  "admin.role": platform.auditAction.adminRole,
  "admin.disable": platform.auditAction.adminDisable,
  "admin.enable": platform.auditAction.adminEnable,
  "signup.view": platform.auditAction.signupView,
  "signup.file": platform.auditAction.signupFile,
  "signup.approve": platform.auditAction.signupApprove,
  "signup.reject": platform.auditAction.signupReject,
  "account.view": platform.auditAction.accountView,
  "account.update": platform.auditAction.accountUpdate,
  "account.pricing": platform.auditAction.accountPricing,
  "grade.create": platform.auditAction.gradeCreate,
  "grade.update": platform.auditAction.gradeUpdate,
  "grade.delete": platform.auditAction.gradeDelete,
  "product.create": platform.auditAction.productCreate,
  "product.update": platform.auditAction.productUpdate,
  "product.price": platform.auditAction.productPrice,
  "category.create": platform.auditAction.categoryCreate,
  "category.update": platform.auditAction.categoryUpdate,
  "category.delete": platform.auditAction.categoryDelete,
  "quote.offer": platform.auditAction.quoteOffer,
  "order.view": platform.auditAction.orderView,
  "order.status": platform.auditAction.orderStatus,
  "order.shipment": platform.auditAction.orderShipment,
  "order.memo": platform.auditAction.orderMemo,
  "payment.confirm": platform.auditAction.paymentConfirm,
  "inquiry.answer": platform.auditAction.inquiryAnswer,
  "notice.create": platform.auditAction.noticeCreate,
  "notice.update": platform.auditAction.noticeUpdate,
  "notice.delete": platform.auditAction.noticeDelete,
  "faq.create": platform.auditAction.faqCreate,
  "faq.update": platform.auditAction.faqUpdate,
  "faq.delete": platform.auditAction.faqDelete,
  "banner.create": platform.auditAction.bannerCreate,
  "banner.update": platform.auditAction.bannerUpdate,
  "banner.delete": platform.auditAction.bannerDelete,
  "settings.update": platform.auditAction.settingsUpdate,
  "excel.upload": platform.auditAction.excelUpload,
  "excel.products": platform.auditAction.excelProducts,
  "excel.orders": platform.auditAction.excelOrders,
  // 1.10.0
  "account.suspend": platform.auditAction.accountSuspend,
  "account.resume": platform.auditAction.accountResume,
  "account.biz_cert": platform.auditAction.accountBizCert,
  "account.biz_cert_replace": platform.auditAction.accountBizCertReplace,
  "quote.reject": platform.auditAction.quoteReject,
  "order.claim_reject": platform.auditAction.orderClaimReject,
  "order.import": platform.auditAction.orderImport,
  "excel.prices": platform.auditAction.excelPrices,
  "excel.stats": platform.auditAction.excelStats,
  "excel.audit": platform.auditAction.excelAudit,
}
export const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABEL) as AuditAction[]
export const AUDIT_ACTION_OPTIONS = AUDIT_ACTIONS.map((id) => ({
  id,
  label: AUDIT_ACTION_LABEL[id],
}))
export const isAuditAction = (v: unknown): v is AuditAction =>
  typeof v === "string" && Object.hasOwn(AUDIT_ACTION_LABEL, v)

export const PAGE_SIZE = 20
export const PAGE_MAX = 100
