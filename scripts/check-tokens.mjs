// 토큰 검사 — app/globals.css 토큰 짝의 대비를 브라우저가 계산한 색으로 잰다 + @theme 이름공간 충돌을 막는다(사용자 웹 scripts/check-tokens.mjs 꼴 —
// 프리셋 축은 뺐다 · 판 축은 라이트 · 다크 둘). axe는 화면에 그려진 글자만 잰다 — 이 검사는 아직 화면에 없는 조합(입력칸 경계 · 배지 · 지금 위치 · 차트 계열 색)까지 토큰에서 막는다
//   1. @theme 안 --container-* — Tailwind 크기 이름(w-* · max-w-*)이 되어 w-max 등을 덮는다. 레이아웃 변수는 :root에
//   2. 다크에 빠진 토큰 — 라이트 블록의 색 토큰이 다크 블록에 없으면 다크에서 라이트 값이 그대로 남는다. 판과 상관없는 것(SHAPE)만 뺀다
//   3. 대비 — [이름, 글자(또는 경계) 토큰, 바탕 토큰, 기준]을 판마다(<html data-theme="light|dark">). 바탕이 반투명이면 --background 위에 겹친 색, 글자가 반투명이면 그 바탕 위에 겹친 색으로 잰다.
//      기준이 null인 짝은 막지 않고 표에만 적는다(뜻을 전하지 않는 격자 · 글이 있는 단추의 선)
// 사용: `pnpm check:tokens` — 개발 서버를 빈 포트에 띄우고(로그인 쪽 하나를 연다) 끝에 끈다. 판정은 종료 코드(0 통과 · 1 실패)
//   TOKENS_TABLE=1 이면 판마다 모든 짝의 대비 값을 표로 찍는다(강조색을 바꾼 뒤 여유를 볼 때)
import { readFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "playwright"

import { root, startServer } from "./lib/server.mjs"

const CSS = "app/globals.css"
const failures = []
const first = (e) => String(e?.message ?? e).split("\n")[0]

// 1. @theme 이름공간 충돌
const css = readFileSync(path.join(root, CSS), "utf8")
for (const block of css.matchAll(/@theme[^{]*\{([^}]*)\}/g))
  for (const m of block[1].matchAll(/(--container-[\w-]+)\s*:/g))
    failures.push(
      `${CSS} @theme 안의 ${m[1]} — Tailwind 크기 이름(w-* · max-w-*)과 겹친다. :root로 옮긴다`
    )

// 2. 다크에 빠진 토큰
const SHAPE = new Set([
  "--radius",
  "--field-radius",
  "--card-radius",
  "--field-border-width",
  "--accent-glow",
])
const plain = css.replace(/\/\*[\s\S]*?\*\//g, "")
const tokensOf = (selector) => {
  const body = plain.match(selector)?.[1]
  if (!body) failures.push(`${CSS}: 블록을 찾지 못했다 — ${selector}`)
  return [...(body ?? "").matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1])
}
const lightTokens = tokensOf(
  /:root,\s*\.light,\s*\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/
)
const darkTokens = new Set(
  tokensOf(/\[data-theme="dark"\],\s*\.dark\s*\{([\s\S]*?)\n\}/)
)
for (const t of lightTokens)
  if (!SHAPE.has(t) && !darkTokens.has(t))
    failures.push(
      `${CSS} 라이트 블록의 ${t}이 다크 블록에 없다 — 다크에서 라이트 값이 남는다`
    )

// 3. 대비 짝
const PAIRS = [
  // 본문 · 보조 글자 / 바탕(상단바 · 사이드바 · 흰 단추) · 카드 · 쪽 바탕(회색) · 표 머리 띠 · 회색 칸
  ["본문 글자 · 바탕", "--foreground", "--background", 4.5],
  ["본문 글자 · 카드", "--foreground", "--surface", 4.5],
  ["본문 글자 · 쪽 바탕", "--foreground", "--page", 4.5],
  ["본문 글자 · 표 머리 띠", "--foreground", "--surface-secondary", 4.5],
  ["보조 글자 · 바탕", "--muted", "--background", 4.5],
  ["보조 글자 · 카드", "--muted", "--surface", 4.5],
  ["보조 글자 · 쪽 바탕", "--muted", "--page", 4.5],
  ["보조 글자 · 표 머리 띠", "--muted", "--surface-secondary", 4.5],
  ["보조 글자 · 회색 칸", "--muted", "--default", 4.5],
  ["회색 칸 글자", "--default-foreground", "--default", 4.5],
  ["사이드바 항목 글자", "--nav-foreground", "--background", 4.5],
  ["사이드바 아이콘", "--nav-icon", "--background", 3],
  ["표 머리 글자", "--th-foreground", "--band", 4.5],
  ["링크 · 바탕", "--link", "--background", 4.5],
  ["링크 · 쪽 바탕", "--link", "--page", 4.5],
  ["링크 · 카드", "--link", "--surface", 4.5],
  ["띄운 칸(알림 · 메뉴) 글자", "--foreground", "--overlay", 4.5],
  ["띄운 칸 보조 글자", "--muted", "--overlay", 4.5],
  ["보조 단추 글자", "--nav-foreground", "--control-bg", 4.5],
  ["보조 단추 글자 · 올렸을 때", "--nav-foreground", "--control-bg-hover", 4.5],
  ["입력칸 글자", "--foreground", "--field-background", 4.5],
  ["입력칸 자리표시 글자", "--field-placeholder", "--field-background", 4.5],
  // 강조 위 글자 — 채움 단추 · 고른 토글 · 쪽 번호(올렸을 때 포함)
  ["강조 위 글자", "--accent-foreground", "--accent", 4.5],
  ["강조 위 글자 · 올렸을 때", "--accent-foreground", "--accent-hover", 4.5],
  ["채움 단추 글자", "--action-foreground", "--action", 4.5],
  ["채움 단추 글자 · 올렸을 때", "--action-foreground", "--action-hover", 4.5],
  ["위험 단추 글자", "--danger-foreground", "--danger", 4.5],
  ["위험색 글자 · 바탕", "--danger", "--background", 4.5],
  // 오류 글은 카드(폼) 위 · 로그아웃은 띄운 메뉴 위
  ["위험색 글자 · 카드", "--danger", "--surface", 4.5],
  ["위험색 글자 · 띄운 칸", "--danger", "--overlay", 4.5],
  ["경고 채움 글자", "--warning-foreground", "--warning", 4.5],
  // 데모 띠(데모 빌드) — 글자 · 쇼핑몰 링크 초점 고리(띠 글자색)
  ["데모 띠 글자", "--demo-band-foreground", "--demo-band", 4.5],
  ["데모 띠 초점 고리", "--demo-band-foreground", "--demo-band", 3],
  // 입력칸 경계 · 초점 고리(WCAG 1.4.11 — 3:1). 입력칸은 카드 위에 놓인다(쪽 바탕 위 입력칸은 없다 — 생기면 짝을 더한다)
  ["입력칸 경계 · 칸 바탕", "--field-border", "--field-background", 3],
  ["입력칸 경계 · 카드", "--field-border", "--surface", 3],
  ["초점 고리 · 바탕", "--focus", "--background", 3],
  ["초점 고리 · 쪽 바탕", "--focus", "--page", 3],
  ["초점 고리 · 카드", "--focus", "--surface", 3],
  // 상태 배지(HeroUI Chip soft) — 글자 / 배지 바탕
  ["배지 진행", "--accent-soft-foreground", "--accent-soft", 4.5],
  ["배지 완료", "--success-soft-foreground", "--success-soft", 4.5],
  ["배지 대기", "--warning-soft-foreground", "--warning-soft", 4.5],
  ["배지 실패", "--danger-soft-foreground", "--danger-soft", 4.5],
  ["배지 취소(기본)", "--default-soft-foreground", "--default-soft", 4.5],
  // 사이드바 지금 위치 — 강조색 글자 / 옅은 파랑 바탕
  ["사이드바 지금 위치", "--accent", "--nav-active", 4.5],
  // 차트 계열 색(components/kit/charts/frame.tsx TONE_FILL) — 그래픽이라 3:1(1.4.11). 차트는 카드 위에 놓인다
  ["차트 강조", "--accent", "--surface", 3],
  ["차트 대기", "--chart-warning", "--surface", 3],
  ["차트 완료", "--chart-success", "--surface", 3],
  ["차트 실패", "--danger", "--surface", 3],
  ["차트 기본", "--muted", "--surface", 3],
  // 이 레포 화면에서 쓰는 조합(주문 · 결제 · 이미지 · 통계 · 초대 수락) — 표의 줄 띠(올렸을 때) · 옅은 위험 바탕(삭제 단추 올렸을 때) · 통계 단위 칸 · 알림 아이콘
  ["위험색 글자 · 표 줄 띠", "--danger", "--band", 4.5],
  ["위험색 글자 · 옅은 위험 바탕", "--danger", "--danger-soft", 4.5],
  ["링크 · 표 줄 띠", "--link", "--band", 4.5],
  ["강조 글자 · 띄운 칸", "--accent", "--overlay", 4.5],
  ["성공 글자 · 카드", "--success", "--surface", 4.5],
  ["보조 글자 · 고른 단위 칸", "--muted", "--accent-soft", 4.5],
  ["고른 단위 칸 경계 · 카드", "--accent", "--surface", 3],
  ["알림 아이콘 완료", "--success", "--overlay", 3],
  ["알림 아이콘 실패", "--danger", "--overlay", 3],
  // 막지 않고 표에만 — 격자 · 트랙은 값이 글로 함께 있고, 보조 단추 선은 글이 있는 단추라 1.4.11 대상이 아니다
  ["차트 격자 · 카드", "--separator", "--surface", null],
  ["차트 트랙 · 카드", "--gauge-track", "--surface", null],
  ["보조 단추 선 · 카드", "--control-line", "--surface", null],
]

/** 판 — <html>에 붙이는 값(lib/theme.ts applyTheme과 같은 표시) */
const THEMES = ["light", "dark"]
const TABLE = process.env.TOKENS_TABLE === "1"
const GATED = PAIRS.filter((p) => p[3] !== null).length

const started = Date.now()
const server = await startServer("tokens")
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(first(e)))
  const res = await page.goto(server.base + "/login", { waitUntil: "load" })
  if (res?.status() !== 200)
    failures.push(`/login 응답 ${res?.status()} — 토큰을 잴 쪽이 없다`)
  if (errors.length) failures.push(`/login 브라우저 오류 — ${errors[0]}`)
  for (const theme of THEMES) {
    const results = await page.evaluate(
      ({ pairs, theme }) => {
        const html = document.documentElement
        html.setAttribute("data-theme", theme)
        html.classList.remove("light", "dark")
        html.classList.add(theme)
        const probe = document.createElement("span")
        document.body.appendChild(probe)
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 1
        const ctx = canvas.getContext("2d", { willReadFrequently: true })
        const defined = (token) =>
          getComputedStyle(document.documentElement)
            .getPropertyValue(token)
            .trim() !== ""
        const resolve = (token, under) => {
          probe.style.color = `var(${token})`
          const color = getComputedStyle(probe).color
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = under ?? "#fff"
          ctx.fillRect(0, 0, 1, 1)
          ctx.fillStyle = color
          ctx.fillRect(0, 0, 1, 1)
          const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
          return `rgb(${r},${g},${b})`
        }
        const lum = (rgb) => {
          const [r, g, b] = rgb
            .match(/\d+/g)
            .map(Number)
            .map((v) => {
              v /= 255
              return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
            })
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const out = pairs.map(([name, fg, bg, min]) => {
          const missing = [fg, bg].filter((t) => !defined(t))
          if (missing.length) return { name, missing }
          const back = resolve(bg, resolve("--background"))
          const fore = resolve(fg, back)
          const [a, b] = [lum(fore), lum(back)].sort((x, y) => y - x)
          return { name, ratio: (a + 0.05) / (b + 0.05), min, fore, back }
        })
        probe.remove()
        return out
      },
      { pairs: PAIRS, theme }
    )
    if (TABLE) {
      console.log(`\n[${theme}] 이름 | 대비 | 기준 | 글자 | 바탕`)
      for (const r of results)
        console.log(
          r.missing
            ? `${r.name} | 토큰 없음(${r.missing.join(" · ")})`
            : `${r.name} | ${r.ratio.toFixed(2)} | ${r.min ?? "참고"} | ${r.fore} | ${r.back}`
        )
    }
    for (const r of results)
      if (r.missing)
        failures.push(
          `[${theme}] ${r.name}: 토큰 ${r.missing.join(" · ")}이 정해지지 않았다`
        )
      else if (r.min !== null && r.ratio < r.min)
        failures.push(
          `[${theme}] ${r.name}: ${r.ratio.toFixed(2)}:1 < ${r.min}:1 (글자 ${r.fore} · 바탕 ${r.back})`
        )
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
    `토큰 검사 실패 ${failures.length}건 (${secs}초)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `토큰 검사 통과 (${secs}초) — 대비 ${GATED}쌍 × ${THEMES.join(" · ")}(본문 · 보조 · 강조 위 · 보조 단추 · 입력칸 글자 · 경계 · 오류 글 · 배지 · 사이드바 지금 위치 · 차트 계열 색) · 다크에 빠진 토큰 없음 · @theme 이름공간(--container-* 없음)`
)
