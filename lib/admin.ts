// 어드민 값 한 곳 — 이름 · 사용자 자리표시 · 메뉴(업무 NAV + 플랫폼 PLATFORM_NAV) · 사용자 메뉴 · 사이드바 접힘 쿠키 이름 · 검토 화면 상태.
// 서버(레이아웃이 쿠키를 읽는다) · 브라우저(셸이 쿠키를 쓴다)가 같이 쓰므로 "use client" 파일에 두지 않는다
// ("use client" 파일의 내보낸 값은 서버에서 문자열이 아니라 클라이언트 참조가 된다)
import type { ReviewScreen } from "@/components/review/mode"
// 값 import는 문구 파일 하나(./copy/shell.ts — 상대 경로 + 확장자)뿐 — 점검 스크립트(scripts/lib/paths.mjs)가 이 파일을 Node로 바로 읽는다(타입 import는 지워져 돈다 · 「@/」는 못 푼다)
import type { Permission } from "@/lib/platform"

import { shell } from "./copy/shell.ts"

/** 사이드바 접힘을 기억하는 쿠키 — 값 "rail"(아이콘 줄 72) · "open"(펼침 256). (admin) 레이아웃이 서버에서 읽어 처음부터 그 폭으로 그린다 */
export const NAV_COOKIE = "adminnav"

/** 어드민 이름(사이드바 머리 · 쪽 제목 꼬리). 로그인한 사람은 세션(GET /me)에서 — (admin) 레이아웃이 셸에 넘긴다 */
/** 데모 빌드(NEXT_PUBLIC_DEMO=1 — lib/demo.ts와 같은 값 · 이 파일은 ./copy/shell.ts 말고 import하지 않아 env를 바로 읽는다) */
const DEMO_BUILD = process.env.NEXT_PUBLIC_DEMO === "1"
/** 회사 이름 — 데모 빌드면 가상 회사 「대런패키징」(데모 전환 2026-11-17 · lib/copy/shell.ts demoCompany) */
export const COMPANY = DEMO_BUILD ? shell.demoCompany : shell.company
export const ADMIN = { name: shell.adminName(COMPANY) }

/** 아이콘 이름 — 셸(components/shell/side-panel.tsx)이 lucide 아이콘으로 바꾼다(이 파일은 서버에서도 읽혀 부품을 넣지 않는다) */
export type NavIcon =
  | "dashboard"
  | "quotes"
  | "orders"
  | "payments"
  | "signups"
  | "accounts"
  | "grades"
  | "products"
  | "categories"
  | "notices"
  | "faqs"
  | "inquiries"
  | "banners"
  | "stats"
  | "excel"
  | "settings"
  | "admins"
  | "audit"

export type NavItem = {
  href: string
  label: string
  icon?: NavIcon
  /** 주소가 정확히 같을 때만 지금 위치(하위 주소로 번지지 않게 — 예: 만들기 /items/new는 상세 /items/A-1의 지금 위치가 아니다) */
  exact?: boolean
  children?: NavItem[]
  /** 이 권한이 있는 역할에만 보인다(lib/platform.ts can) — 숨긴 메뉴의 주소로 바로 들어오면 쪽 · API가 403 */
  need?: Permission
}
export type NavGroup = { title?: string; items: NavItem[] }

