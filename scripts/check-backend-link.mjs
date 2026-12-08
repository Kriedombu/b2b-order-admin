// 백엔드 연결 검사 — 쿠키(W4b 검증 ④) · 공유 비밀 · 첫 요청 지연. 개발 서버를 백엔드 모드로 띄워(API_BACKEND_URL) 잰다(사용자 웹 scripts/check-backend-link.mjs 꼴)
//   1. 백엔드 Set-Cookie → 브라우저: Next 경유 시험 로그인 → 204 + admin_session 쿠키 HttpOnly · SameSite=Lax · Path=/ · http면 Secure 없음
//   2. 앞단이 TLS를 끝낸 배포(X-Forwarded-Proto: https)면 Secure — Next가 그 머리글을 백엔드에 그대로 넘기는가
//   3. 브라우저 쿠키 → Next 서버 → 백엔드: 같은 쿠키로 서버 화면(/)이 그 관리자로 그려지는가(서버 조회 lib/api/server.ts가 admin_session을 넘김) · 같은 출처 /api도
//   4. 공유 비밀(INTERNAL_SECRET이 있으면): 백엔드 주소로 바로 부르면 403 DIRECT_ACCESS · 틀린 비밀도 403 · Next 경유는 브라우저가 보낸 가짜 비밀 머리글을 지우고 통과
//   6. 표면 섞임 막기(검수 7-6 · W6 A-W01): 쿠키가 있어도 어드민 연산이 아닌 같은 백엔드 주소(거래처 GET /api/products · POST /api/auth/login)는 404 — Proxy 허용 목록
//   5. 첫 요청 지연 — 띄운 뒤 첫 /api · 첫 화면(ms — 로컬 흉내라 참고값)
// 백엔드가 떠 있어야 해서 pnpm gate 밖이다. 사용: node scripts/with-backend.mjs -- pnpm check:backend-link(백엔드를 띄우고 같은 공유 비밀을 두 쪽에 준다)
import { startServer } from "./lib/server.mjs"

const backend = process.env.API_BACKEND_URL?.replace(/\/+$/, "")
if (!backend) {
  console.error(
    "API_BACKEND_URL이 없다 — node scripts/with-backend.mjs -- pnpm check:backend-link"
  )
  process.exit(2)
}
const secret = process.env.INTERNAL_SECRET?.trim() || null
const failures = []
const notes = []
const check = (ok, why) => {
  if (!ok) failures.push(why)
}
const attrs = (setCookie) =>
  new Set(
    setCookie
      .split(";")
      .slice(1)
      .map((a) => a.trim().toLowerCase())
  )

