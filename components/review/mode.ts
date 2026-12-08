// 검토 모드 — 상태 스위치(?state=) · 검토 막대 · 목 리셋은 개발 서버와 검토 빌드에서만 켜진다(사용자 웹 components/review/mode.ts 꼴)
//   개발 서버: next dev(NODE_ENV=development) · 검토 빌드: pnpm build:review(NEXT_PUBLIC_REVIEW=1 next build)
//   일반 빌드: pnpm build(NEXT_PUBLIC_REVIEW=0 next build) — 꺼진다
// 일반 빌드도 값을 0으로 **명시**한다(next.config.ts env): 서버 번들은 빌드 때 정의되지 않은 NEXT_PUBLIC_ 값을 박지 않고 실행 때 읽는다
// (사용자 웹 실측 — Next 16.3.4 · Turbopack). 정의해서 빌드하면 값이 박혀 실행 때 env로 바꿀 수 없다
export const REVIEW_MODE =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_REVIEW === "1"

export type ReviewStateDef = { readonly id: string; readonly label: string }

/** 주소의 ?state= 값 → 그 화면의 상태 id. 검토 모드가 아니거나 그 화면에 없는 값이면 null */
export function reviewState<const T extends readonly ReviewStateDef[]>(
  states: T,
  raw: string | string[] | undefined
): T[number]["id"] | null {
  if (!REVIEW_MODE) return null
  const v = Array.isArray(raw) ? raw[0] : raw
  return v && states.some((s) => s.id === v) ? (v as T[number]["id"]) : null
}

/** 검토 막대가 상태 목록을 고르는 화면 — pattern은 경로 정규식 글(처음 맞는 화면) · title은 막대에 보이는 화면 이름 */
export type ReviewScreen = {
  pattern: string
  title: string
  states: readonly ReviewStateDef[]
}

/** 검토 상태를 목에 전하는 요청 머리글(계약 밖) — 브라우저 명령(lib/api/client.ts)이 붙이고 목 API(app/api/**)만 읽는다.
 *  주소 쿼리가 아니라 머리글이라 계약의 조회 조건이 깨끗하다. 검토 모드가 아니면 목이 무시한다 */
export const REVIEW_STATE_HEADER = "x-review-state"

/** 검토 모드 늦춤 쿠키(계약 밖 · W7 B13) — 값(ms · 0 ~ 5000)만큼 서버 조회(lib/api/server.ts call)를 늦춘다. 화면 이동 중 기다림 표시(loading.tsx)를
 *  게이트가 보려고 둔다 — 목 조회는 같은 프로세스에서 곧바로 끝나 뼈대가 보일 틈이 없다. 검토 모드가 아니면 읽지 않는다 */
export const REVIEW_DELAY_COOKIE = "review_delay"
