// 쪽 응답의 CSP(W8 D24 — script-src · default-src). 문서 node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md 「Adding a nonce with Proxy」
//   - proxy.ts가 쪽(문서) 요청마다 새 nonce를 만들어 요청 머리글 CSP(Next가 읽어 제 스크립트에 nonce를 붙인다)와 응답 머리글 CSP에 싣는다
//   - 첫 화면 스크립트(lib/theme.ts THEME_SCRIPT)는 해시로 허용한다 — 전역 오류 쪽은 브라우저에서만 그려 머리글을 읽지 못한다
//   - nonce는 동적 렌더에서만 붙는다 → 루트 레이아웃이 connection()으로 모든 쪽을 동적으로(어드민 쪽은 원래 세션 쿠키로 동적)
//   - https가 아닌 그림 출처 하나 — 목 모드는 목 그림 주소(http://localhost:<포트> — lib/media-origin.ts) · 백엔드 모드는 백엔드 출처(로컬 /media)
//   - style-src는 인라인을 둔다(react-aria · HeroUI가 style 속성을 쓴다 — nonce는 속성에 걸리지 않는다) · 그림은 https 전부(백엔드 판 사진 저장소)
//   - 개발 서버: 'unsafe-eval'(React 디버그 — 문서) · ws:(HMR)
// API · 정적 파일은 next.config.ts의 고정 CSP(스크립트를 돌리지 않는 응답 — nonce 없음)
import { BACKEND_URL } from "@/lib/api/backend"
import { mediaOrigin } from "@/lib/media-origin"
import { THEME_SCRIPT } from "@/lib/theme"

/** 모든 응답에 같은 네 줄(next.config.ts와 같은 글) */
export const CSP_BASE =
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"

let themeHash: Promise<string> | undefined
async function sha256(text: string) {
  const d = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  )
  let bin = ""
  for (const b of new Uint8Array(d)) bin += String.fromCharCode(b)
  return `'sha256-${btoa(bin)}'`
}

/** 오류 추적(Sentry) 받는 곳 — DSN의 출처만 */
function sentryOrigin() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return ""
  try {
    return new URL(dsn).origin
  } catch {
    return ""
  }
}

/** https가 아닌 그림 출처 — 목 모드는 목 그림 주소 · 백엔드 모드는 백엔드(로컬 fs 저장소 http://<백엔드>/media — 배포는 https 저장소) */
function imageOrigin() {
  if (!BACKEND_URL) return mediaOrigin()
  try {
    return new URL(BACKEND_URL).origin
  } catch {
    return ""
  }
}

/** 요청마다 새 nonce(문서 꼴 — UUID를 base64로) */
export const newNonce = () => btoa(crypto.randomUUID())

export async function pageCsp(nonce: string) {
  themeHash ??= sha256(THEME_SCRIPT)
  const dev = process.env.NODE_ENV === "development"
  const sentry = sentryOrigin()
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${await themeHash}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: https: ${imageOrigin()}`,
    "font-src 'self' data:",
    `connect-src 'self'${sentry ? ` ${sentry}` : ""}${dev ? " ws:" : ""}`,
    CSP_BASE,
  ].join("; ")
}
