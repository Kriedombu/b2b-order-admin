// 레이아웃 게이트 — 어드민 셸(사이드바 · 서랍 · 고정 상단바)이 폭마다 제 모양인지 수치로 막는다(사용자 웹 scripts/check-layout.mjs 꼴을 셸에 맞춤).
//   1. 화면 × 검토 상태 × 360 · 768 · 1024 · 1280 — 응답이 기대값(200 · 404 예시)이고 다른 곳으로 가지 않았다 · 브라우저 오류 0 ·
//      쪽 가로 넘침 0(WCAG 1.4.10 — 넓은 표는 자기 그릇 안에서 스크롤하므로 쪽은 넘치지 않아야 한다)
//      셸 화면은 더해: ≥ 768 사이드바 보임 · 메뉴 단추 숨김 / < 768 반대 · 사이드바 지금 위치(aria-current="page") 정확히 1개이고
//      그 화면의 메뉴(scripts/lib/paths.mjs current — 상세는 「목록」) · 1280에서 본문 폭 ≥ 960(데스크톱에 좁은 한 줄이면 실패)
//   2. 서랍(360) — 메뉴 링크마다 누르면 같은 문서 안에서 옮기고(next/link) 서랍이 닫히며, 다시 열면 그 링크만 aria-current="page"
//      (서랍 · 사이드바 둘 다). 접힌 묶음 안 링크는 묶음을 펼쳐 누른다. 셸 밖으로 나가는 링크(「운영 설정」 → 셸 밖 404 예시)는 건너뛴다
//   3. 접기(1280) — 256 → 72 → 새로고침해도 72(쿠키 adminnav=rail) → 펼치기 256(쿠키 open). 전환 중 프레임마다 보이는 메뉴 이름이 1줄
//      (판 폭이 따라 줄면 한글이 음절마다 줄을 바꿔 세로로 선다 — 시안 S6 피드백). 중간 폭 프레임이 하나도 없으면 전환을 못 잰 것 — 실패
//   4. 고정 상단바(data-slot=topbar) — 360 · 1280에서 내린 뒤 top 0 · Tab 40번 · Shift+Tab 40번 동안 초점 요소가 상단바 밑에 통째로
//      숨지 않는다(SC 2.4.11 — 가로로 겹칠 때만) · 200% 확대(1280 × 900 → 640 × 450)에서 내린 뒤 top 0 · 상단바 높이 ≤ 화면 높이의 20%
//   5. 숫자 칸 — 표마다 몸통 칸이 모두 숫자(1,234원 · 12% 꼴 — 날짜는 아님)인 열: 칸 글자 오른쪽 끝 = 칸 안쪽 오른쪽(±2px) · tabular-nums ·
//      머리 칸도 오른쪽 정렬. 숫자 열을 하나도 못 찾으면 실패(검사가 헛돌지 않게)
//   6. 고르기 칸(data-slot=select-trigger) — 글자(자리글 · 고른 값)의 위아래 여백 차이 ≤ 1px(시안 S6 피드백 「글자가 위로 붙는다」)
//   8. 단추 · 단추 링크(6차 #27 — 화면 × 상태 × 폭마다): 테두리 있는 맨 a(.button 아님 · 높이 ≥ 28 · nav 안 길 찾기 칩은 뺌) 0 · 한 줄에 이웃한 단추 · 단추 링크 높이가 같다
//   7. 상품 사진 구역(1.4.0) — 빈 · 올리는 중 · 실패 · 5장 · 409(scripts/lib/photo-states.mjs) × 360 · 1280: 넘침 0 · 단추가 구역 안 · 높이 ≥ 24 · 겹침 0 · 같은 동작은 같은 자리
// 사용: `pnpm check:layout` — 개발 서버를 빈 포트에 띄우고 끝에 끈다(scripts/lib/server.mjs). SCREENS=/,/items 로 화면을 좁힌다
// 판정은 종료 코드(0 통과 · 1 실패). 실패는 「어디 — 무엇」 한 줄씩
import { chromium } from "playwright"

import { isDevNoise } from "./lib/dev-noise.mjs"
import { newContext, sessionCookie } from "./lib/login.mjs"
import { OUTSIDE_SHELL, screens, targets } from "./lib/paths.mjs"
import { PHOTO_STATES } from "./lib/photo-states.mjs"
import { startServer } from "./lib/server.mjs"

const WIDTHS = [360, 768, 1024, 1280]
const DESKTOP_MIN_MAIN = 960
const RAIL = { open: 256, rail: 72 }
const ZOOM_MAX_RATIO = 0.2
const FOCUS_STEPS = 40
const CONCURRENCY = Number(process.env.LAYOUT_CONCURRENCY ?? 3)
const SIDE = 'aside[data-slot="side-nav"]'
const TOPBAR = '[data-slot="topbar"]'
const MENU_NAV = 'nav[aria-label="주 메뉴"]'

