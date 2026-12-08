// 브라우저 게이트(레이아웃 · 접근성 · 캡처)가 여는 화면 — 경로 × 검토 상태(?state=) 목록 한 곳(사용자 웹 scripts/lib/paths.mjs 꼴)
// 상태 이름은 lib/admin.ts REVIEW_SCREENS에서 읽는다(검토 막대와 같은 원천 — 화면이 상태를 더하면 게이트도 따라 연다).
// 패턴(^/items/[^/]+$)은 실제 주소가 아니라서 여기 SCREENS가 화면마다 열 주소 하나를 정한다.
//   current: 사이드바에서 aria-current="page"여야 하는 메뉴 이름(셸 안 화면만 · 상세는 「목록」)
//   current가 null이면 메뉴에 없는 화면(내 계정 · 숨긴 메뉴의 403) — 지금 위치가 0개여야
//   expect: 기대 응답(기본 200) · guest: 로그인하지 않은 맥락으로 연다 · shell: 셸(사이드바 · 상단바)이 있는 화면
//   as: 그 견본 계정으로 시험 로그인(기본 최고 관리자) · tag: 같은 주소를 다른 계정으로 열 때 장 이름 꼬리 · noStates: 검토 상태를 돌지 않는다
// 견본 화면(app/(admin)/(sample))이 없으면 견본 주소를 빼고 연다. 업무 화면은 SCREENS에 더한다
// 환경 변수 SCREENS=/,/items 처럼 주면 그 경로만(디버깅용)
import { existsSync } from "node:fs"
import path from "node:path"

import { REVIEW_SCREENS } from "../../lib/admin.ts"

export const root = path.resolve(import.meta.dirname, "../..")
const SAMPLE = existsSync(path.join(root, "app/(admin)/(sample)"))

const ALL = [
  { path: "/", current: "대시보드", shell: true, long: true },
  {
    path: "/items",
    current: "목록",
    shell: true,
    sample: true,
    long: true,
    table: true,
  },
  { path: "/items/A-1001", current: "목록", shell: true, sample: true },
  { path: "/items/new", current: "등록", shell: true, sample: true },
  // 셸 안 403 쪽 — 메뉴에는 없다(응답 머리글 게이트가 셸 안 문서로 연다)
  { path: "/forbidden", current: null, shell: true },
  // 업무 — 거래처 · 가격(M03): 목록 · 상세(상품별 가격 표) · 판매 분류가 좁은 거래처 · 승인 전 계정은 셸 안 404
  { path: "/accounts", current: "거래처 · 가격", shell: true, table: true },
  {
    path: "/accounts/acc-hanbit",
    current: "거래처 · 가격",
    shell: true,
    table: true,
  },
  {
    path: "/accounts/acc-dawon",
    current: "거래처 · 가격",
    shell: true,
    noStates: true,
  },
  {
    path: "/accounts/acc-saebom",
    current: "거래처 · 가격",
    shell: true,
    expect: 404,
  },
  // 업무 — 가입 신청(M02): 목록 · 승인 대기 상세 · 반려 상세 · 승인된 계정은 셸 안 404
  { path: "/signups", current: "가입 신청", shell: true, table: true },
  { path: "/signups/acc-saebom", current: "가입 신청", shell: true },
  {
    path: "/signups/acc-mirae",
    current: "가입 신청",
    shell: true,
    noStates: true,
  },
  {
    path: "/signups/acc-hanbit",
    current: "가입 신청",
    shell: true,
    expect: 404,
  },
  // 운영 — 통계(M11 · 단위 셋) · 운영 설정(M13)
  { path: "/stats", current: "통계", shell: true, table: true },
  { path: "/config", current: "운영 설정", shell: true },
  { path: "/excel", current: "엑셀 업로드 · 다운로드", shell: true },
  // 고객 지원 · 콘텐츠(M09 · M10): 문의(답변 대기 · 완료) · 공지(목록 · 쓰기 · 고치기) · FAQ · 배너 — 없는 것은 셸 안 404
  { path: "/inquiries", current: "문의", shell: true, table: true },
  { path: "/inquiries/iq-01", current: "문의", shell: true },
  { path: "/inquiries/iq-02", current: "문의", shell: true, noStates: true },
  { path: "/inquiries/nope", current: "문의", shell: true, expect: 404 },
  { path: "/notices", current: "공지사항", shell: true, table: true },
  { path: "/notices/new", current: "공지사항", shell: true },
  { path: "/notices/nt-01", current: "공지사항", shell: true },
  { path: "/notices/nope", current: "공지사항", shell: true, expect: 404 },
  { path: "/faqs", current: "FAQ", shell: true, table: true },
  { path: "/banners", current: "배너 · 기획전", shell: true, table: true },
  // 업무 — 견적(M06): 목록 · 요청됨(견적서 쓰기) · 보냄 · 전환됨(전환 현황) · 없는 견적은 셸 안 404
  { path: "/quotes", current: "견적", shell: true, table: true },
  { path: "/quotes/qt-01", current: "견적", shell: true },
  { path: "/quotes/qt-02", current: "견적", shell: true, noStates: true },
  { path: "/quotes/qt-03", current: "견적", shell: true, noStates: true },
  { path: "/quotes/nope", current: "견적", shell: true, expect: 404 },
  // 업무 — 주문 · 배송(M07): 목록 · 출고 준비(송장 등록) · 취소 요청(환불 계좌) · 환불 대기 · 출고 완료(송장) · 없는 주문은 셸 안 404
  { path: "/orders", current: "주문 · 배송", shell: true, table: true },
  { path: "/orders/or-05", current: "주문 · 배송", shell: true },
  {
    path: "/orders/or-10",
    current: "주문 · 배송",
    shell: true,
    noStates: true,
  },
  {
    path: "/orders/or-12",
    current: "주문 · 배송",
    shell: true,
    noStates: true,
  },
  {
    path: "/orders/or-06",
    current: "주문 · 배송",
    shell: true,
    noStates: true,
  },
  { path: "/orders/nope", current: "주문 · 배송", shell: true, expect: 404 },
  // 업무 — 결제 · 입금(M08)
  { path: "/payments", current: "결제 · 입금", shell: true, table: true },
  // 업무 — 등급 · 권한(M04)
  { path: "/grades", current: "등급 · 권한", shell: true, table: true },
  // 업무 — 상품 · 재고 · 분류(M05): 목록 · 상세 · 만들기 · 없는 상품은 셸 안 404 · 분류
  { path: "/products", current: "상품 · 재고", shell: true, table: true },
  { path: "/products/bx-0101", current: "상품 · 재고", shell: true },
  {
    path: "/products/tp-0299",
    current: "상품 · 재고",
    shell: true,
    noStates: true,
  },
  // 사진(1.4.0): 0장(빈) · 5장(올리기 막힘) — 올리는 중 · 실패 · 409 · 빼기 확인 창은 scripts/lib/photo-states.mjs가 눌러서 연다
  {
    path: "/products/bx-0105",
    current: "상품 · 재고",
    shell: true,
    noStates: true,
  },
  {
    path: "/products/tp-0301",
    current: "상품 · 재고",
    shell: true,
    noStates: true,
  },
  { path: "/products/new", current: "상품 · 재고", shell: true },
  {
    path: "/products/nope",
    current: "상품 · 재고",
    shell: true,
    expect: 404,
  },
  { path: "/categories", current: "분류", shell: true, table: true },
  // 플랫폼 쪽(업무와 무관) — 관리자 계정 · 감사 기록 · 내 계정
  { path: "/admins", current: "관리자 계정", shell: true },
  { path: "/admins/U-1002", current: "관리자 계정", shell: true },
  { path: "/admins/new", current: "관리자 계정", shell: true },
  // 감사 기록 — 내릴 만큼 긴 표(견본 /items가 없어 상단바 고정 · 초점 검사가 이 화면을 쓴다)
  {
    path: "/audit",
    current: "감사 기록",
    shell: true,
    long: true,
    table: true,
  },
  { path: "/me", current: null, shell: true },
  // 운영자 — 숨긴 메뉴의 주소로 바로 오면 셸 안 403(메뉴에 「관리」 묶음이 없다)
  {
    path: "/audit",
    current: null,
    shell: true,
    as: "operator@example.com",
    tag: "operator",
    noStates: true,
  },
  {
    path: "/admins/U-9999",
    current: "관리자 계정",
    shell: true,
    expect: 404,
  },
  // 셸 안 404(상세의 없는 id — notFound()) · 셸 밖 404(없는 주소 — 루트 not-found)
  {
    path: "/items/A-9999",
    current: "목록",
    shell: true,
    sample: true,
    expect: 404,
  },
  { path: "/no-such-page", expect: 404 },
  { path: "/login", guest: true },
  // 초대 수락(1.3.0 — 셸 밖 · 로그인 전). 상태 없으면 주소에 토큰이 없어 「쓸 수 없는 초대 링크」
  { path: "/invite", guest: true },
]

