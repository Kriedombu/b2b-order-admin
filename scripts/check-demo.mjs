// 데모 빌드 게이트(데모 전환 2026-11-17 — 백엔드 docs/데모-배포.md · lib/demo.ts) — 개발 서버를 데모 빌드 값으로 띄워(NEXT_PUBLIC_DEMO=1 ·
// 체험 관리자 admin@example.com — 견본 최고 관리자) 실제 브라우저로 잰다. 데모가 아닐 때 안 보이는 것은 흐름 게이트 「데모 아님」 줄이 잰다.
//   0. 남은 분 셈(lib/demo.ts minutesToNextHour — 서버 없이) — 10:38:20 → 22 · 10:38:00 → 22 · 10:59:30 → 1 · 10:59:59.999 → 1 · 11:00:00 → 60
//   1. 데모 띠 — 로그인 · 셸 화면 맨 위 role=note 「데모 사이트입니다 · 매시 정각에 … · N분 남음 · 메일은 보내지 않습니다」 · N = 다음 정각까지(브라우저 시계를 page.clock으로 고정 — 10:38:20 → 22 · 10:59:30 → 01 정확히)
//      · 띠 맨 위(top 0) · 폭마다 띠 높이 = --demo-h(768 아래 36 · 이상 32) · 늘 한 줄 · 말줄임 없음(768 아래 줄인 글) · 띠 글이 띠 안(잘리지 않음 — 320 · 360 · 390 · 768 · 1280 · 세 엔진) · 초대 쪽 세로 스크롤 0(375×667 — 띠만큼 넘치지 않음)
//   2. 체험 관리자 안내 — 로그인 화면에 아이디 · 비밀번호 그대로 · 「체험 계정으로 로그인」 한 번에 셸로
//   3. noindex — 메타 robots noindex · /robots.txt Disallow: / · 응답 머리글 X-Robots-Tag noindex
//   4. 가상 회사 — 사이드바 · 쪽 제목에 「대런패키징 관리」(lib/copy/shell.ts demoCompany) · 로그인 뒤 셸 화면에도 데모 띠(「데모 사이트입니다」)가 있어 데모임을 드러낸다
//   5. 체험 계정 막기(계약 1.14.0 DEMO_LOCKED — 데모 빌드 목) — 내 계정 비밀번호 구역 안내 · 바꾸기 → 구역 안 「데모에서는 이 기능을 이용할 수 없습니다」 /
//      체험 거래처(한빛물산) 정지 → 창 안 같은 글
//   7. 쇼핑몰 링크 아이콘 — 사용자 웹 「관리자 화면 보기」와 같은 lucide ExternalLink(경로 셋 · 12×12 · 글자색 · 간격 4px · aria-hidden)
//   6. 쇼핑몰 링크(NEXT_PUBLIC_DEMO_WEB_URL — 사용자 2026-11-17) — 띠 오른쪽 링크 하나 · href = 값 · 새 탭(target _blank · rel noopener noreferrer) ·
//      이름 = 보이는 글(1280 「쇼핑몰 화면 보기」 · 360 「쇼핑몰」) · 설명에 「새 탭」 · Tab 포커스 링이 띠 안에 보임 · 띠 크기 줄(세 엔진 · 폭마다)이 링크도 잰다 ·
//      값이 없으면(두 번째 서버 — 데모 빌드 · 주소 없음) 링크 없음
// 사용: `pnpm check:demo` — 개발 서버를 빈 포트에 띄우고 끝에 끈다. 판정은 종료 코드
import { chromium, firefox, webkit } from "playwright"

import { ko } from "../lib/copy/ko.ts"
import { minutesToNextHour } from "../lib/demo.ts"
import { startServer } from "./lib/server.mjs"

