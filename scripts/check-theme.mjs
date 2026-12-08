// 화면 모드 게이트 — 시스템(기본) · 라이트 · 다크 전환을 브라우저로 해 본다(lib/theme.ts · components/theme · components/shell/theme-menu.tsx)
//   1. 시스템: 저장 값이 없으면 OS 설정(prefers-color-scheme)을 따른다 — 로그인 · 없는 주소(404) · 셸 · 띄운 뒤 OS 설정을 바꿔도 따라감. 로그인 · 없는 주소에는 단추가 없다
//   2. 그리기 전: 앱 JS를 막아도(React 없이) <head> 인라인 스크립트만으로 <html> 표시 · 쪽 바탕이 저장 값대로 — 로그인 · 없는 주소 · 서버가 그린 셸.
//      셸은 단추 아이콘도 저장 값대로(서버는 고른 값을 모른다 — 아이콘 셋 중 <html data-theme-mode>로 하나만 보인다)
//   3. 수화: 저장 값이 다크여도 수화 경고 없음 · 수화 뒤 표시가 그대로(개발 모드의 두 번 마운트가 <html> 속성을 지워도 다시 붙는다)
//   4. 단추: 상단바 「화면 모드」 → 다크 · 라이트 · 시스템 설정 — <html> data-theme · class · color-scheme · 저장 값 · 메뉴 체크 · 단추 이름 · 아이콘 · 새로 고침 뒤 유지 · 다른 탭도 따라감
//   5. 저장소 막힘: 저장소가 던져도 오류 없이 시스템으로 시작 · 고르면 이 탭에서는 바뀐다
// 셸 화면은 /me — 업무와 무관한 플랫폼 화면이다. 브라우저 오류(pageerror · console.error — 수화 경고 포함)는 줄마다 실패로 센다
// 전역 오류 쪽은 여기서 재지 않는다 — 루트 레이아웃을 깨는 시험 장치를 앱에 두지 않으려고 한 번 재어 결정 기록(D30)에 적었다
// 사용: `pnpm check:theme` — 개발 서버를 빈 포트에 띄우고 끝에 끈다. 실패가 하나라도 있으면 종료 코드 1
import { chromium } from "playwright"

import { isDevNoise } from "./lib/dev-noise.mjs"
import { newContext } from "./lib/login.mjs"
import { startServer } from "./lib/server.mjs"

const KEY = "admin-theme" // lib/theme.ts THEME_KEY
const SHELL = "/me"
const MISSING = "/no-such-page"
const MENU = '[data-slot="theme-menu"]'
// 쪽 바탕(--page) — app/globals.css 라이트 · 다크
const PAGE_BG = { light: "rgb(237, 242, 249)", dark: "rgb(14, 18, 24)" }

const results = []
const first = (e) => String(e?.message ?? e).split("\n")[0]
const must = (ok, msg) => {
  if (!ok) throw new Error(msg)
}

const server = await startServer("theme")
const BASE = server.base
const browser = await chromium.launch()

/** 한 줄 시험 — 실패해도 다음 줄로. 페이지 오류(pageerror · console.error)는 실패로 센다 */
async function t(name, fn, { guest = false, scheme = "light", init } = {}) {
  const ctx = await newContext(browser, BASE, {
    guest,
    colorScheme: scheme,
    viewport: { width: 1280, height: 900 },
  })
  if (init) await ctx.addInitScript(init)
  const errors = []
  const watch = (p) => {
    p.setDefaultTimeout(15000)
    p.setDefaultNavigationTimeout(60000)
    p.on("pageerror", (e) => !isDevNoise(e.message) && errors.push(first(e)))
    p.on("console", (m) => {
      if (m.type() !== "error" || isDevNoise(m.text())) return
      // 없는 주소(404) · 일부러 막은 JS는 「Failed to load resource」로 적힌다
      if (/Failed to load resource/.test(m.text())) return
      errors.push(m.text().split("\n")[0])
    })
  }
  ctx.on("page", watch)
  const p = await ctx.newPage()
  try {
    await fn(p, ctx)
    must(!errors.length, `브라우저 오류 — ${errors[0]}`)
    results.push({ ok: true, name })
  } catch (e) {
    results.push({ ok: false, name, detail: first(e) })
  } finally {
    await ctx.close()
  }
}

/** <html> 상태 — 판 · class · color-scheme · 고른 모드 · 저장 값 · 쪽 바탕 */
const state = (p) =>
  p.evaluate((key) => {
    const h = document.documentElement
    let stored
    try {
      stored = localStorage.getItem(key)
    } catch {
      stored = "(막힘)"
    }
    return {
      theme: h.getAttribute("data-theme"),
      mode: h.getAttribute("data-theme-mode"),
      cls: [...h.classList].filter((c) => c === "light" || c === "dark"),
      scheme: getComputedStyle(h).colorScheme,
      stored,
      page: getComputedStyle(document.body).backgroundColor,
    }
  }, KEY)

