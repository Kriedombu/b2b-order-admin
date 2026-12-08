// 빌드 판 셸 게이트 — 브라우저 게이트는 개발 서버에서 돌아 「빌드에서만 나는 것」을 못 잡는다(W7 — 로그인 뒤 셸 전부가 서버 500이었다 · docs/adr/0001).
//   일반 빌드 + 백엔드로 재는 판은 check-build-shell-backend.mjs(gate 밖).
//   검토 빌드(`pnpm build:review`)를 따로 폴더(.next-build-shell)에 만들어 next start로 띄우고:
//   1. 화면마다(scripts/lib/paths.mjs) 서버 응답이 기대값 · 오류 쪽(<html id="__next_error__">)이 아님 · 첫 화면 스크립트가 HTML에 있음 · 셸 화면은 서버 HTML에 화면 모드 단추가 있음
//      셸 안 404(상세의 없는 id — notFound())는 Next가 응답 404와 오류 쪽 HTML을 보내고 브라우저에서 그린다(next/dist/server/app-render/app-render.js — 정상 경로) →
//      응답만 보고, 브라우저로 열어 다크 바탕 · 셸 · 오류 0을 본다. 이 경로는 JS가 돌기 전에는 판이 없다(결정 D31)
//   2. 그리기 전: 앱 JS를 막아도 저장 값이 다크면 다크 바탕 · 단추 아이콘 다크(셸 /me · 로그인) — 빌드 판에서도 깜박임 없음
//   3. 수화: JS를 받아 수화해도 브라우저 오류 없음(/me)
//   4. 미리 불러오기(W7 B10): 목록 · 상세의 상세 링크에 마우스를 올려도 상세 요청이 없고 「조회」 감사 기록 수가 그대로
//   5. 메뉴 미리 불러오기(3차 검토 ②): 목록 · 상세를 열고 기다려도(펼친 · 접은 메뉴) 메뉴 경로 _rsc 요청 0
// 일반 빌드는 시험 계정이 없어 로그인 뒤를 잴 수 없다 — 검토 스위치만 다른 같은 빌드 경로를 잰다
// 사용: `pnpm check:build-shell`(빈 폴더에서 빌드 · 약 1분). 판정은 종료 코드(0 통과 · 1 실패)
import { spawnSync } from "node:child_process"
import { rmSync } from "node:fs"
import { join } from "node:path"
import { chromium } from "playwright"

import { newContext } from "./lib/login.mjs"
import { screens } from "./lib/paths.mjs"
import { root, startServer } from "./lib/server.mjs"

const DIST = ".next-build-shell"
const SHELL = "/me"
const MENU = '[data-slot="theme-menu"]'
const KEY = "admin-theme" // lib/theme.ts THEME_KEY
const DARK_PAGE = "rgb(14, 18, 24)" // app/globals.css 다크 --page
const failures = []
const first = (e) => String(e?.message ?? e).split("\n")[0]