// 남은 분 셈(lib/demo.ts minutesToNextHour — 사용자 웹과 같은 셈 · 올림 · 최소 1) — 서버 없이 먼저 잰다
const clockCases = [
  [[10, 38, 20, 0], 22],
  [[10, 38, 0, 0], 22],
  [[10, 59, 30, 0], 1],
  [[10, 59, 59, 999], 1],
  [[11, 0, 0, 0], 60],
]
const clockBad = clockCases
  .map(([[h, m, sec, ms], want]) => {
    const got = minutesToNextHour(new Date(2026, 10, 17, h, m, sec, ms))
    return got === want
      ? null
      : `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${ms} → ${got}(기대 ${want})`
  })
  .filter(Boolean)

const DEMO_LOGIN = "admin@example.com"
const DEMO_PASSWORD = "admin1234"
/** 시험용 사용자 웹 주소(실제로 열지 않는다 — 속성만 본다) */
const WEB_URL = "https://b2b-demo-web.example.com"
const demoEnv = {
  NEXT_PUBLIC_DEMO: "1",
  NEXT_PUBLIC_DEMO_LOGIN: DEMO_LOGIN,
  NEXT_PUBLIC_DEMO_PASSWORD: DEMO_PASSWORD,
}
const server = await startServer("demo", {
  env: { ...demoEnv, NEXT_PUBLIC_DEMO_WEB_URL: WEB_URL },
})
const BASE = server.base
const D = ko.shell.demo
const results = []
const t = async (name, fn) => {
  try {
    const note = await fn()
    results.push(`✓ ${name}${note ? ` — ${note}` : ""}`)
  } catch (e) {
    results.push(`✗ ${name} — ${String(e?.message ?? e).split("\n")[0]}`)
  }
}
const must = (ok, msg) => {
  if (!ok) throw new Error(msg)
}
const started = Date.now()
results.push(
  clockBad.length
    ? `✗ 남은 분 셈 — ${clockBad.join(" | ")}`
    : "✓ 남은 분 셈(minutesToNextHour) — 10:38:20 → 22 · 10:38:00 → 22 · 10:59:30 → 1 · 10:59:59.999 → 1 · 11:00:00 → 60"
)
const reset = () => fetch(BASE + "/api/admin/review/reset", { method: "POST" })

