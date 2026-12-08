// 데모 모드(데모 전환 · 2026-11-17 — 백엔드 docs/데모-배포.md) — 빌드 값 한 곳.
//  - NEXT_PUBLIC_DEMO=1이면 데모 빌드: 모든 화면 위 데모 띠(components/demo/demo-band.tsx) · 로그인 체험 관리자 안내 · 체험 계정 막힌 동작 안내 · 가상 회사 이름(lib/admin.ts)
//  - 없거나 다른 값이면 지금과 똑같다(띠 · 안내 없음)
//  - NEXT_PUBLIC_ 값은 빌드 때 박힌다(next.config.ts env가 정의 — components/review/mode.ts와 같은 까닭). 체험 관리자 아이디 · 비밀번호는 로그인 화면에 그대로 보이는 값(비밀 아님)
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1"
/** 체험 관리자 아이디 · 비밀번호(로그인 화면 안내 · 「체험 계정으로 로그인」) — 비면 안내를 그리지 않는다 */
export const DEMO_LOGIN = process.env.NEXT_PUBLIC_DEMO_LOGIN ?? ""
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? ""
/** 사용자 웹 데모 주소(데모 띠 「쇼핑몰 화면 보기」 링크 — 새 탭) — http(s) 주소가 아니거나 비면 링크를 그리지 않는다(납품판에는 값이 없다) */
const webUrl = (process.env.NEXT_PUBLIC_DEMO_WEB_URL ?? "").trim()
export const DEMO_WEB_URL = /^https?:\/\/[^\s]+$/.test(webUrl) ? webUrl : ""
/** 다음 정각까지 남은 분(브라우저 시계 · 1-60) — 사용자 웹 lib/demo.ts와 같은 이름 · 같은 셈(두 띠가 같은 수 — 사용자 2026-11-17 「맞추고」).
 *  남은 밀리초를 60000으로 나눠 올림 · 최소 1: 정각 직전 30초는 1 · 정각 그 순간은 60. 시험은 pnpm check:demo 첫 줄 */
export function minutesToNextHour(now: Date): number {
  const next = new Date(now)
  next.setMinutes(60, 0, 0)
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60_000))
}
