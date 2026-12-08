// 게이트 · 캡처의 시험 로그인 — 검토 모드에서만 받는 POST /api/admin/review/login(본문 {} → 첫 견본 계정(최고 관리자) 세션 쿠키 ·
// { email } → 그 견본 계정 · app/api/admin/review/login)
// 셸 안 화면은 세션이 없으면 /login?from=으로 간다 — 화면을 로그인한 채로 재려면 시험 로그인을 거친다. 로그인 쪽은 세션 없는 맥락으로 잰다.
// 비밀번호로 들어가는 흐름(경로 보호 · 시도 제한)은 check-flow.mjs가 로그인 폼으로 직접 한다
const LOGIN = "/api/admin/review/login"

/** 브라우저 맥락(context)에 로그인 — 맥락의 쿠키 저장소에 세션이 들어간다. 시험 로그인이 없으면(일반 빌드 — 404) 던진다 */
export async function logIn(context, base, email) {
  const r = await context.request.post(base + LOGIN, {
    data: email ? { email } : {},
  })
  if (r.status() !== 204)
    throw new Error(
      `시험 로그인 → ${r.status()}(기대 204 — 검토 모드(개발 서버)인가)`
    )
}

/** fetch에 붙일 쿠키 헤더 값(name=value) — 시험 로그인의 Set-Cookie에서 */
export async function sessionCookie(base) {
  const r = await fetch(base + LOGIN, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  })
  const set = r.headers.get("set-cookie")
  if (r.status !== 204 || !set)
    throw new Error(`시험 로그인 → ${r.status}(기대 204 + 쿠키)`)
  return set.split(";")[0]
}

/** 새 맥락 — 화면이 guest가 아니면 시험 로그인한 채로(as: 견본 계정 이메일 — 없으면 최고 관리자) */
export async function newContext(
  browser,
  base,
  { guest, as, ...options } = {}
) {
  const ctx = await browser.newContext({ locale: "ko-KR", ...options })
  if (!guest) await logIn(ctx, base, as)
  return ctx
}
