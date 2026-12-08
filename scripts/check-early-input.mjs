// 스크립트가 붙기 전 입력 게이트(W7 점검 14) — 웹킷으로 잰다. 개발 서버가 아니라 `pnpm build` 결과(next start)를 연다
//   제어 입력(value={상태})은 스크립트가 붙은 뒤 렌더에서 DOM 값을 빈 상태로 덮는다. 웹킷은 load 직후 입력이 그 틈에 자주 걸렸다(이메일 3/4 · 4/6 — 크롬 · 파이어폭스 0).
//   1. load → 곧바로 입력 → 붙은 뒤 두 칸이 그대로(지시문의 재현 순서 · 8회 · 타이밍에 달림)
//   2. 스크립트를 붙잡고 입력 · 체크 → 풀기 → 값 · 체크 그대로 → 제출하면 그 값으로 POST(타이밍에 달리지 않는 줄 — 응답은 가짜 401 · 로그인 시도 기록 없음)
//   3. 스크립트를 붙잡고 제출을 누름 → 쪽을 다시 불러오지 않음(from · 값 그대로)
//   4. 붙은 뒤 브라우저 자동 완성(값 추적을 거치지 않고 값 + input 이벤트) → 제출 POST에 그 값
//   5. /invite#token= — 폼은 스크립트가 붙은 뒤에만 그려진다(먼저 적을 칸 없음) · 붙은 뒤 적은 값 그대로
// 사용: `pnpm build` 뒤 `pnpm check:early-input`. 브라우저가 없으면 `pnpm exec playwright install webkit`. 판정은 종료 코드(0 통과 · 1 실패)
import { webkit } from "playwright"

import { startServer } from "./lib/server.mjs"

const EMAIL = 'input[type="email"]'
const PW = 'input[type="password"]'
const TRIES = 8
const JS = /\/_next\/static\/.*\.js(\?.*)?$/
const typedEmail = "dummy@example.invalid"
const typedPw = "dummy-pass-1234"
const failures = []
const first = (e) => String(e?.message ?? e).split("\n")[0]

const hydrated = (page, sel) =>
  page.waitForFunction(
    (s) => {
      const el = document.querySelector(s)
      return !!el && Object.keys(el).some((k) => k.startsWith("__react"))
    },
    sel,
    { timeout: 30000 }
  )

/** 앱 스크립트를 붙잡은 쪽 — release()를 부르기 전까지 수화하지 않는다 */
async function heldPage(browser, url) {
  const ctx = await browser.newContext({ locale: "ko-KR" })
  const page = await ctx.newPage()
  let release
  const gate = new Promise((r) => (release = r))
  await page.route(JS, async (r) => {
    await gate
    await r.continue()
  })
  await page.goto(url, { waitUntil: "commit" })
  return { ctx, page, release }
}

/** 로그인 POST를 가짜 401로 받아 본문을 돌려준다 — 시도 기록을 남기지 않는다 */
async function catchLogin(page) {
  const seen = []
  await page.route("**/api/admin/session", async (r) => {
    if (r.request().method() !== "POST") return r.continue()
    seen.push(r.request().postDataJSON())
    await r.fulfill({
      status: 401,
      contentType: "application/problem+json",
      body: JSON.stringify({
        type: "about:blank",
        title: "가짜",
        status: 401,
        code: "INVALID_CREDENTIALS",
        remaining: 4,
      }),
    })
  })
  return seen
}

const submitLogin = (page) =>
  page.locator('form button[type="submit"]').first().click()