/** 판이 기대대로인가 — data-theme · class 하나 · color-scheme · (주면) 쪽 바탕 · 고른 모드 */
async function expectTheme(p, theme, where, { bg = false, mode } = {}) {
  const s = await state(p)
  must(
    s.theme === theme,
    `${where}: data-theme ${s.theme}(기대 ${theme}) · 저장 ${s.stored}`
  )
  must(
    s.cls.length === 1 && s.cls[0] === theme,
    `${where}: <html> class ${s.cls.join(" ") || "(없음)"}(기대 ${theme} 하나)`
  )
  must(s.scheme === theme, `${where}: color-scheme ${s.scheme}(기대 ${theme})`)
  if (bg)
    must(
      s.page === PAGE_BG[theme],
      `${where}: 쪽 바탕 ${s.page}(기대 ${PAGE_BG[theme]})`
    )
  if (mode)
    must(s.mode === mode, `${where}: data-theme-mode ${s.mode}(기대 ${mode})`)
  return s
}

/** 단추에 보이는 아이콘이 그 모드 하나뿐인가(CSS로 고른다 — 수화 전에도) */
async function expectIcon(p, mode, where) {
  const shown = await p.evaluate(
    (menu) =>
      [...document.querySelectorAll(`${menu} [data-theme-icon]`)]
        .filter((i) => getComputedStyle(i).display !== "none")
        .map((i) => i.getAttribute("data-theme-icon")),
    MENU
  )
  must(
    shown.length === 1 && shown[0] === mode,
    `${where}: 보이는 아이콘 ${shown.join(" · ") || "(없음)"}(기대 ${mode})`
  )
}

/** 단추 이름 */
async function expectName(p, label, where) {
  const name = await p.locator(MENU).getAttribute("aria-label")
  must(
    name === `화면 모드: ${label}`,
    `${where}: 단추 이름 「${name}」(기대 「화면 모드: ${label}」)`
  )
}

/** 셸의 수화가 끝날 때까지 — 단추는 서버 HTML에 이미 있어 보이는 것만으로는 부족하다.
 *  수화 전에 메뉴를 열면 메뉴 부품이 바깥에 붙인 inert를 늦게 수화되는 검토 막대(Suspense 안)가 불일치로 경고한다(시험의 타이밍 — 울림 C7) */
async function shellReady(p) {
  await p.locator(MENU).waitFor({ timeout: 20000 })
  await p.waitForFunction(
    (selectors) =>
      selectors.every((sel) => {
        const el = document.querySelector(sel)
        return !el || Object.keys(el).some((k) => k.startsWith("__reactProps"))
      }),
    [MENU, '[data-slot="review-bar"]'],
    { timeout: 20000 }
  )
}

/** 셸을 열고 수화까지 */
async function openShell(p, url = SHELL) {
  await p.goto(BASE + url, { waitUntil: "load" })
  await shellReady(p)
}

/** 상단바 「화면 모드」에서 고른다 */
async function pick(p, label) {
  await p.locator(MENU).click()
  const menu = p.getByRole("menu", { name: "화면 모드" })
  await menu.waitFor()
  await menu.getByRole("menuitemradio", { name: label }).click()
  await menu.waitFor({ state: "hidden" })
}

/** 메뉴를 열어 체크된 칸 이름을 읽고 닫는다 */
async function checked(p) {
  await p.locator(MENU).click()
  const menu = p.getByRole("menu", { name: "화면 모드" })
  await menu.waitFor()
  const name = await menu
    .locator('[role="menuitemradio"][aria-checked="true"]')
    .innerText()
  await p.keyboard.press("Escape")
  await menu.waitFor({ state: "hidden" })
  return name.trim()
}

/** 없는 주소를 연다 — 세션이 있어야 proxy.ts가 로그인으로 보내지 않고 루트 404가 그려진다 */
async function openMissing(p) {
  const res = await p.goto(BASE + MISSING, { waitUntil: "load" })
  must(res?.status() === 404, `없는 주소 응답 ${res?.status()}(기대 404)`)
}