const server = await startServer("link")
const BASE = server.base
try {
  // 5. 첫 요청 지연
  let t = performance.now()
  const first = await fetch(`${BASE}/api/admin/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  })
  notes.push(`첫 /api ${Math.round(performance.now() - t)}ms(${first.status})`)
  check(
    first.status === 400,
    `첫 POST /api/admin/session(빈 본문) → ${first.status}(기대 400)`
  )

  // 1. Set-Cookie → 브라우저(http)
  const login = (headers = {}) =>
    fetch(`${BASE}/api/admin/review/login`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: "{}",
    })
  const plain = await login()
  const set = plain.headers.get("set-cookie") ?? ""
  const a = attrs(set)
  check(
    plain.status === 204,
    `Next 경유 시험 로그인 → ${plain.status}(검토 모드 백엔드인가)`
  )
  check(
    set.startsWith("admin_session="),
    `Set-Cookie가 admin_session이 아니다: ${set.slice(0, 40)}`
  )
  for (const want of ["httponly", "samesite=lax", "path=/"])
    check(
      a.has(want),
      `Set-Cookie에 ${want}가 없다: ${set.replace(/=[^;]+/, "=…")}`
    )
  check(!a.has("secure"), "http인데 Secure가 붙었다(브라우저가 쿠키를 버린다)")
  const cookie = set.split(";")[0]

  // 2. 앞단 TLS(X-Forwarded-Proto: https) → Secure
  const tls = await login({ "x-forwarded-proto": "https" })
  check(
    attrs(tls.headers.get("set-cookie") ?? "").has("secure"),
    "X-Forwarded-Proto: https인데 Secure가 없다 — Next가 머리글을 넘기지 않거나 백엔드가 보지 않는다"
  )

  // 3. 쿠키 → Next 서버 → 백엔드(서버 화면) · 같은 출처 /api(브라우저가 보낸 가짜 비밀 머리글은 Next가 지우고 제 값을 싣는다)
  const me = await fetch(`${BASE}/api/admin/me`, {
    headers: { cookie, "x-internal-secret": "x".repeat(40) },
  })
  const meBody = await me.json().catch(() => null)
  check(
    me.status === 200,
    `같은 출처 /api/admin/me(쿠키 · 가짜 비밀 머리글) → ${me.status}`
  )
  t = performance.now()
  const page = await fetch(`${BASE}/`, {
    headers: { cookie },
    redirect: "manual",
  })
  const html = await page.text()
  notes.push(`첫 화면 / ${Math.round(performance.now() - t)}ms(${page.status})`)
  check(
    page.status === 200 && !!meBody?.name && html.includes(meBody.name),
    `서버 화면 /가 쿠키의 관리자(${meBody?.name})로 그려지지 않았다(${page.status}) — 서버 조회가 admin_session을 넘기는가`
  )
  const guest = await fetch(`${BASE}/`, { redirect: "manual" })
  check(
    guest.status === 307,
    `쿠키 없는 / → ${guest.status}(기대 307 → /login)`
  )

  // 6. 표면 섞임 — 어드민 주소로 거래처 연산이 열리지 않는다(쿠키를 붙여도 · 거래처 세션 쿠키도 나오지 않음)
  const shop = await fetch(`${BASE}/api/products`, { headers: { cookie } })
  await shop.arrayBuffer()
  check(
    shop.status === 404,
    `쿠키 붙여 GET /api/products → ${shop.status}(기대 404 — 거래처 연산이 어드민 주소로 열린다)`
  )
  const shopLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      email: "buyer@hanbit.example",
      password: "x",
      remember: false,
    }),
  })
  await shopLogin.arrayBuffer()
  check(
    shopLogin.status === 404 &&
      !(shopLogin.headers.get("set-cookie") ?? "").startsWith("session="),
    `쿠키 붙여 POST /api/auth/login → ${shopLogin.status}(기대 404 · 거래처 세션 쿠키 없음)`
  )
  notes.push("표면 섞임 막음 — /api/products · /api/auth/login 404")

  // 4. 공유 비밀
  const direct = await fetch(`${backend}/api/admin/me`, { headers: { cookie } })
  if (secret) {
    check(
      direct.status === 403,
      `공유 비밀이 있는데 백엔드 직접 호출이 ${direct.status}(기대 403)`
    )
    const body = await direct.json().catch(() => null)
    check(body?.code === "DIRECT_ACCESS", `직접 호출 code ${body?.code}`)
    const spoof = await fetch(`${backend}/api/admin/me`, {
      headers: { cookie, "x-internal-secret": "x".repeat(40) },
    })
    check(spoof.status === 403, `틀린 비밀로 직접 호출이 ${spoof.status}`)
    notes.push("공유 비밀 켬 — 직접 403 · 틀린 비밀 403 · Next 경유 통과")
  } else notes.push(`공유 비밀 꺼짐 — 직접 호출 ${direct.status}`)
} catch (e) {
  failures.push(`실행 오류: ${e.message}`)
} finally {
  await server.stop()
}

if (failures.length) {
  console.error(
    `백엔드 연결 검사 실패 ${failures.length}건(${BASE} → ${backend})\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `백엔드 연결 검사 통과(${BASE} → ${backend}) — 쿠키 속성 · Secure(https 앞단) · 쿠키 전달(서버 화면 · /api) · ${notes.join(" · ")}`
)