/** 화면의 검토 상태 id — REVIEW_SCREENS에서 처음 맞는 화면(검토 막대와 같은 규칙). 「""」(기본)이 맨 앞 */
export function statesOf(p) {
  const s = REVIEW_SCREENS.find((x) => new RegExp(x.pattern).test(p))
  return ["", ...(s ? s.states.map((x) => x.id) : [])]
}

/** 열 화면 — { path, current?, shell?, guest?, expect, long?, table? } */
export function screens() {
  const only = process.env.SCREENS?.split(",").filter(Boolean)
  return ALL.filter((s) => SAMPLE || !s.sample)
    .filter((s) => !only || only.includes(s.path))
    .map((s) => ({ expect: 200, ...s }))
}

/** 화면 × 상태 — { url, path, state, name, …화면 }. 404 화면 · noStates는 상태 없이 하나. name은 장 이름(slug + tag) */
export function targets() {
  return screens().flatMap((s) =>
    (s.expect === 200 && !s.noStates ? statesOf(s.path) : [""]).map((state) => {
      const url = s.path + (state ? `?state=${state}` : "")
      return { ...s, state, url, name: slug(url) + (s.tag ? `_${s.tag}` : "") }
    })
  )
}

/** 파일 이름에 쓸 주소 꼴 — 「/items/A-1001?state=long」 → 「items_A-1001_long」 · 「/?state=empty」 → 「home_empty」 */
export const slug = (url) => {
  const [p, q] = url.split("?")
  const name = p.replace(/[^\w가-힣-]+/g, "_").replace(/^_|_$/g, "") || "home"
  const state = new URLSearchParams(q ?? "").get("state")
  return state ? `${name}_${state}` : name
}

/** 셸 밖 화면 — 레이아웃 게이트의 서랍 시험이 셸 밖으로 나가는 메뉴 링크를 건너뛴다 */
export const OUTSIDE_SHELL = ALL.filter((s) => !s.shell).map((s) => s.path)
