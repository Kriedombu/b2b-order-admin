// 일반 빌드 셸 검사 · 백엔드 판(W7 — 게이트 밖) — 배포와 같은 일반 빌드(next start)가 로그인한 셸 안 화면을 그리는가(gate의 check-build-shell.mjs는 검토 빌드 · 백엔드 없이)
//   개발 서버 · 검토 빌드로 도는 다른 게이트는 이 길을 재지 않는다 — 일반 빌드에는 견본 계정이 없어 로그인할 길이 없었다.
//   그래서 검토 모드 백엔드(with-backend 기본 — 견본 계정이 있다)에 붙여 견본 계정으로 들어간다(잘못 짝지은 판과 같은 짝 · 견본 계정 204는 백엔드 몫 BE-02)
//   1. 셸 안 주소마다(대시보드 · 목록 · 상세 · 플랫폼) 쿠키를 실어 200 · 문서에 주 메뉴 — 2026-10-30 실측: Turbopack 일반 빌드의 모듈 합침(scope hoisting)이
//      react-stately useOverlayTriggerState를 합친 묶음에서 빠뜨려 모든 셸 화면이 500(「(0 , b.f) is not a function」 — next.config.ts turbopackScopeHoisting)
//   2. 브라우저로 / → 쪽 오류 0 · 사용자 메뉴를 열면 메뉴가 뜬다(같은 함수를 브라우저 묶음도 쓴다)
// 사용: pnpm build 뒤 `pnpm check:build-shell:backend`(with-backend가 백엔드를 띄우고 이 스크립트가 next start를 띄운다 · 다른 폴더로 빌드했으면 같은 NEXT_DIST_DIR)
import { chromium } from "playwright"

import { startServer } from "./lib/server.mjs"

const ACCOUNT = { email: "admin@example.com", password: "admin1234" }
const PAGES = [
  "/",
  "/products",
  "/products/bx-0101",
  "/orders",
  "/signups",
  "/admins",
  "/me",
]

if (!process.env.API_BACKEND_URL?.trim()) {
  console.error(
    "백엔드 모드가 아니다 — node scripts/with-backend.mjs -- node scripts/check-build-shell-backend.mjs(pnpm check:build-shell:backend)"
  )
  process.exit(2)
}
const failures = []
const seen = []
const server = await startServer("build-shell", { start: true })
let browser
try {
  const login = await fetch(server.base + "/api/admin/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(ACCOUNT),
  })
  await login.arrayBuffer()
  const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]
  if (login.status !== 204 || !cookie)
    throw new Error(
      `견본 계정 로그인 → ${login.status}(기대 204 — 검토 모드 백엔드인가)`
    )
  for (const p of PAGES) {
    const res = await fetch(server.base + p, {
      headers: { cookie },
      redirect: "manual",
    })
    const html = await res.text()
    seen.push(`${p} ${res.status}`)
    if (res.status !== 200 || !html.includes("주 메뉴"))
      failures.push(
        `${p} → ${res.status}${res.status === 200 ? "(주 메뉴 없음)" : ""}`
      )
  }
  browser = await chromium.launch()
  const ctx = await browser.newContext({ locale: "ko-KR" })
  const [name, value] = cookie.split("=")
  await ctx.addCookies([{ name, value, url: server.base }])
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]))
  await page.goto(server.base + "/", { waitUntil: "networkidle" })
  await page
    .getByRole("button", { name: /사용자 메뉴/ })
    .first()
    .click()
  const menu = await page
    .getByRole("menu")
    .first()
    .waitFor({ timeout: 5000 })
    .then(() => "열림")
    .catch(() => "안 열림")
  if (menu !== "열림") failures.push("브라우저 / — 사용자 메뉴가 열리지 않는다")
  if (errors.length)
    failures.push(`브라우저 / — 쪽 오류 ${errors.slice(0, 3).join(" | ")}`)
  seen.push(`브라우저 / 사용자 메뉴 ${menu}`)
} catch (e) {
  failures.push(`실행 오류: ${String(e.message ?? e).split("\n")[0]}`)
} finally {
  await browser?.close()
  await server.stop()
}

if (failures.length) {
  console.error(
    `일반 빌드 셸 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}\n(본 것: ${seen.join(" · ")})`
  )
  if (/500/.test(failures.join()))
    console.error(
      server
        .log()
        .split("\n")
        .filter((l) => /⨯|Error/.test(l))
        .slice(0, 3)
        .join("\n")
    )
  process.exit(1)
}
console.log(`일반 빌드 셸 검사 통과 — ${seen.join(" · ")}`)