const started = Date.now()
// 빌드 폴더를 비우고 시작한다 — Turbopack 캐시가 남으면 next.config를 바꿔도 옛 결과로 초록이 나온다(turbopackScopeHoisting: true 주입이 exit 0 — 비우면 빨강 · 2026-11-06)
rmSync(join(root, DIST), { recursive: true, force: true })
const built = spawnSync("pnpm", ["build:review"], {
  cwd: root,
  env: {
    ...process.env,
    NEXT_DIST_DIR: DIST,
    NEXT_TSCONFIG_PATH: "tsconfig.check.json",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  encoding: "utf8",
})
if (built.status !== 0) {
  console.error(
    `빌드 판 셸 게이트 실패 — 검토 빌드 종료 코드 ${built.status}\n${(built.stdout + built.stderr).slice(-1500)}`
  )
  process.exit(1)
}

const server = await startServer("build-shell", { start: true, distDir: DIST })
const BASE = server.base
let browser
const list = screens()
try {
  browser = await chromium.launch()
  // 1. 서버 응답 · HTML
  for (const s of list) {
    const at = `${s.path}${s.as ? ` (${s.as})` : ""}`
    const ctx = await newContext(browser, BASE, { guest: s.guest, as: s.as })
    try {
      const res = await ctx.request.get(BASE + s.path, { maxRedirects: 0 })
      const html = await res.text()
      const expect = s.expect ?? 200
      if (res.status() !== expect)
        failures.push(`${at}: 응답 ${res.status()}(기대 ${expect})`)
      if (s.shell && expect === 404) continue // 아래 3에서 브라우저로 본다
      if (html.includes('id="__next_error__"'))
        failures.push(`${at}: 서버가 오류 쪽을 보냈다(__next_error__)`)
      if (!html.includes(KEY))
        failures.push(`${at}: 첫 화면 스크립트가 HTML에 없다`)
      if (s.shell && !html.includes('data-slot="theme-menu"'))
        failures.push(`${at}: 서버 HTML에 화면 모드 단추가 없다`)
    } finally {
      await ctx.close()
    }
  }

  // 2. 그리기 전(앱 JS 없이)
  for (const [path, guest] of [
    [SHELL, false],
    ["/login", true],
  ]) {
    const ctx = await newContext(browser, BASE, {
      guest,
      colorScheme: "light",
      viewport: { width: 1280, height: 900 },
    })
    await ctx.addInitScript({
      content: `try{localStorage.setItem("${KEY}","dark")}catch(e){}`,
    })
    try {
      const page = await ctx.newPage()
      let blocked = 0
      await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, (r) => {
        blocked++
        return r.abort()
      })
      await page.goto(BASE + path, { waitUntil: "load" })
      if (!blocked)
        failures.push(`${path}: 막은 JS가 없다 — 주소 꼴이 바뀌었는가`)
      const st = await page.evaluate((menu) => {
        const h = document.documentElement
        return {
          theme: h.getAttribute("data-theme"),
          bg: getComputedStyle(document.body).backgroundColor,
          icons: [...document.querySelectorAll(`${menu} [data-theme-icon]`)]
            .filter((i) => getComputedStyle(i).display !== "none")
            .map((i) => i.getAttribute("data-theme-icon")),
        }
      }, MENU)
      if (st.theme !== "dark")
        failures.push(`${path} · JS 없이: data-theme ${st.theme}(기대 dark)`)
      if (st.bg !== DARK_PAGE)
        failures.push(`${path} · JS 없이: 쪽 바탕 ${st.bg}(기대 ${DARK_PAGE})`)
      if (!guest && st.icons.join() !== "dark")
        failures.push(
          `${path} · JS 없이: 보이는 아이콘 ${st.icons.join(" · ") || "(없음)"}(기대 dark)`
        )
    } finally {
      await ctx.close()
    }
  }

  // 3. 수화
  const ctx = await newContext(browser, BASE, {
    viewport: { width: 1280, height: 900 },
  })
  try {
    await ctx.addInitScript({
      content: `try{localStorage.setItem("${KEY}","dark")}catch(e){}`,
    })
    const page = await ctx.newPage()
    const errors = []
    page.on("pageerror", (e) => errors.push(first(e)))
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().split("\n")[0])
    })
    await page.goto(BASE + SHELL, { waitUntil: "load" })
    await page.waitForFunction(
      (menu) =>
        document.querySelector(menu)?.getAttribute("aria-label") ===
        "화면 모드: 다크",
      MENU,
      { timeout: 15000 }
    )
    if (errors.length)
      failures.push(`${SHELL} · 수화: 브라우저 오류 — ${errors[0]}`)

    // 셸 안 404 — 브라우저에서 그린 결과
    for (const s of list.filter((x) => x.shell && x.expect === 404)) {
      errors.length = 0
      // 상세의 없는 id는 응답이 404라 「Failed to load resource」가 하나 적힌다
      const res = await page.goto(BASE + s.path, { waitUntil: "load" })
      await page.locator(MENU).waitFor({ timeout: 15000 })
      const st = await page.evaluate(() => ({
        theme: document.documentElement.getAttribute("data-theme"),
        bg: getComputedStyle(document.body).backgroundColor,
      }))
      if (res?.status() !== 404)
        failures.push(`${s.path}: 응답 ${res?.status()}(기대 404)`)
      if (st.theme !== "dark" || st.bg !== DARK_PAGE)
        failures.push(
          `${s.path} · 셸 안 404: data-theme ${st.theme} · 쪽 바탕 ${st.bg}(기대 dark · ${DARK_PAGE})`
        )
      const real = errors.filter((e) => !/Failed to load resource/.test(e))
      if (real.length)
        failures.push(`${s.path} · 셸 안 404: 브라우저 오류 — ${real[0]}`)
    }
  } finally {
    await ctx.close()
  }

  // 4. 미리 불러오기(W7 B10) — 목록만 열어도 Next가 상세를 미리 그리면 「조회」 감사 기록이 남는다. prefetch는 운영 빌드에서만 돌아 여기서 잰다:
  //    목록을 열고 행 링크에 마우스를 올린 뒤 기다려도 상세(문서 · RSC) 요청이 없고 「조회」 기록 수가 그대로
  const ctx4 = await newContext(browser, BASE, {
    viewport: { width: 1280, height: 900 },
  })
  try {
    const page = await ctx4.newPage()
    const views = async (action) => {
      const r = await ctx4.request.get(
        `${BASE}/api/admin/audit?action=${action}&size=1`
      )
      return (await r.json()).total
    }
    for (const [list, detail, action, hover = "tbody a[href]"] of [
      ["/orders", /^\/orders\/[^/]+$/, "order.view"],
      ["/payments", /^\/orders\/[^/]+$/, "order.view"],
      ["/accounts", /^\/accounts\/[^/]+$/, "account.view"],
      ["/signups", /^\/signups\/[^/]+$/, "signup.view"],
      ["/quotes", /^\/quotes\/[^/]+$/, null],
      ["/inquiries", /^\/inquiries\/[^/]+$/, null],
      // 상세 안의 상호 링크(주문 → 거래처 · 견적 → 주문 · 거래처) — 상세 자신의 조회 기록은 세지 않는다
      ["/orders/or-01", /^\/accounts\/[^/]+$/, "account.view", "main a"],
      ["/quotes/qt-01", /^\/accounts\/[^/]+$/, "account.view", "main a"],
    ]) {
      const before = action ? await views(action) : 0
      const seen = []
      const on = (req) => {
        const u = new URL(req.url())
        if (u.origin === BASE && detail.test(u.pathname))
          seen.push(`${req.method()} ${u.pathname}${u.search}`)
      }
      page.on("request", on)
      await page.goto(BASE + list, { waitUntil: "networkidle" })
      const links = page.locator(hover).filter({ visible: true })
      for (let i = 0; i < Math.min(6, await links.count()); i++)
        await links.nth(i).hover()
      await page.waitForTimeout(2500)
      await page.waitForLoadState("networkidle")
      page.off("request", on)
      if (seen.length)
        failures.push(
          `${list} · 미리 불러오기: 상세 요청 ${seen.length}건 — ${seen[0]}`
        )
      if (action) {
        const after = await views(action)
        if (after !== before)
          failures.push(
            `${list} · 미리 불러오기: ${action} 기록 ${before} → ${after}(그대로여야)`
          )
      }
    }
  } finally {
    await ctx4.close()
  }

  // 5. 메뉴 미리 불러오기(3차 검토 ② — 구현 판단): 사이드바 메뉴 링크는 미리 불러오지 않는다. 웹킷이 거래처 상세에서 메뉴 미리 불러오기(?_rsc=)를
  //    취소하며 쪽 오류를 남겼다(스테이징 · 6번 중 2번). 목록 · 상세를 열고 기다려도(펼친 · 접은 메뉴 둘 다) 메뉴 경로의 _rsc 요청 0
  for (const rail of [false, true]) {
    const ctx5 = await newContext(browser, BASE, {
      viewport: { width: 1280, height: 900 },
    })
    try {
      if (rail)
        await ctx5.addCookies([{ name: "adminnav", value: "rail", url: BASE }])
      const page = await ctx5.newPage()
      for (const at of ["/orders", "/accounts/acc-hanbit"]) {
        // 쪽을 여는 즉시(화면에 들어온 링크) 미리 불러오므로 모든 _rsc 요청을 모은 뒤 메뉴 경로로 거른다
        const all = []
        const on = (req) => {
          const u = new URL(req.url())
          if (u.origin === BASE && u.searchParams.has("_rsc"))
            all.push(u.pathname)
        }
        page.on("request", on)
        await page.goto(BASE + at, { waitUntil: "networkidle" })
        const menu = new Set(
          await page
            .locator('nav[aria-label="주 메뉴"] a[href]')
            .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
        )
        await page.waitForTimeout(2500)
        await page.waitForLoadState("networkidle")
        page.off("request", on)
        const seen = all.filter((x) => menu.has(x) && x !== at)
        if (!menu.size) failures.push(`${at}: 주 메뉴 링크를 찾지 못했다`)
        if (seen.length)
          failures.push(
            `${at}${rail ? "(접은 메뉴)" : ""} · 메뉴 미리 불러오기: _rsc 요청 ${seen.length}건 — ${[...new Set(seen)].slice(0, 4).join(" · ")}`
          )
      }
    } finally {
      await ctx5.close()
    }
  }
} catch (e) {
  failures.push(`실행 오류: ${first(e)}`)
} finally {
  await browser?.close()
  await server.stop()
}

const secs = Math.round((Date.now() - started) / 1000)
if (failures.length) {
  console.error(
    `빌드 판 셸 게이트 실패 ${failures.length}건 (${secs}초)\n- ${failures.slice(0, 12).join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `빌드 판 셸 게이트 통과 (${secs}초) — 화면 ${list.length}곳 응답 · 오류 쪽 없음 · 첫 화면 스크립트 · 서버 HTML의 단추 · JS 없이 다크(${SHELL} · /login) · 수화 오류 0 · 셸 안 404는 브라우저에서 다크 · 셸 · 상세 미리 불러오기 없음 · 메뉴 미리 불러오기 없음`
)