// 업무 메뉴 — 화면 M02~M13(docs/화면-정리.md)의 주소는 이 레포가 정했다(화면 정리에 주소가 없다).
// 묶음 순서는 담당자의 주 과업이 앞: 「거래」(견적서 작성 · 입금 확인 · 송장 등록 — R05) → 「거래처」(가입 승인 — R15) → 상품 → 고객 지원 → 운영.
// M01(관리자 로그인 · 계정)은 플랫폼 메뉴 · M14(개인정보 조회 · 처리 기록)는 감사 기록(/audit)이 맡는다.
// 운영 설정은 /config — 잔재 검사(pnpm check:residue)가 메뉴의 /settings를 셸 동작 예시 쪽(없는 쪽)으로 보고 막는다
export const NAV: NavGroup[] = [
  {
    items: [{ href: "/", label: shell.nav.item.dashboard, icon: "dashboard" }],
  },
  {
    title: shell.nav.group.trade,
    items: [
      { href: "/quotes", label: shell.nav.item.quotes, icon: "quotes" },
      { href: "/orders", label: shell.nav.item.orders, icon: "orders" },
      { href: "/payments", label: shell.nav.item.payments, icon: "payments" },
    ],
  },
  {
    title: shell.nav.group.accounts,
    items: [
      { href: "/signups", label: shell.nav.item.signups, icon: "signups" },
      { href: "/accounts", label: shell.nav.item.accounts, icon: "accounts" },
      { href: "/grades", label: shell.nav.item.grades, icon: "grades" },
    ],
  },
  {
    title: shell.nav.group.products,
    items: [
      { href: "/products", label: shell.nav.item.products, icon: "products" },
      {
        href: "/categories",
        label: shell.nav.item.categories,
        icon: "categories",
      },
    ],
  },
  {
    title: shell.nav.group.support,
    items: [
      {
        href: "/inquiries",
        label: shell.nav.item.inquiries,
        icon: "inquiries",
      },
      { href: "/notices", label: shell.nav.item.notices, icon: "notices" },
      { href: "/faqs", label: shell.nav.item.faqs, icon: "faqs" },
      { href: "/banners", label: shell.nav.item.banners, icon: "banners" },
    ],
  },
  {
    title: shell.nav.group.ops,
    items: [
      { href: "/stats", label: shell.nav.item.stats, icon: "stats" },
      { href: "/excel", label: shell.nav.item.excel, icon: "excel" },
      { href: "/config", label: shell.nav.item.config, icon: "settings" },
    ],
  },
  // 「지원 · 도움말」은 넣지 않는다(시안 S6 피드백 — 가리키는 쪽이 없었다). 운영 매뉴얼 링크가 필요하면 사용자 메뉴에 한 줄
]

/** 플랫폼 메뉴 — 관리자 계정 · 감사 기록(업무와 무관 · 업무 메뉴 NAV 아래). 최고 관리자에게만 보인다(lib/nav.ts menuFor) */
export const PLATFORM_NAV: NavGroup = {
  title: shell.nav.group.platform,
  items: [
    {
      href: "/admins",
      label: shell.nav.item.admins,
      icon: "admins",
      need: "admins",
    },
    {
      href: "/audit",
      label: shell.nav.item.audit,
      icon: "audit",
      need: "audit",
    },
  ],
}

/** 사이드바 아래 사용자 메뉴 — 링크 항목은 href, 「로그아웃」은 href 없이 셸이 DELETE /api/admin/session → /login(components/shell/user-menu.tsx) */
export const USER_MENU: {
  id: string
  label: string
  href?: string
  danger?: boolean
}[] = [
  { id: "me", label: shell.userMenu.me, href: "/me" },
  { id: "logout", label: shell.userMenu.logout, danger: true },
]

/** 화면별 검토 상태(?state=) — 쪽이 reviewState(STATES, searchParams.state)로 받고, 검토 막대가 링크로 보인다.
 *  목이 흉내 내는 상태(error · forbidden · empty · none · few · long · rejected)는 쪽이 서버 조회 · 브라우저 명령에 그대로 넘긴다
 *  업무 화면의 상태는 화면 단위(W1)마다 여기에 더한다 */
export const LOGIN_STATES = [
  { id: "invalid", label: shell.review.state.error },
  { id: "loading", label: shell.review.state.loading },
] as const

/** 초대 수락(/invite — 셸 밖 · 1.3.0). 상태 없으면 주소의 조각(#token=)을 읽는다 — 없으면 「쓸 수 없는 초대 링크」 */
export const INVITE_STATES = [
  { id: "ready", label: shell.review.state.invite.ready },
  { id: "field", label: shell.review.state.invalid },
  { id: "loading", label: shell.review.state.loading },
  { id: "done", label: shell.review.state.invite.done },
  { id: "used", label: shell.review.state.invite.used },
  { id: "expired", label: shell.review.state.invite.expired },
  { id: "error", label: shell.review.state.invite.error },
] as const

