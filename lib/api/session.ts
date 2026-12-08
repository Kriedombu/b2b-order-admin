// 세션 값 한 곳 — 쿠키 이름(계약 securitySchemes.session) · 로그인 주소 · 로그인 뒤 갈 곳 거르기.
// 경로 보호(proxy.ts) · (admin) 레이아웃 · 로그인 쪽 · 목이 같이 쓴다. 서버 전용 코드를 두지 않는다("use client"도 아님 — 내보낸 값이 문자열로 남게)
// 쿠키 값의 모양은 계약 밖이다(목은 무작위 토큰 — lib/mock/session.ts). 실제 백엔드가 생기면 쿠키 이름만 계약을 따라 맞춘다

/** 세션 쿠키(HttpOnly · SameSite=Lax · Path=/) — 계약 components.securitySchemes.session.name */
export const SESSION_COOKIE = "admin_session"

/** 로그인 쪽 주소 — 세션이 없으면 proxy.ts · (admin) 레이아웃이 여기로 보낸다(?from=원래 주소) */
export const LOGIN_PATH = "/login"

/** 초대 수락 쪽 주소 — 초대 메일의 링크(`/invite#token=<토큰>` — 토큰은 조각이라 서버 요청 · Referer에 실리지 않는다 · 1.3.0). 세션 없이 들인다(proxy.ts) */
export const INVITE_PATH = "/invite"

/** proxy.ts가 지금 주소(경로 + 쿼리)를 (admin) 레이아웃에 건네는 요청 머리글 — 레이아웃은 주소를 모르므로(세션이 끝났을 때 ?from=에 쓴다) */
export const PATH_HEADER = "x-admin-path"

const ORIGIN = "http://same.invalid"

/** 로그인 뒤 갈 곳 — 같은 출처 경로만(/로 시작 · //나 /\가 아님 · URL로 풀어도 출처가 같음), 아니면 「/」.
 *  URL로 다시 푸는 것은 탭 · 줄바꿈이 끼어든 꼴(「/\t/evil」 → 브라우저는 //evil로 읽는다)까지 막으려고(Next 문서 backend-for-frontend 「같은 출처만」) */
export function safeFrom(raw: string | string[] | null | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (!v || !/^\/(?![/\\])/.test(v)) return "/"
  try {
    const u = new URL(v, ORIGIN)
    if (u.origin !== ORIGIN) return "/"
    return u.pathname + u.search + u.hash
  } catch {
    return "/"
  }
}

/** 로그인 쪽 주소 + ?from=(원래 주소가 / 가 아니면) */
export function loginHref(from?: string | null): string {
  const f = from ? safeFrom(from) : "/"
  return f === "/" ? LOGIN_PATH : `${LOGIN_PATH}?from=${encodeURIComponent(f)}`
}