try {
  // ── 1. 시스템(저장 값 없음) ──
  for (const scheme of ["light", "dark"]) {
    await t(
      `시스템 · OS ${scheme} — 로그인 ${scheme} · 단추 없음`,
      async (p) => {
        const res = await p.goto(BASE + "/login", { waitUntil: "load" })
        must(res?.status() === 200, `/login 응답 ${res?.status()}(기대 200)`)
        await expectTheme(p, scheme, "/login", { bg: true, mode: "system" })
        must(!(await p.locator(MENU).count()), "/login에 화면 모드 단추가 있다")
      },
      { guest: true, scheme }
    )
    await t(
      `시스템 · OS ${scheme} — 없는 주소 · 셸 ${scheme}`,
      async (p) => {
        await openMissing(p)
        await expectTheme(p, scheme, "없는 주소", { mode: "system" })
        must(
          !(await p.locator(MENU).count()),
          "없는 주소 쪽에 화면 모드 단추가 있다"
        )
        await openShell(p)
        await expectTheme(p, scheme, "셸", { bg: true, mode: "system" })
        await expectIcon(p, "system", "셸")
        await expectName(p, "시스템 설정", "셸")
      },
      { scheme }
    )
  }
  await t(
    "시스템 — 띄운 뒤 OS 설정을 바꾸면 따라감(셸)",
    async (p) => {
      await openShell(p)
      await expectTheme(p, "light", "처음", { bg: true })
      await p.emulateMedia({ colorScheme: "dark" })
      await p.waitForFunction(
        () => document.documentElement.dataset.theme === "dark"
      )
      await expectTheme(p, "dark", "OS 다크로", { bg: true, mode: "system" })
      await p.emulateMedia({ colorScheme: "light" })
      await p.waitForFunction(
        () => document.documentElement.dataset.theme === "light"
      )
      await expectTheme(p, "light", "OS 라이트로", { mode: "system" })
    },
    { scheme: "light" }
  )

  // ── 2. 그리기 전(앱 JS 없이 인라인 스크립트만) ──
  const blockJs = async (p) => {
    const count = { blocked: 0 }
    await p.route(/\/_next\/static\/.*\.js(\?.*)?$/, (r) => {
      count.blocked++
      return r.abort()
    })
    return count
  }
  const storing = (stored) => ({
    content: `try{localStorage.setItem("${KEY}","${stored}")}catch(e){}`,
  })
  for (const [stored, scheme] of [
    ["dark", "light"],
    ["light", "dark"],
  ]) {
    await t(
      `그리기 전 — 저장 ${stored} · OS ${scheme}: JS를 막아도 로그인 ${stored}`,
      async (p) => {
        const js = await blockJs(p)
        await p.goto(BASE + "/login", { waitUntil: "load" })
        // 앱 JS를 하나도 못 받았어야 「React 없이」를 잰 것이다
        must(js.blocked > 0, "막은 JS가 없다 — 앱 JS 주소 꼴이 바뀌었는가")
        await expectTheme(p, stored, "JS 없이", { bg: true, mode: stored })
      },
      { guest: true, scheme, init: storing(stored) }
    )
    await t(
      `그리기 전 — 저장 ${stored} · OS ${scheme}: JS를 막아도 셸 · 없는 주소 ${stored} · 단추 아이콘 ${stored}`,
      async (p) => {
        const js = await blockJs(p)
        const res = await p.goto(BASE + SHELL, { waitUntil: "load" })
        must(res?.status() === 200, `셸 응답 ${res?.status()}(기대 200)`)
        must(js.blocked > 0, "막은 JS가 없다 — 앱 JS 주소 꼴이 바뀌었는가")
        // 서버가 그린 단추가 있어야 「서버 렌더 화면」을 잰 것이다
        must(await p.locator(MENU).count(), "서버 HTML에 화면 모드 단추가 없다")
        await expectTheme(p, stored, "셸 · JS 없이", {
          bg: true,
          mode: stored,
        })
        await expectIcon(p, stored, "셸 · JS 없이")
        await openMissing(p)
        await expectTheme(p, stored, "없는 주소 · JS 없이", { mode: stored })
      },
      { scheme, init: storing(stored) }
    )
  }

  // ── 3. 수화(서버 HTML과 <html> 속성이 다를 때 — 경고는 위 t가 실패로 센다) ──
  await t(
    "수화 — 저장 다크 · OS 라이트: 경고 없음 · 수화 뒤 표시 · 아이콘 · 단추 이름이 다크",
    async (p) => {
      await openShell(p)
      await p.waitForFunction(
        (menu) =>
          document.querySelector(menu)?.getAttribute("aria-label") ===
          "화면 모드: 다크",
        MENU
      )
      await p.waitForTimeout(500) // 개발 모드의 두 번 마운트가 끝난 자리
      await expectTheme(p, "dark", "수화 뒤", { bg: true, mode: "dark" })
      await expectIcon(p, "dark", "수화 뒤")
      must((await checked(p)) === "다크", "수화 뒤: 메뉴 체크가 다크가 아니다")
    },
    { scheme: "light", init: storing("dark") }
  )

  // ── 4. 단추 ──
  await t(
    "단추 — 다크 · 새로 고침 유지 · 라이트(OS 다크라도) · 시스템 설정(저장 지움)",
    async (p) => {
      await openShell(p)
      await pick(p, "다크")
      let s = await expectTheme(p, "dark", "다크 고름", {
        bg: true,
        mode: "dark",
      })
      must(s.stored === "dark", `다크 고름: 저장 ${s.stored}(기대 dark)`)
      await expectName(p, "다크", "다크 고름")
      await expectIcon(p, "dark", "다크 고름")
      must(
        (await checked(p)) === "다크",
        "다크 고름: 메뉴 체크가 다크가 아니다"
      )
      await p.reload({ waitUntil: "load" })
      await shellReady(p)
      await expectTheme(p, "dark", "새로 고침 뒤", { bg: true, mode: "dark" })
      must(
        (await checked(p)) === "다크",
        "새로 고침 뒤: 메뉴 체크가 다크가 아니다"
      )

      await p.emulateMedia({ colorScheme: "dark" })
      await pick(p, "라이트")
      s = await expectTheme(p, "light", "라이트 고름(OS 다크)", {
        bg: true,
        mode: "light",
      })
      must(s.stored === "light", `라이트 고름: 저장 ${s.stored}(기대 light)`)
      await expectIcon(p, "light", "라이트 고름")
      await p.reload({ waitUntil: "load" })
      await shellReady(p)
      await expectTheme(p, "light", "라이트 · 새로 고침 뒤(OS 다크)", {
        mode: "light",
      })

      await pick(p, "시스템 설정")
      s = await expectTheme(p, "dark", "시스템 설정 고름(OS 다크)", {
        mode: "system",
      })
      must(s.stored === null, `시스템 설정 고름: 저장 ${s.stored}(기대 없음)`)
      await expectIcon(p, "system", "시스템 설정 고름")
      await p.emulateMedia({ colorScheme: "light" })
      await p.waitForFunction(
        () => document.documentElement.dataset.theme === "light"
      )
      await expectTheme(p, "light", "시스템 설정 · OS 라이트로")
    },
    { scheme: "light" }
  )
  await t(
    "다른 탭 — 한 탭에서 다크를 고르면 다른 탭도 다크",
    async (p, ctx) => {
      await openShell(p)
      const other = await ctx.newPage()
      await openShell(other, "/admins")
      await expectTheme(other, "light", "다른 탭 처음")
      await pick(p, "다크")
      await other.waitForFunction(
        () => document.documentElement.dataset.theme === "dark"
      )
      await expectTheme(other, "dark", "다른 탭", { mode: "dark" })
      await expectIcon(other, "dark", "다른 탭")
    },
    { scheme: "light" }
  )

  // ── 5. 저장소 막힘(이 키만) ──
  await t(
    "저장소 막힘 — 오류 없이 시스템 · 고르면 이 탭은 바뀜 · 새로 고치면 시스템",
    async (p) => {
      await openShell(p)
      await expectTheme(p, "dark", "처음(OS 다크)", { mode: "system" })
      await pick(p, "라이트")
      await expectTheme(p, "light", "라이트 고름", { mode: "light" })
      must(
        (await checked(p)) === "라이트",
        "라이트 고름: 메뉴 체크가 라이트가 아니다"
      )
      await p.reload({ waitUntil: "load" })
      await shellReady(p)
      await expectTheme(p, "dark", "새로 고침 뒤(기억 못 함 — 시스템)", {
        mode: "system",
      })
    },
    {
      scheme: "dark",
      init: () => {
        const block = (orig) =>
          function (key, ...rest) {
            if (key === "admin-theme")
              throw new DOMException("막힘", "SecurityError")
            return orig.call(this, key, ...rest)
          }
        Storage.prototype.getItem = block(Storage.prototype.getItem)
        Storage.prototype.setItem = block(Storage.prototype.setItem)
        Storage.prototype.removeItem = block(Storage.prototype.removeItem)
      },
    }
  )
} catch (e) {
  results.push({ ok: false, name: "실행 오류", detail: first(e) })
} finally {
  await browser.close()
  await server.stop()
}

const bad = results.filter((r) => !r.ok)
for (const r of results)
  console[r.ok ? "log" : "error"](
    `${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : ` — ${r.detail}`}`
  )
if (bad.length) {
  console.error(`화면 모드 게이트 실패 ${bad.length}/${results.length}`)
  process.exit(1)
}
console.log(`화면 모드 게이트 통과 — ${results.length}줄`)