const failures = []
const fail = (m) => failures.push(m)
const first = (e) => String(e?.message ?? e).split("\n")[0]
const stats = {
  pages: 0,
  drawer: 0,
  rail: 0,
  sticky: 0,
  focus: 0,
  zoom: 0,
  photos: 0,
}
const numericCols = new Set()
let selects = 0

/** 화면 하나 열기 — 오류 수집(pageerror · console.error — 404 예시의 자기 응답 「Failed to load resource」는 뺀다) */
async function open(browser, t, viewport, extra = {}) {
  const ctx = await newContext(browser, BASE, {
    guest: t.guest,
    as: t.as,
    viewport,
    ...extra,
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.setDefaultNavigationTimeout(60000)
  const errors = []
  page.on("pageerror", (e) => !isDevNoise(e.message) && errors.push(first(e)))
  page.on("console", (m) => {
    if (m.type() !== "error") return
    if (t.expect !== 200 && /Failed to load resource/.test(m.text())) return
    errors.push(m.text().split("\n")[0])
  })
  const res = await page.goto(BASE + (t.url ?? t.path), { waitUntil: "load" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(250)
  return { ctx, page, res, errors, close: () => ctx.close() }
}

async function pool(items, n, fn) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.max(1, n) }, async () => {
      while (next < items.length) await fn(items[next++])
    })
  )
}