try {
  await reset()
  const browser = await chromium.launch()
  const page = async (viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, locale: "ko-KR" })
    return { ctx, p: await ctx.newPage() }
  }
  const band = (p) => p.locator('[data-slot="demo-band"]')

  await t(
    "데모 띠 — 로그인 · 셸 맨 위 role=note · 「데모 사이트입니다 · 매시 정각에 … · N분 남음 · 메일은 보내지 않습니다」 · N = 다음 정각까지 — 브라우저 시계를 고정(page.clock)해 정확히: 로그인 10:38:20 → 22 · 셸 10:59:30 → 01",
    async () => {
      const { ctx, p } = await page()
      try {
        // 시계를 고정해 기대 값을 글자로 박는다(앱의 셈 함수를 빌려 기대 값을 만들면 셈이 틀려도 같이 틀려 못 잡는다 — 옛 ±1 허용도 1분 어긋남을 놓쳤다)
        for (const [path, at, want] of [
          ["/login", [10, 38, 20], "22분 남음"],
          ["/", [10, 59, 30], "01분 남음"],
        ]) {
          await p.clock.setFixedTime(new Date(2026, 10, 17, ...at))
          if (path === "/") {
            await p.goto(BASE + "/login", { waitUntil: "networkidle" })
            await p.getByRole("button", { name: D.login.action }).click()
            await p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
          } else await p.goto(BASE + path, { waitUntil: "networkidle" })
          const b = band(p)
          await b.waitFor()
          must((await b.getAttribute("role")) === "note", `${path} 띠 role`)
          const text = (await b.textContent()) ?? ""
          for (const part of [D.band, D.reset, D.mail])
            must(text.includes(part), `${path} 띠에 「${part}」 없음 — ${text}`)
          await p.waitForFunction(
            () =>
              /\d+분 남음/.test(
                document.querySelector('[data-slot="demo-left"]')
                  ?.textContent ?? ""
              ),
            null,
            { timeout: 5000 }
          )
          const shown = await p.locator('[data-slot="demo-left"]').textContent()
          must(
            shown === want,
            `${path} 남은 분 「${shown}」(시계 ${at.join(":")} → 「${want}」)`
          )
          const top = await b.evaluate((el) => el.getBoundingClientRect().top)
          must(top === 0, `${path} 띠가 맨 위가 아니다(${top})`)
        }
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "데모 띠 크기 — 세 엔진 · 320 · 360 · 390 · 768 · 1280: 띠 높이 = --demo-h(768 아래 36 · 이상 32) · 띠 글 한 줄 · 말줄임 없음(768 아래 줄인 글 「데모 · N분 뒤 처음 모습으로」) · 띠 글이 띠 안(잘리지 않음) · 쇼핑몰 링크가 띠 안(포커스 링 자리까지) · 글과 안 겹침 · 초대 쪽 세로 스크롤 0(375×667 — 띠만큼 넘치지 않음) · 쪽 가로 넘침 0",
    async () => {
      const bad = []
      for (const [name, engine] of [
        ["chromium", chromium],
        ["firefox", firefox],
        ["webkit", webkit],
      ]) {
        const b = await engine.launch()
        try {
          for (const [w, h] of [
            [320, 640],
            [360, 640],
            [375, 667],
            [390, 844],
            [768, 900],
            [1280, 900],
          ]) {
            const ctx = await b.newContext({
              viewport: { width: w, height: h },
              locale: "ko-KR",
            })
            const p = await ctx.newPage()
            await p.goto(BASE + "/login", { waitUntil: "networkidle" })
            const m = await p.evaluate(() => {
              const el = document.querySelector('[data-slot="demo-band"]')
              const text = el.querySelector("p")
              const r = el.getBoundingClientRect()
              const tr = text.getBoundingClientRect()
              const link = el.querySelector('[data-slot="demo-to-web"]')
              // 한 줄(글 높이 = 한 줄 16px) · 말줄임 없음(글이 칸 안에 다 들었다)
              const lines = Math.round(tr.height / 16)
              const cut = text.scrollWidth > text.clientWidth + 0.5
              const shown = text.innerText.trim()
              const lr = link?.getBoundingClientRect()
              const v = parseFloat(
                getComputedStyle(document.documentElement).getPropertyValue(
                  "--demo-h"
                )
              )
              return {
                h: r.height,
                demoH:
                  v *
                  (getComputedStyle(document.documentElement)
                    .getPropertyValue("--demo-h")
                    .includes("rem")
                    ? 16
                    : 1),
                clipped: tr.top < r.top - 0.5 || tr.bottom > r.bottom + 0.5,
                lines,
                cut,
                shown,
                link: lr
                  ? {
                      out:
                        lr.top < r.top + 2.5 ||
                        lr.bottom > r.bottom - 2.5 ||
                        lr.left < r.left ||
                        lr.right > r.right,
                      overlap: lr.left < tr.right - 0.5,
                      lines: link.scrollWidth > link.clientWidth + 0.5,
                    }
                  : null,
                scroll:
                  document.documentElement.scrollHeight - window.innerHeight,
                overflowX:
                  document.documentElement.scrollWidth - window.innerWidth,
              }
            })
            const at = `${name} ${w}×${h}`
            if (Math.abs(m.h - m.demoH) > 0.5)
              bad.push(`${at} 띠 높이 ${m.h} ≠ --demo-h ${m.demoH}`)
            if (m.clipped) bad.push(`${at} 띠 글이 잘림`)
            if (m.lines !== 1) bad.push(`${at} 띠 글 ${m.lines}줄(한 줄이어야)`)
            if (m.cut) bad.push(`${at} 띠 글 말줄임(칸보다 길다)`)
            const wantText = w < 768 ? "분 뒤 처음 모습으로" : D.mail
            if (!m.shown.includes(wantText))
              bad.push(`${at} 띠 글 「${m.shown}」 — 「${wantText}」 없음`)
            const wantH = w < 768 ? 36 : 32
            if (Math.abs(m.h - wantH) > 0.5)
              bad.push(`${at} 띠 높이 ${m.h} ≠ ${wantH}`)
            if (!m.link) bad.push(`${at} 쇼핑몰 링크 없음`)
            else {
              if (m.link.out)
                bad.push(`${at} 쇼핑몰 링크가 띠 밖(포커스 링 자리 2.5px 포함)`)
              if (m.link.overlap) bad.push(`${at} 쇼핑몰 링크가 띠 글과 겹침`)
              if (m.link.lines) bad.push(`${at} 쇼핑몰 링크 글이 넘침`)
            }
            if (m.overflowX > 0) bad.push(`${at} 가로 넘침 ${m.overflowX}`)
            // 띠만큼 화면이 넘치지 않는가 — 글이 적은 초대 쪽에서(로그인 쪽은 체험 안내 카드까지 있어 폰에서 원래 내린다)
            if (w === 375) {
              await p.goto(BASE + "/invite", { waitUntil: "networkidle" })
              const sc = await p.evaluate(
                () => document.documentElement.scrollHeight - window.innerHeight
              )
              if (sc > 0) bad.push(`${at} 초대 쪽 세로 스크롤 ${sc}`)
            }
            await ctx.close()
          }
        } finally {
          await b.close()
        }
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "체험 관리자 안내 — 로그인 화면에 「체험 관리자 계정」 · 아이디 · 비밀번호 그대로 · 「체험 계정으로 로그인」 한 번에 셸",
    async () => {
      const { ctx, p } = await page()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        const box = p.getByRole("region", { name: D.login.title })
        await box.waitFor()
        const text = (await box.textContent()) ?? ""
        must(
          text.includes(DEMO_LOGIN) && text.includes(DEMO_PASSWORD),
          `아이디 · 비밀번호가 안내에 없음 — ${text}`
        )
        await box.getByRole("button", { name: D.login.action }).click()
        await p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "noindex — 메타 robots noindex · /robots.txt Disallow: / · 응답 머리글 X-Robots-Tag noindex",
    async () => {
      const { ctx, p } = await page()
      try {
        const res = await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        const meta = await p
          .locator('meta[name="robots"]')
          .getAttribute("content")
        must(/noindex/.test(meta ?? ""), `메타 robots 「${meta}」`)
        must(
          /noindex/.test(res.headers()["x-robots-tag"] ?? ""),
          "X-Robots-Tag 없음"
        )
        const r = await fetch(BASE + "/robots.txt")
        const body = await r.text()
        must(
          r.status === 200 &&
            /User-Agent: \*\s*\nDisallow: \/\s*$/im.test(body),
          `robots.txt ${r.status} 「${body}」`
        )
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "가상 회사 — 로그인 · 사이드바 · 쪽 제목에 「대런패키징 관리」 · 셸 화면에 데모 띠(데모임을 드러냄)",
    async () => {
      const { ctx, p } = await page()
      try {
        const name = ko.shell.adminName(ko.shell.demoCompany)
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        must((await p.title()).includes(name), `쪽 제목 「${await p.title()}」`)
        await p.getByText(name, { exact: true }).first().waitFor()
        await p.getByRole("button", { name: D.login.action }).click()
        await p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await p
          .locator('aside[data-slot="side-nav"]')
          .getByText(name, { exact: true })
          .waitFor()
        // 일반 빌드와 같은 회사 이름이라 이름으로는 데모를 가를 수 없다 — 셸 화면 맨 위 데모 띠(role=note)가 데모임을 드러낸다
        const note = band(p)
        must(
          (await note.count()) === 1 &&
            (await note.getAttribute("role")) === "note" &&
            (await note.innerText()).includes(D.band),
          `셸 화면에 데모 띠 「${D.band}」가 없다`
        )
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "체험 계정 막기(1.14.0 DEMO_LOCKED · 데모 빌드 목) — 내 계정 비밀번호 구역 안내 · 바꾸기 → 구역 안 「데모에서는 이 기능을 이용할 수 없습니다」 / 한빛물산(체험 거래처) 정지 → 창 안 같은 글",
    async () => {
      const { ctx, p } = await page()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await p.getByRole("button", { name: D.login.action }).click()
        await p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await p.goto(BASE + "/me", { waitUntil: "networkidle" })
        await p.getByText(D.password).waitFor()
        await p.getByRole("button", { name: "비밀번호 수정" }).click()
        await p.getByLabel("현재 비밀번호").fill(DEMO_PASSWORD)
        await p.getByLabel("새 비밀번호", { exact: true }).fill("demo12345")
        await p.getByLabel("새 비밀번호 확인").fill("demo12345")
        await p.getByRole("button", { name: "비밀번호 변경" }).click()
        await p.getByRole("alert").filter({ hasText: D.locked.title }).waitFor()
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await p.getByRole("button", { name: "정지", exact: true }).click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        await dlg.getByLabel(/정지 사유/).fill("데모 시험 사유")
        await dlg.getByRole("button", { name: "정지", exact: true }).click()
        await dlg.getByText(D.locked.title).waitFor()
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "쇼핑몰 링크 — 띠 오른쪽 링크 하나 · href = NEXT_PUBLIC_DEMO_WEB_URL · target _blank · rel noopener noreferrer · 이름 = 보이는 글(1280 · 360) · 설명에 「새 탭」 · Tab 포커스 링 보임(띠 안)",
    async () => {
      for (const [w, want] of [
        [1280, D.toWeb.label],
        [360, D.toWeb.short],
      ]) {
        const { ctx, p } = await page({ width: w, height: 800 })
        try {
          await p.goto(BASE + "/login", { waitUntil: "networkidle" })
          const links = band(p).getByRole("link")
          must(
            (await links.count()) === 1,
            `${w} 띠 링크 ${await links.count()}개`
          )
          const a = band(p).getByRole("link", { name: want, exact: true })
          must((await a.count()) === 1, `${w} 이름이 「${want}」인 링크 없음`)
          must(
            (await a.getAttribute("href")) === WEB_URL,
            `${w} href ${await a.getAttribute("href")}`
          )
          must((await a.getAttribute("target")) === "_blank", `${w} target`)
          const rel = ((await a.getAttribute("rel")) ?? "").split(/\s+/)
          must(
            rel.includes("noopener") && rel.includes("noreferrer"),
            `${w} rel 「${rel.join(" ")}」`
          )
          must(
            ((await a.innerText()) ?? "").trim() === want,
            `${w} 보이는 글 「${(await a.innerText()).trim()}」`
          )
          const desc = await a.evaluate((el) =>
            (el.getAttribute("aria-describedby") ?? "")
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? "")
              .join(" ")
          )
          must(desc.includes("새 탭"), `${w} 설명 「${desc}」`)
          if (w === 1280) {
            await p.keyboard.press("Tab")
            const f = await p.evaluate(() => {
              const el = document.activeElement
              const cs = getComputedStyle(el)
              const r = el.getBoundingClientRect()
              const b = document
                .querySelector('[data-slot="demo-band"]')
                .getBoundingClientRect()
              const ring =
                parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset)
              return {
                slot: el.dataset.slot,
                style: cs.outlineStyle,
                width: parseFloat(cs.outlineWidth),
                inside:
                  r.top - ring >= b.top - 0.5 &&
                  r.bottom + ring <= b.bottom + 0.5,
              }
            })
            must(f.slot === "demo-to-web", `첫 Tab이 링크가 아니다(${f.slot})`)
            must(
              f.style !== "none" && f.width >= 2,
              `포커스 링 ${f.style} ${f.width}px`
            )
            must(f.inside, "포커스 링이 띠 밖으로 잘린다")
          }
        } finally {
          await ctx.close()
        }
      }
    }
  )

  await t(
    "쇼핑몰 링크 아이콘 — 1280 · 360: 사용자 웹 「관리자 화면 보기」와 같은 lucide ExternalLink(경로 셋) · aria-hidden · 12×12 · 글자색 · 글과 간격 4px",
    async () => {
      // lucide-react external-link 경로(node_modules/lucide-react/dist/esm/icons/external-link.mjs)
      const EXTERNAL_LINK = [
        "M15 3h6v6",
        "M10 14 21 3",
        "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
      ]
      for (const w of [1280, 360]) {
        const { ctx, p } = await page({ width: w, height: 800 })
        try {
          await p.goto(BASE + "/login", { waitUntil: "networkidle" })
          const m = await band(p)
            .locator('[data-slot="demo-to-web"]')
            .evaluate((a) => {
              const svgs = a.querySelectorAll("svg")
              const svg = svgs[0]
              if (!svg) return { count: 0 }
              const r = svg.getBoundingClientRect()
              const label = [...a.children].find(
                (c) =>
                  c.tagName === "SPAN" &&
                  getComputedStyle(c).display !== "none" &&
                  !c.hidden
              )
              return {
                count: svgs.length,
                paths: [...svg.querySelectorAll("path")].map((x) =>
                  x.getAttribute("d")
                ),
                hidden: svg.getAttribute("aria-hidden"),
                w: r.width,
                h: r.height,
                stroke: getComputedStyle(svg).stroke,
                color: getComputedStyle(a).color,
                gap: label
                  ? r.left - label.getBoundingClientRect().right
                  : null,
              }
            })
          must(m.count === 1, `${w} 아이콘 ${m.count}개`)
          must(
            JSON.stringify(m.paths) === JSON.stringify(EXTERNAL_LINK),
            `${w} 아이콘 모양이 ExternalLink가 아니다 — ${JSON.stringify(m.paths)}`
          )
          must(m.hidden === "true", `${w} aria-hidden ${m.hidden}`)
          must(m.w === 12 && m.h === 12, `${w} 아이콘 ${m.w}×${m.h}`)
          must(
            m.stroke === m.color,
            `${w} 아이콘 색 ${m.stroke} ≠ 글자 ${m.color}`
          )
          must(
            m.gap !== null && Math.abs(m.gap - 4) <= 0.5,
            `${w} 글과 간격 ${m.gap}`
          )
        } finally {
          await ctx.close()
        }
      }
    }
  )

  await browser.close()
} finally {
  await reset().catch(() => {})
  await server.stop()
}

// 주소 값이 없는 데모 빌드 — 링크를 그리지 않는다(같은 데모 값 · NEXT_PUBLIC_DEMO_WEB_URL만 뺌)
{
  const s2 = await startServer("demo-nourl", { env: demoEnv })
  try {
    await t(
      "쇼핑몰 링크 없음 — 데모 빌드 · NEXT_PUBLIC_DEMO_WEB_URL 없음: 띠는 있고 링크는 없다",
      async () => {
        const b = await chromium.launch()
        try {
          const p = await (await b.newContext({ locale: "ko-KR" })).newPage()
          await p.goto(s2.base + "/login", { waitUntil: "networkidle" })
          await p.locator('[data-slot="demo-band"]').waitFor()
          const n = await p.locator('[data-slot="demo-band"] a').count()
          must(n === 0, `띠 링크 ${n}개`)
        } finally {
          await b.close()
        }
      }
    )
  } finally {
    await s2.stop()
  }
}

console.log(results.join("\n"))
const failed = results.filter((r) => r.startsWith("✗")).length
console.log(
  failed
    ? `데모 게이트 실패 ${failed}/${results.length} (${Math.round((Date.now() - started) / 1000)}초)`
    : `데모 게이트 통과 ${results.length}/${results.length} (${Math.round((Date.now() - started) / 1000)}초)`
)
process.exit(failed ? 1 : 0)