const server = await startServer("early-input", { start: true })
const BASE = server.base
const browser = await webkit.launch()
try {
  // 1. load 직후 입력
  let wiped = 0
  for (let i = 0; i < TRIES; i++) {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/login`, { waitUntil: "load" })
    await page.fill(EMAIL, typedEmail)
    await page.fill(PW, typedPw)
    await hydrated(page, EMAIL)
    await page.waitForTimeout(400)
    if (
      (await page.inputValue(EMAIL)) !== typedEmail ||
      (await page.inputValue(PW)) !== typedPw
    )
      wiped++
    await ctx.close()
  }
  if (wiped) failures.push(`load 직후 입력: 값이 지워짐 ${wiped}/${TRIES}회`)

  // 2. 붙잡고 입력 → 값 · 체크 → 제출 POST
  {
    const { ctx, page, release } = await heldPage(browser, `${BASE}/login`)
    const seen = await catchLogin(page)
    await page.waitForSelector(EMAIL)
    await page.fill(EMAIL, typedEmail)
    await page.fill(PW, typedPw)
    await page.locator('input[type="checkbox"]').first().check({ force: true })
    release()
    await hydrated(page, EMAIL)
    await page.waitForTimeout(600)
    const got = [await page.inputValue(EMAIL), await page.inputValue(PW)]
    if (got[0] !== typedEmail || got[1] !== typedPw)
      failures.push(`붙기 전 입력: 붙은 뒤 값 「${got[0]}」 · 「${got[1]}」`)
    await submitLogin(page)
    await page.locator('[role="alert"]').first().waitFor({ timeout: 10000 })
    if (
      seen[0]?.email !== typedEmail ||
      seen[0]?.password !== typedPw ||
      seen[0]?.remember !== true
    )
      failures.push(
        `붙기 전 입력: 제출 POST ${seen.length}건 · 이메일 「${seen[0]?.email}」 · 로그인 유지 ${seen[0]?.remember}`
      )
    await ctx.close()
  }

  // 3. 붙잡고 제출 → 쪽을 다시 불러오지 않음
  {
    const url = `${BASE}/login?from=%2Forders`
    const { ctx, page, release } = await heldPage(browser, url)
    await page.waitForSelector(EMAIL)
    await page.fill(EMAIL, typedEmail)
    await page.fill(PW, typedPw)
    // 다시 불러오면 이 표시가 사라진다(수화 때 Next의 replaceState도 「이동」으로 세지 않게)
    await page.evaluate(() => {
      window.__sameDocument = true
    })
    // 붙잡은 동안 웹킷은 그리기가 멈춰 「안정」 검사가 끝나지 않는다 — 누르기만
    await page
      .locator('form button[type="submit"]')
      .first()
      .click({ force: true })
    await page.waitForTimeout(500)
    release()
    await hydrated(page, EMAIL)
    await page.waitForTimeout(600)
    if (!(await page.evaluate(() => window.__sameDocument === true)))
      failures.push(`붙기 전 제출: 쪽을 다시 불러옴(${page.url()})`)
    if (page.url() !== url) failures.push(`붙기 전 제출: 주소 ${page.url()}`)
    if ((await page.inputValue(EMAIL)) !== typedEmail)
      failures.push(`붙기 전 제출: 이메일이 지워짐`)
    await ctx.close()
  }

  // 4. 붙은 뒤 자동 완성
  {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    const page = await ctx.newPage()
    const seen = await catchLogin(page)
    await page.goto(`${BASE}/login`, { waitUntil: "load" })
    await hydrated(page, EMAIL)
    await page.waitForTimeout(300)
    await page.evaluate(
      ([e, p, EM, PS]) => {
        const set = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value"
        ).set
        for (const [sel, v] of [
          [EM, e],
          [PS, p],
        ]) {
          const el = document.querySelector(sel)
          set.call(el, v)
          el.dispatchEvent(new Event("input", { bubbles: true }))
        }
      },
      [typedEmail, typedPw, EMAIL, PW]
    )
    await submitLogin(page)
    await page.locator('[role="alert"]').first().waitFor({ timeout: 10000 })
    if (seen[0]?.email !== typedEmail || seen[0]?.password !== typedPw)
      failures.push(
        `붙은 뒤 자동 완성: 제출 POST ${seen.length}건 · 이메일 「${seen[0]?.email}」`
      )
    await ctx.close()
  }

  // 5. /invite — 먼저 적을 칸이 없다
  {
    const { ctx, page, release } = await heldPage(
      browser,
      `${BASE}/invite#token=dummy`
    )
    await page.waitForSelector("h1")
    const early = await page.locator(PW).count()
    if (early)
      failures.push(
        `/invite: 스크립트 전에 입력 칸 ${early}개 — 이 게이트에 더해 잰다`
      )
    release()
    await page.locator(PW).first().waitFor({ timeout: 30000 })
    await page.locator(PW).first().fill(typedPw)
    await page.waitForTimeout(400)
    if ((await page.locator(PW).first().inputValue()) !== typedPw)
      failures.push(`/invite: 붙은 뒤 적은 값이 지워짐`)
    await ctx.close()
  }
} catch (e) {
  failures.push(`실행 오류: ${first(e)}`)
} finally {
  await browser.close()
  await server.stop()
}

if (failures.length) {
  console.error(
    `스크립트 전 입력 게이트 실패 ${failures.length}건(웹킷)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `스크립트 전 입력 게이트 통과(웹킷) — load 직후 입력 ${TRIES}회 · 붙기 전 입력 → 값 · 체크 · 제출 POST · 붙기 전 제출에 다시 불러오지 않음 · 붙은 뒤 자동 완성 · /invite는 먼저 적을 칸 없음`
)