// ── 1. 화면 × 상태 × 폭 ───────────────────────────────────────
async function checkPage(browser, t, width) {
  const at = `${t.url} @ ${width}px`
  const o = await open(browser, t, { width, height: 900 })
  try {
    const status = o.res?.status() ?? 0
    if (status !== t.expect) fail(`${at}: 응답 ${status}(기대 ${t.expect})`)
    const landed = new URL(o.page.url()).pathname
    if (landed !== t.path) fail(`${at}: ${landed}로 옮겨 갔다(기대 ${t.path})`)
    const m = await o.page.evaluate(
      ({ SIDE, MENU_NAV }) => {
        const shown = (el) => {
          if (!el) return false
          const s = getComputedStyle(el)
          const r = el.getBoundingClientRect()
          return (
            s.display !== "none" && s.visibility !== "hidden" && r.width > 0
          )
        }
        const side = document.querySelector(SIDE)
        const menuBtn = [...document.querySelectorAll("button")].find(
          (b) => b.getAttribute("aria-label") === "메뉴 열기"
        )
        const main = document.querySelector("main")
        const cs = main && getComputedStyle(main)
        const current = side
          ? [...side.querySelectorAll(`${MENU_NAV} [aria-current="page"]`)].map(
              (a) => a.textContent.trim()
            )
          : null
        // 8. 단추 · 단추 링크 높이(6차 #27) — 단추 꼴 링크는 단추와 같은 크기 규칙(buttonVariants — .button)으로 만든다.
        //   ① 테두리가 있고 높이 ≥ 28인 맨 a(.button 아님) = 손으로 쓴 단추 꼴 링크 ② 한 줄에 이웃한(세로 가운데 ±4 · 가로 틈 ≤ 48) 단추 · 단추 링크 높이가 같다(±0.5)
        const bordered = (el) => {
          const s = getComputedStyle(el)
          return (
            parseFloat(s.borderTopWidth) > 0 &&
            parseFloat(s.borderBottomWidth) > 0 &&
            parseFloat(s.borderLeftWidth) > 0 &&
            parseFloat(s.borderRightWidth) > 0
          )
        }
        // nav 안 링크(쪽 넘김 · 통계 단위 고르기 — 지금 위치를 고르는 길 찾기 칩)는 단추가 아니라 뺀다
        const handLinks = [...document.querySelectorAll("main a")]
          .filter(
            (a) =>
              shown(a) && !a.classList.contains("button") && !a.closest("nav")
          )
          .filter((a) => a.getBoundingClientRect().height >= 28 && bordered(a))
          .map((a) => a.textContent.trim().slice(0, 30))
        const btns = [...document.querySelectorAll("main .button")]
          .filter(shown)
          .map((el) => ({
            r: el.getBoundingClientRect(),
            name: (
              el.getAttribute("aria-label") ?? el.textContent.trim()
            ).slice(0, 24),
            link: el.tagName === "A",
          }))
        const rowPairs = []
        for (let i = 0; i < btns.length; i++)
          for (let j = i + 1; j < btns.length; j++) {
            const a = btns[i].r
            const b = btns[j].r
            const cy = (x) => x.top + x.height / 2
            const gap = Math.max(b.left - a.right, a.left - b.right)
            if (
              Math.abs(cy(a) - cy(b)) <= 4 &&
              gap <= 48 &&
              Math.abs(a.height - b.height) > 0.5
            )
              rowPairs.push(
                `「${btns[i].name}」${Math.round(a.height)}${btns[i].link ? "(링크)" : ""} ↔ 「${btns[j].name}」${Math.round(b.height)}${btns[j].link ? "(링크)" : ""}`
              )
          }
        return {
          handLinks,
          rowPairs,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          side: shown(side),
          hasSide: !!side,
          menuBtn: shown(menuBtn),
          current,
          mainWidth: main
            ? Math.round(
                main.clientWidth -
                  parseFloat(cs.paddingLeft) -
                  parseFloat(cs.paddingRight)
              )
            : null,
        }
      },
      { SIDE, MENU_NAV }
    )
    if (o.errors.length)
      fail(`${at}: 브라우저 오류 ${o.errors.length}건 — ${o.errors[0]}`)
    if (m.overflow > 0) fail(`${at}: 쪽 가로 넘침 ${m.overflow}px`)
    for (const x of m.handLinks)
      fail(
        `${at}: 손으로 쓴 단추 꼴 링크 「${x}」 — ButtonLink · NewTabLink(buttonVariants)로`
      )
    for (const x of m.rowPairs)
      fail(`${at}: 한 줄 단추 · 단추 링크 높이 다름 — ${x}`)
    if (t.shell) {
      if (!m.hasSide) fail(`${at}: 사이드바(${SIDE})가 없다`)
      if (width >= 768) {
        if (!m.side) fail(`${at}: 사이드바가 보이지 않는다(≥ 768)`)
        if (m.menuBtn) fail(`${at}: 메뉴 단추가 보인다(≥ 768이면 숨김)`)
        const c = m.current ?? []
        const want = t.current === null ? [] : [t.current]
        if (c.length !== want.length || c[0] !== want[0])
          fail(
            `${at}: 사이드바 지금 위치(aria-current="page") ${c.length}개${c.length ? `(${c.join(" · ")})` : ""} — ${want.length ? `「${want[0]}」 하나여야` : "없어야(메뉴에 없는 화면)"}`
          )
      } else {
        if (m.side) fail(`${at}: 사이드바가 보인다(< 768이면 서랍)`)
        if (!m.menuBtn) fail(`${at}: 메뉴 단추가 보이지 않는다(< 768)`)
      }
      if (width === 1280 && (m.mainWidth ?? 0) < DESKTOP_MIN_MAIN)
        fail(
          `${at}: 본문 폭 ${m.mainWidth}px < ${DESKTOP_MIN_MAIN}px — 데스크톱에서 좁다`
        )
    }
    stats.pages++
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 2. 서랍(360) ─────────────────────────────────────────────
async function checkDrawer(browser) {
  const at = `/ @ 360px 서랍`
  const o = await open(
    browser,
    { path: "/", expect: 200 },
    {
      width: 360,
      height: 800,
    }
  )
  const { page } = o
  try {
    const trigger = page.getByRole("button", { name: "메뉴 열기" })
    const dialog = page.getByRole("dialog", { name: "메뉴" })
    const openDrawer = async () => {
      await trigger.click()
      await dialog.waitFor({ state: "visible", timeout: 5000 })
      await page.waitForTimeout(300)
    }
    await openDrawer()
    const links = await dialog
      .locator(`${MENU_NAV} a[href]`)
      .evaluateAll((as) =>
        as.map((a) => ({
          href: a.getAttribute("href"),
          label: a.textContent.trim(),
        }))
      )
    if (!links.length) return fail(`${at}: 서랍 안 주 메뉴에 링크가 없다`)
    const here = new URL(page.url()).pathname
    const start = Math.max(
      0,
      links.findIndex((l) => l.href !== here)
    )
    const order = [...links.slice(start), ...links.slice(0, start)]
    const currentIn = (sel) =>
      page
        .locator(`${sel} ${MENU_NAV} a[aria-current="page"]`)
        .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    for (const l of order) {
      if (OUTSIDE_SHELL.includes(l.href)) continue
      if (new URL(page.url()).pathname === l.href) continue
      const link = dialog.locator(`${MENU_NAV} a[href="${l.href}"]`).first()
      if (!(await link.isVisible())) {
        // 접힌 묶음 안 — 묶음 단추를 눌러 펼친다
        await link
          .locator(
            "xpath=ancestor::*[@data-slot='disclosure'][1]//*[@data-slot='disclosure-trigger']"
          )
          .first()
          .click()
        await link.waitFor({ state: "visible", timeout: 3000 })
      }
      await page.evaluate(() => (window.__layoutMark = true))
      await link.click()
      await page.waitForURL((u) => u.pathname === l.href, {
        timeout: 15000,
        waitUntil: "commit",
      })
      await page.waitForLoadState("load")
      const same = await page
        .evaluate(() => window.__layoutMark === true)
        .catch(() => false)
      if (!same) {
        fail(
          `${at}: 「${l.label}」(${l.href})이 쪽을 새로 불러왔다 — next/link가 아니거나 없는 페이지`
        )
        return
      }
      const closed = await dialog
        .waitFor({ state: "hidden", timeout: 3000 })
        .then(() => true)
        .catch(() => false)
      if (!closed) {
        fail(
          `${at}: 「${l.label}」(${l.href})를 눌러 옮겼는데 서랍이 열린 채다`
        )
        return
      }
      await openDrawer()
      for (const [name, sel] of [
        ["서랍", '[role="dialog"]'],
        ["사이드바", SIDE],
      ]) {
        const c = await currentIn(sel)
        if (c.length !== 1 || c[0] !== l.href)
          fail(
            `${at}: 「${l.label}」로 옮긴 뒤 ${name}의 aria-current="page" ${c.length}개${c.length ? `(${c.join(", ")})` : ""} — ${l.href} 하나여야`
          )
      }
      stats.drawer++
    }
    if (!stats.drawer) fail(`${at}: 눌러 본 링크가 없다`)
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 3. 접기 · 펼치기(1280) ────────────────────────────────────
const FRAME_RECORDER = `(() => {
  window.__frames = []
  const t0 = performance.now()
  const aside = document.querySelector(${JSON.stringify(SIDE)})
  const lines = () => {
    let worst = 0, worstText = ""
    const walker = document.createTreeWalker(aside, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent.trim()
      if (!text || n.parentElement.closest(".sr-only")) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
      if (tops.size > worst) { worst = tops.size; worstText = text }
    }
    return [worst, worstText]
  }
  const tick = () => {
    const [worst, text] = lines()
    window.__frames.push({ w: Math.round(aside.getBoundingClientRect().width), lines: worst, text })
    if (performance.now() - t0 < 600) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()`

async function checkRail(browser) {
  // 접기 전환을 재는 화면 — 표가 있는 목록(견본 /items가 없으면 플랫폼 /admins)
  const at = `/admins @ 1280px 접기`
  const o = await open(
    browser,
    { path: "/admins", expect: 200 },
    {
      width: 1280,
      height: 900,
    }
  )
  const { page, ctx } = o
  try {
    const width = () =>
      page.evaluate(
        (s) =>
          Math.round(document.querySelector(s).getBoundingClientRect().width),
        SIDE
      )
    const cookie = async () =>
      (await ctx.cookies()).find((c) => c.name === "adminnav")?.value
    const w0 = await width()
    if (w0 !== RAIL.open)
      fail(`${at}: 처음 사이드바 폭 ${w0}px(기대 ${RAIL.open})`)
    const run = async (button, to) => {
      await page.evaluate(FRAME_RECORDER)
      await page.getByRole("button", { name: button }).click()
      await page.waitForTimeout(800)
      const frames = await page.evaluate(() => window.__frames)
      const worst = frames.reduce((a, f) => (f.lines > a.lines ? f : a), {
        lines: 0,
      })
      const mid = frames.filter((f) => f.w > RAIL.rail && f.w < RAIL.open)
      if (worst.lines > 1)
        fail(
          `${at}: 「${button}」 전환 중 메뉴 이름이 ${worst.lines}줄(폭 ${worst.w}px · 「${worst.text}」) — 1줄이어야`
        )
      if (!mid.length)
        fail(
          `${at}: 「${button}」 전환 중 중간 폭 프레임이 없다(프레임 ${frames.length} · 폭 ${[...new Set(frames.map((f) => f.w))].join("→")}) — 전환을 재지 못했다`
        )
      const w = await width()
      if (w !== to) fail(`${at}: 「${button}」 뒤 폭 ${w}px(기대 ${to})`)
      stats.rail++
    }
    await run("메뉴 접기", RAIL.rail)
    if ((await cookie()) !== "rail")
      fail(`${at}: 접은 뒤 쿠키 adminnav=${await cookie()}(기대 rail)`)
    await page.reload({ waitUntil: "load" })
    await page.waitForTimeout(300)
    const w1 = await width()
    if (w1 !== RAIL.rail)
      fail(
        `${at}: 새로고침 뒤 폭 ${w1}px — 접힘이 유지되지 않았다(기대 ${RAIL.rail})`
      )
    await run("메뉴 펼치기", RAIL.open)
    if ((await cookie()) !== "open")
      fail(`${at}: 펼친 뒤 쿠키 adminnav=${await cookie()}(기대 open)`)
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 4. 고정 상단바 ───────────────────────────────────────────
/** 내린 뒤 상단바 — 더 내릴 곳이 200px 미만이면 null(짧은 화면) */
const measureTopbar = (page) =>
  page.evaluate(async (sel) => {
    const bar = document.querySelector(sel)
    if (!bar) return { missing: true }
    const room = document.documentElement.scrollHeight - window.innerHeight
    if (room < 200) return null
    window.scrollTo({ top: Math.min(400, room), behavior: "instant" })
    await new Promise((r) => setTimeout(r, 200))
    const b = bar.getBoundingClientRect()
    return { top: b.top, height: b.height, scrollY: window.scrollY }
  }, TOPBAR)

async function checkSticky(browser, t, width) {
  const at = `${t.path} @ ${width}px 상단바`
  const o = await open(browser, t, { width, height: width < 768 ? 800 : 900 })
  try {
    const m = await measureTopbar(o.page)
    if (m?.missing) return fail(`${at}: 상단바(${TOPBAR})가 없다`)
    if (!m) return
    stats.sticky++
    if (Math.abs(m.top) > 1)
      fail(
        `${at}: ${m.scrollY}px 내린 뒤 상단바가 화면 위에 없다(top ${Math.round(m.top)}px) — sticky top-0`
      )
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

async function checkFocus(browser, t, width) {
  const at = `${t.path} @ ${width}px 초점 · 상단바`
  const o = await open(browser, t, { width, height: width < 768 ? 800 : 900 })
  const { page } = o
  try {
    const hidden = []
    let seen = 0
    for (const key of [
      ...Array(FOCUS_STEPS).fill("Tab"),
      ...Array(FOCUS_STEPS).fill("Shift+Tab"),
    ]) {
      await page.keyboard.press(key)
      const r = await page.evaluate((sel) => {
        const el = document.activeElement
        const bar = document.querySelector(sel)
        if (!el || el === document.body || !bar || bar.contains(el)) return null
        for (let n = el; n && n !== document.body; n = n.parentElement)
          if (
            getComputedStyle(n).position === "fixed" ||
            n.matches("[role=dialog],[role=alertdialog]")
          )
            return null
        const h = bar.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        if (!b.width && !b.height) return null
        const name = (
          el.getAttribute("aria-label") ||
          el.textContent ||
          el.tagName
        )
          .trim()
          .slice(0, 24)
        // 가로로 겹치지 않으면(사이드바 안 — 상단바는 본문 칸 위에만) 가릴 수 없다
        if (b.right <= h.left || b.left >= h.right)
          return { hidden: false, name }
        const top = Math.max(b.top, h.bottom)
        const bottom = Math.min(b.bottom, window.innerHeight)
        return { hidden: bottom <= top && b.bottom > h.top - 1, name }
      }, TOPBAR)
      if (!r) continue
      seen++
      if (r.hidden) hidden.push(`${key} → 「${r.name}」`)
    }
    if (!seen) fail(`${at}: Tab으로 닿은 본문 요소가 없다`)
    if (hidden.length)
      fail(
        `${at}: 초점 요소가 상단바 밑에 숨었다 ${hidden.length}번(SC 2.4.11) — ${hidden.slice(0, 3).join(" · ")}`
      )
    stats.focus++
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

async function checkZoom(browser, t) {
  const at = `${t.path} @ 200%(640 × 450)`
  const o = await open(browser, t, { width: 640, height: 450 })
  try {
    const m = await measureTopbar(o.page)
    if (m?.missing) return fail(`${at}: 상단바(${TOPBAR})가 없다`)
    if (!m) return
    stats.zoom++
    if (Math.abs(m.top) > 1)
      fail(`${at}: 내린 뒤 상단바가 화면 위에 없다(top ${Math.round(m.top)}px)`)
    if (m.height > 450 * ZOOM_MAX_RATIO)
      fail(
        `${at}: 상단바 ${Math.round(m.height)}px = 화면 높이의 ${Math.round((m.height / 450) * 100)}% > ${ZOOM_MAX_RATIO * 100}%`
      )
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 5. 숫자 칸 ──────────────────────────────────────────────
async function checkNumeric(browser, t, width) {
  const at = `${t.url} @ ${width}px 숫자 칸`
  const o = await open(browser, t, { width, height: 900 })
  try {
    const r = await o.page.evaluate(() => {
      const NUM = /^[-+−]?\d[\d,]*(\.\d+)?\s*(원|%|건|개|명|만|만 원)?$/
      const textRect = (el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const rects = [...range.getClientRects()].filter((x) => x.width > 0)
        return rects.length
          ? { right: Math.max(...rects.map((x) => x.right)) }
          : null
      }
      const innerRight = (el) => {
        const cs = getComputedStyle(el)
        return (
          el.getBoundingClientRect().right -
          parseFloat(cs.paddingRight) -
          parseFloat(cs.borderRightWidth)
        )
      }
      const deepest = (el) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let n = walker.nextNode(); n; n = walker.nextNode())
          if (n.textContent.trim()) return n.parentElement
        return el
      }
      const out = []
      document.querySelectorAll("table").forEach((table, ti) => {
        const heads = [...table.querySelectorAll("thead th")]
        const rows = [...table.querySelectorAll("tbody tr")]
        heads.forEach((th, ci) => {
          const cells = rows
            .map((tr) => tr.children[ci])
            .filter((c) => c && c.textContent.trim())
          if (cells.length < 2) return
          if (!cells.every((c) => NUM.test(c.textContent.trim()))) return
          const name = `${table.getAttribute("aria-label") ?? `표 ${ti + 1}`} · ${th.textContent.trim()}`
          const bad = []
          for (const c of cells) {
            const tr = textRect(c)
            const gap = tr ? innerRight(c) - tr.right : 0
            if (Math.abs(gap) > 2) {
              bad.push(
                `「${c.textContent.trim()}」 오른쪽 끝에서 ${Math.round(gap)}px 떨어짐(오른쪽 정렬 아님)`
              )
              break
            }
            const fv = getComputedStyle(deepest(c)).fontVariantNumeric
            if (!/tabular-nums/.test(fv)) {
              bad.push(
                `「${c.textContent.trim()}」 font-variant-numeric ${fv}(tabular-nums 아님)`
              )
              break
            }
          }
          const hr = textRect(th)
          const hgap = hr ? innerRight(th) - hr.right : 0
          if (Math.abs(hgap) > 2)
            bad.push(`머리 칸이 오른쪽 끝에서 ${Math.round(hgap)}px 떨어짐`)
          out.push({ name, bad })
        })
      })
      return out
    })
    for (const c of r) {
      numericCols.add(c.name)
      for (const b of c.bad) fail(`${at}: ${c.name} — ${b}`)
    }
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 6. 고르기 칸 글자 세로 가운데 ─────────────────────────────
const SELECT_GAP = `(() => [...document.querySelectorAll('[data-slot="select-trigger"]')].map((t) => {
  const v = t.querySelector('[data-slot="select-value"]') ?? t
  const range = document.createRange()
  range.selectNodeContents(v)
  const rects = [...range.getClientRects()].filter((x) => x.width > 0)
  const b = t.getBoundingClientRect()
  const cs = getComputedStyle(t)
  const name = (document.getElementById(t.getAttribute("aria-labelledby")?.split(" ").at(-1) ?? "")?.textContent ?? t.id).trim()
  if (!rects.length) return { name, text: "", diff: null }
  const top = Math.min(...rects.map((x) => x.top)), bottom = Math.max(...rects.map((x) => x.bottom))
  const up = top - (b.top + parseFloat(cs.borderTopWidth))
  const down = b.bottom - parseFloat(cs.borderBottomWidth) - bottom
  return { name, text: v.textContent.trim(), up, down, diff: Math.abs(up - down) }
}))()`

async function checkSelect(browser, width) {
  const t = { path: "/products/new", url: "/products/new", expect: 200 }
  const at = `${t.path} @ ${width}px 고르기 칸`
  const o = await open(browser, t, { width, height: 900 })
  const { page } = o
  try {
    const judge = (list, when) => {
      if (!list.length)
        fail(`${at}: 고르기 칸(data-slot=select-trigger)이 없다`)
      for (const s of list) {
        selects++
        if (s.diff === null) fail(`${at}: 「${s.name}」(${when}) 글자가 없다`)
        else if (s.diff > 1)
          fail(
            `${at}: 「${s.name}」(${when} 「${s.text}」) 글자 위 ${s.up.toFixed(1)} · 아래 ${s.down.toFixed(1)}px — 세로 가운데가 아니다(차이 ≤ 1)`
          )
      }
    }
    judge(await page.evaluate(SELECT_GAP), "자리글")
    // 고른 값 — 첫 칸을 열어 첫 보기를 고른다
    const trigger = page.locator('[data-slot="select-trigger"]').first()
    await trigger.click()
    await page.getByRole("option").first().click()
    await page.waitForTimeout(200)
    judge((await page.evaluate(SELECT_GAP)).slice(0, 1), "고른 값")
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// 값이 많은 거르기(감사 기록 작업) — 판이 화면 안 · 판 안에서 내려 끝 값까지 닿는다(부품의 max-height는 판에만 걸린다)
async function checkLongFilter(browser, width) {
  const t = { path: "/audit", url: "/audit", expect: 200 }
  const at = `${t.path} @ ${width}px 값이 많은 거르기`
  const height = width < 768 ? 800 : 900
  const o = await open(browser, t, { width, height })
  const { page } = o
  try {
    await page
      .getByRole("button", { name: /^작업(?!자)/ })
      .first()
      .click()
    const dialog = page.getByRole("dialog", { name: "작업 필터" })
    await dialog.waitFor()
    await page.waitForTimeout(200)
    const st = await dialog.evaluate((d) => {
      const pop = d.closest(".popover").getBoundingClientRect()
      const box = d.getBoundingClientRect()
      const last = [...d.querySelectorAll('[role="option"]')].pop()
      d.scrollTop = d.scrollHeight
      const r = last.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2
      )
      return {
        scrolls: d.scrollHeight > d.clientHeight,
        popBottom: pop.bottom,
        boxBottom: box.bottom,
        reached: !!hit && last.contains(hit),
      }
    })
    if (!st.scrolls) fail(`${at}: 값이 많은데 판 안에서 내려가지 않는다`)
    if (st.popBottom > height)
      fail(`${at}: 판 아래 ${st.popBottom} > 화면 ${height}`)
    if (st.boxBottom > st.popBottom + 1)
      fail(`${at}: 글이 판 밖으로 넘친다(${st.boxBottom} > ${st.popBottom})`)
    if (!st.reached) fail(`${at}: 끝 값까지 내려도 닿지 않는다`)
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

// ── 실행 ────────────────────────────────────────────────────
// ── 7. 상품 사진 구역(1.4.0) — 빈 · 올리는 중 · 실패 · 5장 · 409 × 360 · 1280 ───────────────
//   쪽 가로 넘침 0 · 구역 안 넘침 0(scrollWidth ≤ clientWidth) · 구역 안 단추가 구역 밖으로 나가지 않는다 · 단추 높이 ≥ 24(SC 2.5.8) · 서로 겹치지 않는다
//   · 줄마다 같은 동작 단추가 같은 가로 자리(1280 · ±1px — 기준 ⑤ 「같은 동작은 같은 자리」 — 대표인 줄의 「대표로」 빈 칸도)
//   · 「대표」 표시는 하나 · 상태가 정한 줄(cover — 1.5.0 대표는 순서와 따로)
async function checkPhotos(browser, s, width) {
  const at = `사진 ${s.label}(${s.path}) @ ${width}px`
  const o = await open(
    browser,
    { path: s.path.split("?")[0], url: s.path, expect: 200 },
    { width, height: 900 }
  )
  try {
    await s.run(o.page)
    const m = await o.page.evaluate(() => {
      const region = [...document.querySelectorAll('[role="region"]')].find(
        (r) => r.querySelector("h3")?.textContent?.trim() === "이미지"
      )
      if (!region) return null
      const R = region.getBoundingClientRect()
      const btns = [...region.querySelectorAll("button")]
        .filter((b) => getComputedStyle(b).visibility !== "hidden")
        .map((b) => ({
          name: b.getAttribute("aria-label") || b.textContent.trim(),
          r: b.getBoundingClientRect(),
        }))
        .filter((b) => b.r.width > 0)
      const outside = btns
        .filter((b) => b.r.left < R.left - 1 || b.r.right > R.right + 1)
        .map((b) => b.name)
      const small = btns.filter((b) => b.r.height < 24).map((b) => b.name)
      const overlap = []
      for (let i = 0; i < btns.length; i++)
        for (let j = i + 1; j < btns.length; j++) {
          const a = btns[i].r
          const b = btns[j].r
          if (
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1
          )
            overlap.push(`${btns[i].name} ↔ ${btns[j].name}`)
        }
      // 같은 동작 단추의 가로 자리(보이지 않는 칸 포함 — 줄마다 순서가 같다)
      const cols = {}
      for (const row of region.querySelectorAll("[data-photo-key]"))
        [...row.querySelectorAll("button")].forEach((b, i) => {
          ;(cols[i] ??= []).push(Math.round(b.getBoundingClientRect().left))
        })
      const drift = Object.values(cols).some(
        (xs) => Math.max(...xs) - Math.min(...xs) > 1
      )
      // 「대표」 표시가 붙은 줄 번호(1부터)
      const rows = [...region.querySelectorAll("[data-photo-key]")]
      const coverRows = rows
        .map((row, i) =>
          [...row.querySelectorAll("span, div")].some(
            (e) => e.children.length <= 1 && e.textContent.trim() === "대표"
          )
            ? i + 1
            : 0
        )
        .filter(Boolean)
      return {
        coverRows,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        inner: region.scrollWidth - region.clientWidth,
        outside,
        small,
        overlap,
        drift,
      }
    })
    if (!m) return fail(`${at}: 「사진」 구역이 없다`)
    if (m.overflow > 0) fail(`${at}: 쪽 가로 넘침 ${m.overflow}px`)
    if (m.inner > 0) fail(`${at}: 구역 안 가로 넘침 ${m.inner}px`)
    if (m.outside.length)
      fail(`${at}: 구역 밖으로 나간 단추 — ${m.outside.join(" · ")}`)
    if (m.small.length)
      fail(`${at}: 높이 24 미만 단추 — ${m.small.join(" · ")}`)
    if (m.overlap.length)
      fail(`${at}: 겹친 단추 — ${m.overlap.slice(0, 3).join(" · ")}`)
    if (width === 1280 && m.drift)
      fail(`${at}: 줄마다 같은 동작 단추의 가로 자리가 다르다`)
    if (s.cover && m.coverRows.join() !== String(s.cover))
      fail(
        `${at}: 「대표」 표시 줄 ${m.coverRows.join(" · ") || "없음"}(${s.cover}번째여야)`
      )
    const errors = o.errors.filter((e) => !/Failed to load resource/.test(e))
    if (errors.length)
      fail(`${at}: 브라우저 오류 ${errors.length}건 — ${errors[0]}`)
    stats.photos++
  } catch (e) {
    fail(`${at}: 실행 오류 ${first(e)}`)
  } finally {
    await o.close()
  }
}

const server = await startServer("layout")
const BASE = server.base
let browser
const started = Date.now()
try {
  // 데우기 — 화면마다 한 번 불러 개발 서버가 먼저 컴파일하게(동시에 열 때 첫 컴파일을 기다리다 시간이 넘지 않게)
  const cookie = await sessionCookie(BASE)
  for (const s of screens())
    await fetch(BASE + s.path, { headers: s.guest ? {} : { cookie } }).catch(
      () => {}
    )
  browser = await chromium.launch()
  const jobs = targets().flatMap((t) => WIDTHS.map((w) => [t, w]))
  await pool(jobs, CONCURRENCY, ([t, w]) => checkPage(browser, t, w))
  const shell = screens().filter((s) => s.shell && s.expect === 200)
  if (shell.length) {
    await checkDrawer(browser)
    await checkRail(browser)
  }
  const long = shell.filter((s) => s.long)
  for (const s of long) {
    for (const w of [360, 1280]) await checkSticky(browser, s, w)
    await checkZoom(browser, s)
  }
  const focusOn = long.find((s) => s.table) ?? long[0]
  if (focusOn)
    for (const w of [360, 1280]) await checkFocus(browser, focusOn, w)
  const tables = targets().filter(
    (t) =>
      t.shell &&
      t.expect === 200 &&
      (t.table ? ["", "long"].includes(t.state) : t.path === "/" && !t.state)
  )
  for (const t of tables)
    for (const w of [360, 1280]) await checkNumeric(browser, t, w)
  if (screens().some((s) => s.path === "/products/new"))
    for (const w of [360, 1280]) await checkSelect(browser, w)
  if (screens().some((s) => s.path === "/audit"))
    for (const w of [360, 1280]) await checkLongFilter(browser, w)
  const photoStates = PHOTO_STATES.filter(
    (x) => !x.dialog && screens().some((sc) => sc.path === x.path.split("?")[0])
  )
  await pool(
    photoStates.flatMap((x) => [360, 1280].map((w) => [x, w])),
    CONCURRENCY,
    ([x, w]) => checkPhotos(browser, x, w)
  )
  if (photoStates.length && stats.photos < photoStates.length * 2)
    fail(`이미지 구역: ${stats.photos}/${photoStates.length * 2}장만 쟀다`)
  // 헛돌지 않게 — 잴 것을 하나도 못 잰 검사는 실패
  if (long.length) {
    if (stats.sticky < long.length)
      fail(
        `상단바: 내릴 만큼 긴 화면이 ${stats.sticky}/${long.length * 2}곳뿐 — 잰 곳이 모자라다`
      )
    if (!stats.zoom) fail(`200% 확대: 내릴 만큼 긴 화면이 없어 재지 못했다`)
  }
  if (tables.length && !numericCols.size)
    fail(`숫자 칸: 표에서 숫자 열을 하나도 찾지 못했다 — 검사가 헛돈다`)
} catch (e) {
  fail(`실행 오류: ${first(e)}`)
} finally {
  await browser?.close()
  await server.stop()
}

const secs = Math.round((Date.now() - started) / 1000)
if (failures.length) {
  console.error(
    `레이아웃 게이트 실패 ${failures.length}건 (${secs}초)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `레이아웃 게이트 통과 (${secs}초) — 화면 × 상태 ${targets().length} × ${WIDTHS.join("/")}px = ${stats.pages}장(응답 · 오류 0 · 넘침 0 · 사이드바/메뉴 단추 · 지금 위치 1 · 1280 본문 ≥ ${DESKTOP_MIN_MAIN}) · 서랍 링크 ${stats.drawer}(닫힘 · 그 링크만 지금 위치) · 접기 전환 ${stats.rail}(${RAIL.open} ↔ ${RAIL.rail} · 쿠키 유지 · 이름 1줄) · 상단바 ${stats.sticky}곳(top 0) · 초점 ${stats.focus}화면(Tab · Shift+Tab ${FOCUS_STEPS}번 — 가림 없음) · 200% ${stats.zoom}곳(≤ ${ZOOM_MAX_RATIO * 100}%) · 숫자 열 ${numericCols.size}(${[...numericCols].join(" · ")} — 오른쪽 · tabular-nums) · 고르기 칸 ${selects}번(위아래 차이 ≤ 1) · 이미지 구역 ${stats.photos}장(빈 · 올리는 중 · 실패 · 5장 대표 셋째 · 409 × 360/1280 — 넘침 0 · 단추 안 · ≥ 24 · 겹침 0 · 같은 자리 · 대표 표시 하나 · 그 줄)`
)