export const ADMIN_LIST_STATES = [
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const ADMIN_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const ADMIN_INVITE_STATES = [
  { id: "invalid", label: shell.review.state.invalid },
  { id: "error", label: shell.review.state.saveError },
] as const
export const AUDIT_STATES = [
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const SIGNUP_LIST_STATES = [
  { id: "empty", label: shell.review.state.signups.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.signups.many },
  { id: "resubmitted", label: shell.review.state.resubmitted },
] as const
export const SIGNUP_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "resubmitted", label: shell.review.state.resubmitted },
  { id: "rejected", label: shell.review.state.signups.rejected },
  { id: "canceled", label: shell.review.state.signups.canceled },
] as const
export const ACCOUNT_LIST_STATES = [
  { id: "empty", label: shell.review.state.accounts.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.accounts.many },
] as const
export const ACCOUNT_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const GRADE_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const PRODUCT_LIST_STATES = [
  { id: "empty", label: shell.review.state.products.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.products.many },
] as const
export const PRODUCT_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  // 사진(1.4.0): 올리기가 503 저장소 실패 · 순서 · 빼기가 409 다른 관리자가 바꿈(목이 흉내 — lib/mock/images.ts)
  { id: "photo_fail", label: shell.review.state.products.photoFail },
  { id: "conflict", label: shell.review.state.products.conflict },
] as const
export const PRODUCT_CREATE_STATES = [
  { id: "invalid", label: shell.review.state.invalid },
  { id: "error", label: shell.review.state.saveError },
] as const
export const CATEGORY_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
] as const
export const QUOTE_LIST_STATES = [
  { id: "empty", label: shell.review.state.quotes.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.quotes.many },
] as const
export const QUOTE_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "conflict", label: shell.review.state.quotes.conflict },
] as const
export const ORDER_LIST_STATES = [
  { id: "empty", label: shell.review.state.orders.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.orders.many },
] as const
export const ORDER_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "conflict", label: shell.review.state.orders.conflict },
  // 결제 대행사 흉내(1.3.0) — 카드 결제의 취소 완료 · 환불 완료를 누르면 거절(409 PG_CANCEL_FAILED) · 응답 없음(502 PG_UNAVAILABLE)
  { id: "pg_fail", label: shell.review.state.orders.pgFail },
  { id: "pg_down", label: shell.review.state.orders.pgDown },
  // 카드 결제 확인의 결제 대행사 조회(1.8.0 B06 — 카드 · 입금 대기 주문 or-03에서): 승인됨 · 승인 없음(승인 실패) · 금액 다름
  { id: "pg_paid", label: shell.review.state.orders.pgPaid },
  { id: "pg_none", label: shell.review.state.orders.pgNone },
  { id: "pg_mismatch", label: shell.review.state.orders.pgMismatch },
] as const
export const PAYMENT_STATES = [
  { id: "empty", label: shell.review.state.payments.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.payments.many },
  { id: "conflict", label: shell.review.state.payments.conflict },
] as const
export const DASHBOARD_STATES = [
  { id: "empty", label: shell.review.state.dashboard.empty },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
] as const
export const INQUIRY_LIST_STATES = [
  { id: "empty", label: shell.review.state.inquiries.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
  { id: "many", label: shell.review.state.inquiries.many },
] as const
export const INQUIRY_DETAIL_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const NOTICE_LIST_STATES = [
  { id: "empty", label: shell.review.state.notices.empty },
  { id: "none", label: shell.review.state.none },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const NOTICE_FORM_STATES = [
  { id: "invalid", label: shell.review.state.invalid },
  { id: "error", label: shell.review.state.saveError },
] as const
export const FAQ_STATES = [
  { id: "empty", label: shell.review.state.faqs.empty },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const BANNER_STATES = [
  { id: "empty", label: shell.review.state.banners.empty },
  { id: "over", label: shell.review.state.banners.over },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
  { id: "long", label: shell.review.state.long },
] as const
export const STATS_STATES = [
  { id: "empty", label: shell.review.state.stats.empty },
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
] as const
export const CONFIG_STATES = [
  { id: "loading", label: shell.review.state.loading },
  { id: "error", label: shell.review.state.error },
] as const
export const EXCEL_STATES = [
  { id: "error", label: shell.review.state.excel.error },
] as const
export const ME_STATES = [
  { id: "invalid", label: shell.review.state.invalid },
  { id: "error", label: shell.review.state.saveError },
] as const

/** 검토 막대의 화면 목록(처음 맞는 pattern — 만들기 · 초대를 상세보다 앞에) */
export const REVIEW_SCREENS: readonly ReviewScreen[] = [
  {
    pattern: "^/admins/new$",
    title: shell.review.screen.adminInvite,
    states: ADMIN_INVITE_STATES,
  },
  {
    pattern: "^/admins/[^/]+$",
    title: shell.review.screen.adminDetail,
    states: ADMIN_DETAIL_STATES,
  },
  {
    pattern: "^/admins$",
    title: shell.nav.item.admins,
    states: ADMIN_LIST_STATES,
  },
  { pattern: "^/audit$", title: shell.nav.item.audit, states: AUDIT_STATES },
  { pattern: "^/me$", title: shell.userMenu.me, states: ME_STATES },
  { pattern: "^/grades$", title: shell.nav.item.grades, states: GRADE_STATES },
  {
    pattern: "^/products/new$",
    title: shell.review.screen.productCreate,
    states: PRODUCT_CREATE_STATES,
  },
  {
    pattern: "^/products/[^/]+$",
    title: shell.review.screen.productDetail,
    states: PRODUCT_DETAIL_STATES,
  },
  {
    pattern: "^/products$",
    title: shell.nav.item.products,
    states: PRODUCT_LIST_STATES,
  },
  {
    pattern: "^/categories$",
    title: shell.nav.item.categories,
    states: CATEGORY_STATES,
  },
  { pattern: "^/$", title: shell.nav.item.dashboard, states: DASHBOARD_STATES },
  { pattern: "^/stats$", title: shell.nav.item.stats, states: STATS_STATES },
  {
    pattern: "^/excel$",
    title: shell.review.screen.excel,
    states: EXCEL_STATES,
  },
  { pattern: "^/config$", title: shell.nav.item.config, states: CONFIG_STATES },
  {
    pattern: "^/inquiries/[^/]+$",
    title: shell.review.screen.inquiryDetail,
    states: INQUIRY_DETAIL_STATES,
  },
  {
    pattern: "^/inquiries$",
    title: shell.nav.item.inquiries,
    states: INQUIRY_LIST_STATES,
  },
  {
    pattern: "^/notices/[^/]+$",
    title: shell.review.screen.noticeForm,
    states: NOTICE_FORM_STATES,
  },
  {
    pattern: "^/notices$",
    title: shell.nav.item.notices,
    states: NOTICE_LIST_STATES,
  },
  { pattern: "^/faqs$", title: shell.nav.item.faqs, states: FAQ_STATES },
  {
    pattern: "^/banners$",
    title: shell.nav.item.banners,
    states: BANNER_STATES,
  },
  {
    pattern: "^/quotes/[^/]+$",
    title: shell.review.screen.quoteDetail,
    states: QUOTE_DETAIL_STATES,
  },
  {
    pattern: "^/quotes$",
    title: shell.nav.item.quotes,
    states: QUOTE_LIST_STATES,
  },
  {
    pattern: "^/orders/[^/]+$",
    title: shell.review.screen.orderDetail,
    states: ORDER_DETAIL_STATES,
  },
  {
    pattern: "^/orders$",
    title: shell.nav.item.orders,
    states: ORDER_LIST_STATES,
  },
  {
    pattern: "^/payments$",
    title: shell.nav.item.payments,
    states: PAYMENT_STATES,
  },
  {
    pattern: "^/accounts/[^/]+$",
    title: shell.review.screen.accountDetail,
    states: ACCOUNT_DETAIL_STATES,
  },
  {
    pattern: "^/accounts$",
    title: shell.nav.item.accounts,
    states: ACCOUNT_LIST_STATES,
  },
  {
    pattern: "^/signups/[^/]+$",
    title: shell.review.screen.signupDetail,
    states: SIGNUP_DETAIL_STATES,
  },
  {
    pattern: "^/signups$",
    title: shell.nav.item.signups,
    states: SIGNUP_LIST_STATES,
  },
  {
    pattern: "^/login$",
    title: shell.review.screen.login,
    states: LOGIN_STATES,
  },
  {
    pattern: "^/invite$",
    title: shell.review.screen.invite,
    states: INVITE_STATES,
  },
]
