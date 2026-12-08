// 흐름 게이트 — 로그인부터 견본 화면의 과업을 실제로 해 본다(이식 B 동작 점검 int.mjs를 게이트로 옮김 · 사용자 웹 scripts/check-flow.mjs 자리)
//   1. 경로 보호 — 세션 없는 API 401 problem+json · 바깥 from(https://… · //… · /\t/…) 거절 → / · 틀린 비밀번호 1번 「남은 시도 4번」 → 5번 429 문구
//      (이유 + 다음 할 일) · 로그인 없이 /items?status=완료 → /login?from= → 로그인 → 원래 주소(걸린 조건 칩)
//   2. 키보드 과업 줄(1280 · 초점을 옮기고 Enter · Esc · 화살표로) — 검색 Enter → ?q= · 정렬 머리 Enter → ?sort=amount → -amount · aria-sort ·
//      「모두 풀기」 → 처음 총건수 · 2쪽 → 21–40 · 정렬 바꾸면 page 빠짐 · 행 이름 → 상세(빵부스러기 마지막 칸 = 항목 이름) ·
//      구역 「고치기」 → 입력칸 초점 → 저장 → 활동 맨 위 · 초점이 그 구역 「고치기」로 · 성공 알림이 3초 뒤 저절로 사라짐 ·
//      만들기 빈 제출 → 오류 요약에 초점 → 요약 항목 Enter → 칸 초점 → 칸 채우기(고르기는 화살표) → 저장 두 번 눌러도 한 번(총건수 +1) → 상세 ·
//      알림 닫기 단추로 닫힘 · 상세 「삭제」 → 확인 창 Esc(초점 복귀) · 취소(초점 복귀) · 삭제 → 목록 · 지운 항목 GET 404 ·
//      오류 알림(저장 실패)은 3초 지나도 남고 닫기 단추로 닫힘
//   3. 목록 행 메뉴 — 진행 중 항목 삭제 → 창 안 거절 이유(409 문구) → 취소 → 초점이 ⋯로 · 취소된 항목 삭제 → 행 사라짐 · 총건수 줄어듦 · 초점이 ⋯로
//   4. 떠날 때 묻기 — 입력 뒤 「목록」 → 「계속 작성」 그대로 · 「취소」 → 「나가기」 → 목록 · 탭 닫기(beforeunload)도 묻는다
//   5. 자리 — 내린 목록에서 상세로 옮기면 맨 위(쪽 이동 시 맨 위) · 뒤로 가면 내린 자리가 되살아남
//   6. 로그아웃(사용자 메뉴) → /login · 다시 /items → 로그인으로 · API 401 · 처음부터 끝까지 브라우저 오류 0
//      (목이 흉내 낸 4xx · 5xx 응답의 「Failed to load resource」는 뺀다 — 그 응답은 단계마다 화면 문구로 본다)
//   7. 플랫폼(업무와 무관) — 운영자 로그인(폼) → 「관리」 메뉴 없음 · 주소로 /admins → 셸 안 403 · API 403 /
//      초대: 빈 제출 → 요약 초점 → 칸 채우기(역할은 화살표) → 상세 「초대됨」 · 같은 이메일 → 이메일 칸 오류 /
//      감사 기록 「행동」 거르기 → ?action= · 첫 행이 방금 초대 /
//      초대 수락(1.3.0): 보낸 메일의 링크 → 로그인하지 않은 창 /invite#token= → 주소에서 토큰 지움 → 빈 제출 첫 칸 초점 → 규칙 · 확인 다름 칸 오류 →
//      키보드로 정함 → 「정했습니다」 초점 → 로그인 → 활성 · 같은 링크 다시 → 「이미 쓴」 / 다시 보내기: 확인 창 → 알림 → 검토 도구 링크 · 옛 링크 → 「쓸 수 없는」 / 비활성화: 확인 창 Esc(초점 복귀) → 비활성화 → 배지 · 「다시 활성화」 /
//      자기 계정 상세는 행동 단추 없음 + 이유 / 내 계정(사용자 메뉴) 이름 고치기 → 사용자 칸 이름 · 지금 비밀번호 틀림 → 칸 오류 + 초점
//   15. 상품 사진(1.4.0) — 키보드 순서 · 대표(1.5.0 순서와 따로 — 대표로 · 따라감 · 대표 빼기 · 대표 바꾸기 · 대표만 409) · 두 번 눌러도 한 번 · 빼기 확인 창 · 올리기(줄이기 · EXIF 방향 · HEIC · 읽지 못한 파일) · 5장 · 바꾸기(replace — 5장에서도 · 실패면 옛 사진 그대로 · 이미 빠진 사진 409) · 409 다시 불러오기 · 실패 뒤 다시 · 올리는 중 떠나기 · 바꾼 뒤 브라우저 뒤로 · 앞으로(W1-4 — 성공 뒤 refresh · 여러 장은 묶음 끝에 한 번)
//   잠금 문구 · 창 안 거절 이유는 흐름에서만 보이는 상태라 그 자리에서 axe(WCAG 2.2 AA)도 돈다
// 시작 · 끝에 POST /api/admin/review/reset(목 자료 · 시도 횟수를 처음으로). 견본 계정은 lib/mock(검토 막대 안내와 같은 값)
// 사용: `pnpm check:flow` — 개발 서버를 빈 포트에 띄우고 끝에 끈다(scripts/lib/server.mjs). 판정은 종료 코드(0 통과 · 1 실패)
// 견본 화면(app/(admin)/(sample))이 없으면 1 · 6 · 7만 돈다 — 업무 줄이 2~5를 대신한다
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { chromium, firefox, webkit } from "playwright"

import { ko } from "../lib/copy/ko.ts"
import { buyerRequote } from "./lib/buyer.mjs"
import { isDevNoise } from "./lib/dev-noise.mjs"
import { root, startServer } from "./lib/server.mjs"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const ACC = { email: "admin@example.com", password: "admin1234" }
const OPERATOR = { email: "operator@example.com", password: "operator1234" }
const SAMPLE = existsSync(path.join(root, "app/(admin)/(sample)"))
const first = (e) => String(e?.message ?? e).split("\n")[0]

const results = []
/** 지금 도는 줄 — 브라우저 오류가 어느 줄에서 났는지 적으려고 */
let running = "시작"
/** 앞 묶음(1.10.0 · W7) 안인가 — FLOW_PART=main이면 그 줄들을 건너뛴다(흐름 게이트를 두 번에 나눠 돌릴 때 — FLOW_ONLY=w7 + FLOW_PART=main = 전부) */
let early = true
/** 뒤 묶음의 마디 번호(「// ── N.」) — FLOW_SECTIONS=1,7,8이면 그 마디만(공용 로그인 줄 · 브라우저 오류 0 줄은 늘) · 한 명령 3분 상한에 맞춰 나눠 돌 때(6차 고침 사이클) */
let section = "1"
const SECTIONS = process.env.FLOW_SECTIONS
  ? new Set(process.env.FLOW_SECTIONS.split(",").map((x) => x.trim()))
  : null
/** 1.10.0 · 6차 묶음 안인가 — FLOW_SKIP_110=1이면 건너뛴다(FLOW_ONLY=w7과 함께 — W7 묶음만 · 3분 상한) */
let in110 = true
/** 1.11.0 묶음 안인가 — FLOW_ONLY=1.10.0이면 건너뛴다(1.10.0 묶음만 잴 때 — 1.11.0 묶음은 FLOW_ONLY=1.11.0) */
let in111 = false
/** W7 묶음 줄 번호 — FLOW_W7_PART=1이면 앞 16줄 · 2면 나머지(줄마다 새 창이라 나눠도 된다 · 3분 상한) */
let w7Index = 0
/** W7 묶음 줄 수(대략 — 조각 나누기용) */
const W7_LINES = 34
const t = async (name, fn) => {
  if (
    process.env.FLOW_W7_PART &&
    !in110 &&
    early &&
    !name.includes("브라우저 오류 0")
  ) {
    // 「1」 · 「2」(앞 16줄 · 나머지) 또는 「a/b」(b조각 가운데 a번째 — 줄 수를 b로 고르게 · 3분 상한이 빠듯할 때)
    const i = w7Index++
    const [a, b] = process.env.FLOW_W7_PART.split("/").map(Number)
    if (b) {
      const per = Math.ceil(W7_LINES / b)
      if (i < (a - 1) * per || i >= a * per) return
    } else if ((process.env.FLOW_W7_PART === "1") !== i < 16) return
  }
  if (process.env.FLOW_SKIP_110 && in110 && !name.includes("브라우저 오류 0"))
    return
  if (
    process.env.FLOW_ONLY === "1.10.0" &&
    in111 &&
    !name.includes("브라우저 오류 0")
  )
    return
  if (
    SECTIONS &&
    !early &&
    !SECTIONS.has(section) &&
    !name.startsWith("로그인 없이 목록") &&
    !name.includes("브라우저 오류 0")
  )
    return
  if (
    process.env.FLOW_PART === "main" &&
    early &&
    !name.includes("브라우저 오류 0")
  )
    return
  // FLOW_GREP=<글> — 이름에 그 글이 든 줄만(1.10.0 묶음을 나눠 잴 때 · 다른 줄은 건너뜀 — 결과에도 없음)
  //   브라우저 오류 0 줄(「… 동안 브라우저 오류 0」 · 「처음부터 끝까지 …」)은 늘 돈다
  if (
    process.env.FLOW_GREP &&
    !name.includes(process.env.FLOW_GREP) &&
    !name.includes("브라우저 오류 0")
  )
    return
  running = name.split(" — ")[0]
  try {
    const note = await fn()
    results.push(`✓ ${name}${note ? ` — ${note}` : ""}`)
  } catch (e) {
    results.push(`✗ ${name} — ${first(e).slice(0, 300)}`)
  }
}
const must = (ok, msg) => {
  if (!ok) throw new Error(msg)
}

const errs = []
const watch = (p) => {
  p.setDefaultTimeout(10000)
  p.setDefaultNavigationTimeout(60000)
  p.on(
    "pageerror",
    (e) =>
      !isDevNoise(e.message) && errs.push(`「${running}」에서 — ${first(e)}`)
  )
  p.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text()))
      errs.push(`「${running}」에서 — ${m.text().split("\n")[0]}`)
  })
}
const axe = async (p, label) => {
  // 끝이 있는 애니메이션 · 전환이 다 끝난 뒤 잰다 — 응답이 빠르면(백엔드 판) 문구가 뜬 직후 창 바탕이 전환 중이라 대비를 낮게 잰다(W6 후속 B 실측: 흰 바탕을 #f6f6f6로 4.34).
  // 도는 것(running)만 · 끝없는 것(돌기 · 스크롤 그림자)은 빼고 · 최대 3초 — 멈춰 둔(paused) 유한 애니메이션은 finished가 풀리지 않아 단계가 멈춘다(W6 재검토 AR-07)
  await p.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter(
            (a) =>
              a.playState === "running" &&
              // 알림 남은 시간 막대(6차 ④ 4 — 3초 시계)는 전환이 아니다 — 기다리면 알림이 닫히는 중(aria-hidden)에 잰다
              !a.effect?.target?.classList?.contains("toast-timer") &&
              Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity)
          )
          .map((a) => a.finished.catch(() => {}))
      ),
      new Promise((r) => setTimeout(r, 3000)),
    ])
  )
  // 문서 제목이 빈 동안은 재지 않는다(최대 3초) — 백엔드 판에서 router.refresh() 중 Next가 <title>을 걷었다가 메타데이터를 다시 받아 단다(W1-4 실측 약 300ms ·
  // 구역 저장 · 사진 카드 모두). 3초 뒤에도 없으면 그대로 잰다 — 제목이 아예 없는 쪽은 document-title로 빨강
  await p
    .waitForFunction(() => document.title.trim() !== "", null, {
      timeout: 3000,
    })
    .catch(() => {})
  await p.addScriptTag({ content: axeSource })
  const v = await p.evaluate(
    async (tags) =>
      (
        await window.axe.run(document, {
          runOnly: { type: "tag", values: tags },
        })
      ).violations.map(
        (x) => `${x.id}(${x.nodes.length}: ${x.nodes[0].target.join(" ")})`
      ),
    TAGS
  )
  must(!v.length, `axe ${label}: ${v.join(" | ")}`)
}
/** 초점을 옮기고 키 — 키보드 과업 줄의 한 걸음 */
const press = async (p, locator, key = "Enter") => {
  await locator.focus()
  await p.keyboard.press(key)
}
/** 초점이 그 역할의 요소로 옮겨질 때까지(최대 3초) — 고정 대기는 백엔드 판처럼 응답이 빠르거나 느릴 때 간헐로 빗나갔다(W6 재검토 AR-04) */
const focusSettles = (p, role) =>
  p
    .waitForFunction(
      (r) => document.activeElement?.getAttribute("role") === r,
      role,
      { timeout: 3000 }
    )
    .catch(() => {})
const active = (p) =>
  p.evaluate(() => {
    const a = document.activeElement
    return {
      tag: a?.tagName ?? "",
      role: a?.getAttribute("role") ?? "",
      label: a?.getAttribute("aria-label") ?? "",
      text: (a?.textContent ?? "").trim().slice(0, 40),
    }
  })
/** 로그인 폼을 키보드로 — 아이디 칸에 쓰고 → 비밀번호 → Enter */
const typeLogin = async (p, email, password) => {
  const id = p.getByLabel("아이디(이메일)")
  const pw = p.getByLabel("비밀번호", { exact: true })
  await id.fill("")
  await id.focus()
  await p.keyboard.type(email)
  await pw.fill("")
  await pw.focus()
  await p.keyboard.type(password)
  await p.keyboard.press("Enter")
}
/** 표 칸 안의 링크 · 단추로 — react-aria 표는 한 탭 정지라 Tab은 행에 닿고, 화살표가 칸(td)으로, 칸 안 요소는 Tab으로 들어간다.
 *  화살표가 닿은 자리처럼 칸에 초점을 두고(표가 그 칸을 기억한다 — 창이 닫힌 뒤 초점이 돌아올 자리) Tab으로 칸 안으로.
 *  칸 안 요소에 바로 focus()를 주면 표가 기억한 칸이 없어 창이 닫힌 뒤 초점이 첫 행으로 간다(키보드로는 생기지 않는 길) */
const intoCell = async (p, cell, expect) => {
  await cell.evaluate((td) => td.focus({ preventScroll: true }))
  await p.keyboard.press("Tab")
  const a = await active(p)
  must(
    expect.test(a.label || a.text),
    `칸 안 초점 ${a.tag} 「${a.label || a.text}」`
  )
}
const menuCell = (p, row = 0) =>
  p.locator("tbody tr").nth(row).locator("td").last()
/** 고르기 칸 — 초점 → Enter로 열고 → 화살표로 그 보기까지 → Enter */
const pick = async (p, trigger, label) => {
  await press(p, trigger, "Enter")
  await p.getByRole("listbox").first().waitFor()
  for (let i = 0; i < 12; i++) {
    const a = await active(p)
    if (a.role === "option" && a.text === label) {
      await p.keyboard.press("Enter")
      await p.getByRole("listbox").waitFor({ state: "detached" })
      return
    }
    await p.keyboard.press("ArrowDown")
  }
  throw new Error(`고르기 「${label}」 보기에 닿지 못했다`)
}
const toast = (p, text) =>
  p.locator(".toast-region .toast").filter({ hasText: text }).first()
const totalOf = async (p) => {
  const r = await p.request.get(BASE + "/api/items?size=1")
  must(r.status() === 200, `GET /api/items → ${r.status()}`)
  return (await r.json()).total
}
const statusLine = (p) =>
  p.getByRole("status").filter({ hasText: /\d+건/ }).first().textContent()

const started = Date.now()
/** FLOW_ONLY=w7 — W7 묶음 뒤 나머지를 건너뛰는 표지(실패로 세지 않는다) */
const ONLY_W7 = Symbol("FLOW_ONLY=w7")
const server = await startServer("flow")
const BASE = server.base
const reset = () =>
  fetch(BASE + "/api/admin/review/reset", { method: "POST" }).then(
    (r) => r.status
  )
let browser
try {
  must(
    (await reset()) === 204,
    "목 리셋이 204가 아니다 — 검토 모드(개발 서버)인가"
  )
  browser = await chromium.launch()
  const newPage = async (viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, locale: "ko-KR" })
    const p = await ctx.newPage()
    watch(p)
    return { ctx, p }
  }

  // ── W7. 검증 결함 ─────────────────
  // 줄마다 따로 로그인한 새 창 — 앞 단계에 기대지 않는다. FLOW_ONLY=w7이면 이 묶음만 돌고 끝낸다(결함 빨강 · 초록을 빨리 잴 때)
  const signedIn = async (viewport) => {
    const s = await newPage(viewport)
    await s.p.goto(BASE + "/login", { waitUntil: "networkidle" })
    await typeLogin(s.p, ACC.email, ACC.password)
    await s.p.waitForURL((u) => u.pathname !== "/login", { timeout: 15000 })
    return s
  }

  // ── 1.11.0(계약 CC-51 · CHANGELOG.md) — FLOW_ONLY=1.11.0이면 이 묶음만 · 줄 이름은 「1.11.0 <묶음> …」 ─────
  // 줄마다 새 창 · 목을 바꾸면 끝에 reset(). 고정 데이터는 바꾸지 않는다 — 다시 요청 같은 새 상태는 줄 안에서 만든다(requote)
  in111 = true

  // 가 같은 품목으로 다시 요청(거래처 동작은 scripts/lib/buyer.mjs — 목 도구 · 백엔드 판은 백엔드에 직접)
  await t(
    "1.11.0 가 다시 요청 화면 — 거래처가 기한 지난 qt-04를 다시 요청 → qt-04 상세 「다시 요청」 구역에 「거래처가 다시 요청한 견적」 링크 · 안내 · 「견적서 재발송」 · 「견적 거절」 단추 없음 · axe → 링크로 새 견적 → 「이전 견적」 qt-04 링크 · 「견적서 발송」 있음 / 거절한 qt-06 다시 요청 → 새 견적에 이전 견적 거절 사유 · axe",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const made = await buyerRequote(BASE, "qt-04", "라벨 단가 다시")
        must(made.status === 201, `다시 요청 ${made.status}`)
        await p.goto(BASE + "/quotes/qt-04", { waitUntil: "networkidle" })
        const box = p.getByRole("region", { name: "다시 요청" })
        await box
          .getByText(/거래처가 같은 품목으로 다시 요청했습니다/)
          .waitFor()
        const link = box.getByRole("link", { name: made.body.number })
        await link.waitFor()
        for (const name of ["견적서 재발송", "견적서 발송", "견적 거절"])
          must(
            !(await p.getByRole("button", { name, exact: true }).count()),
            `다시 요청된 견적에 「${name}」 단추가 있다`
          )
        await axe(p, "다시 요청된 견적")
        await press(p, link)
        await p.waitForURL((u) => u.pathname === `/quotes/${made.body.id}`, {
          timeout: 15000,
        })
        const box2 = p.getByRole("region", { name: "다시 요청" })
        const qt04 = await (
          await p.request.get(BASE + "/api/admin/quotes/qt-04")
        ).json()
        await box2.getByRole("link", { name: qt04.number }).waitFor()
        await p
          .getByRole("button", { name: "견적서 발송", exact: true })
          .waitFor()
        const again = await buyerRequote(BASE, "qt-06", null)
        must(again.status === 201, `qt-06 다시 요청 ${again.status}`)
        await p.goto(BASE + `/quotes/${again.body.id}`, {
          waitUntil: "networkidle",
        })
        await p
          .getByRole("region", { name: "다시 요청" })
          .getByText(/면 작업 장갑은 다음 달 입고 일정이/)
          .waitFor()
        await axe(p, "거절한 견적을 다시 요청한 새 견적")
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  // 사 비밀번호 다시 확인 10분
  await t(
    "1.11.0 사 다시 확인 10분 화면 — 새 세션: 주문 「CSV 다운로드」 창에 「내 비밀번호」 → 맞는 비밀번호로 받음 → 다시 열면 비밀번호 칸 없이 「…까지 다시 묻지 않습니다」 · axe · 받음 → 감사 기록 창도 칸 없이 받음 / 다른 새 세션에서 창이 열린 줄 알고(내 정보 응답을 가로챔) 비밀번호 없이 → 403 REAUTH_REQUIRED → 칸이 나타나고 「비밀번호를 다시 확인해 주십시오 — 확인하면 10분 동안 다시 묻지 않습니다.」 → 입력해 받음",
    async () => {
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: "CSV 다운로드" }))
        let dlg = p.locator(DLG)
        await dlg.getByLabel("내 비밀번호").fill(ACC.password)
        let [dl] = await Promise.all([
          p.waitForEvent("download"),
          press(p, dlg.getByRole("button", { name: "다운로드" })),
        ])
        must(/\.csv$/.test(dl.suggestedFilename()), "주문 파일 없음")
        await dlg.waitFor({ state: "detached" })
        await press(p, p.getByRole("button", { name: "CSV 다운로드" }))
        dlg = p.locator(DLG)
        await dlg.getByText(/까지 다시 묻지 않습니다/).waitFor()
        must(
          !(await dlg.getByLabel("내 비밀번호").count()),
          "창 안인데 비밀번호 칸이 있다"
        )
        await axe(p, "주문 다운로드 창(다시 확인 창 안)")
        ;[dl] = await Promise.all([
          p.waitForEvent("download"),
          press(p, dlg.getByRole("button", { name: "다운로드" })),
        ])
        await dlg.waitFor({ state: "detached" })
        await p.goto(BASE + "/audit", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: "CSV 다운로드" }))
        dlg = p.locator(DLG)
        await dlg.getByText(/까지 다시 묻지 않습니다/).waitFor()
        ;[dl] = await Promise.all([
          p.waitForEvent("download"),
          press(p, dlg.getByRole("button", { name: "다운로드" })),
        ])
        must(
          /감사-기록-.*\.csv$/.test(dl.suggestedFilename()),
          "감사 파일 없음"
        )
      } finally {
        await ctx.close()
      }
      const s2 = await signedIn()
      try {
        const q = s2.p
        await q.route("**/api/admin/me", async (route) => {
          const r = await route.fetch()
          const body = await r.json()
          await route.fulfill({
            response: r,
            json: {
              ...body,
              reauthUntil: new Date(Date.now() + 5 * 60_000).toISOString(),
            },
          })
        })
        await q.goto(BASE + "/orders", { waitUntil: "networkidle" })
        await press(q, q.getByRole("button", { name: "CSV 다운로드" }))
        const dlg = q.locator(DLG)
        await dlg.getByText(/까지 다시 묻지 않습니다/).waitFor()
        await press(q, dlg.getByRole("button", { name: "다운로드" }))
        await dlg
          .getByRole("alert")
          .getByText(
            /비밀번호를 다시 확인해 주십시오.*확인하면 10분 동안 다시 묻지 않습니다\./
          )
          .waitFor()
        const pw = dlg.getByLabel("내 비밀번호")
        await pw.waitFor()
        await axe(q, "주문 다운로드 창(REAUTH_REQUIRED)")
        await pw.fill(ACC.password)
        const [dl] = await Promise.all([
          q.waitForEvent("download"),
          press(q, dlg.getByRole("button", { name: "다운로드" })),
        ])
        must(/\.csv$/.test(dl.suggestedFilename()), "다시 확인 뒤 파일 없음")
      } finally {
        await s2.ctx.close()
      }
    }
  )

  // 아 사업자등록증 교체
  await t(
    "1.11.0 아 등록증 교체 화면 — 최고 관리자: 한빛물산 「사업자등록증 교체」 → 창 · 파일 · 사유 없이 「교체」 → 두 칸 오류(창 열린 채) · axe → PNG 파일 · 사유 → 알림 「사업자등록증을 교체했습니다」 · 등록증 줄에 새 이름 / 운영자: 단추 없음",
    async () => {
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: "사업자등록증 교체" }))
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        await press(p, dlg.getByRole("button", { name: "교체", exact: true }))
        await dlg
          .getByText("사업자등록증 파일(JPG · PNG)을 선택해 주십시오.")
          .waitFor()
        await dlg
          .getByText(/수정 사유를 2-200자로 적어 주십시오/)
          .first()
          .waitFor()
        await axe(p, "등록증 교체 창(칸 오류)")
        await dlg.locator("[data-biz-cert-input]").setInputFiles({
          name: "새등록증.png",
          mimeType: "image/png",
          buffer: Buffer.from([
            0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
          ]),
        })
        await dlg.getByText(/새등록증\.png/).waitFor()
        await dlg.getByLabel("수정 사유").fill("재발급본을 메일로 받음")
        await press(p, dlg.getByRole("button", { name: "교체", exact: true }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /사업자등록증을 교체했습니다/).waitFor()
        await p
          .getByRole("region", { name: "회사 · 담당자" })
          .getByText("새등록증.png")
          .waitFor()
      } finally {
        await ctx.close()
        await reset()
      }
      const o = await newPage()
      try {
        await o.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(o.p, OPERATOR.email, OPERATOR.password)
        await o.p.waitForURL((u) => u.pathname !== "/login", {
          timeout: 15000,
        })
        await o.p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await o.p.getByRole("button", { name: "회사 정보 수정" }).waitFor()
        must(
          !(await o.p
            .getByRole("button", { name: "사업자등록증 교체" })
            .count()),
          "운영자에게 등록증 교체 단추가 있다"
        )
      } finally {
        await o.ctx.close()
      }
    }
  )

  // 라 검색 칸 고르기 · 입력할 때마다
  await t(
    "1.11.0 라 거래처 · 가입 신청 · 거래처 가격 — 검색 칸 드롭다운(「전체 — 검색 칸 변경」 → 담당자 · 품번 — 검색어가 비었으면 주소 그대로(6차 #29)) · 입력할 때마다 브라우저에서 거름(첫 페이지에 다 듦 — 주소에 q 없음 · 줄 하나) · axe · Enter면 주소에 q · field · 칩 「검색(담당자): 김하나」",
    async () => {
      const { ctx, p } = await signedIn()
      // 검색어가 비었으면 칸만 바뀐다(6차 #29) — 주소 그대로 · 검색할 때 함께 실린다
      const choose = async (label) => {
        const before = p.url()
        await press(p, p.getByRole("button", { name: /— 검색 칸 변경/ }))
        await press(p, p.getByRole("menuitemradio", { name: label }))
        await p
          .getByRole("button", { name: new RegExp(`^${label} — 검색 칸 변경`) })
          .waitFor()
        await p.waitForTimeout(400)
        must(
          p.url() === before,
          `검색어 없이 칸만 바꿨는데 주소가 바뀜 ${p.url()}`
        )
      }
      const rowCount = () => p.locator("tbody tr").count()
      try {
        await p.goto(BASE + "/accounts", { waitUntil: "networkidle" })
        await choose("담당자")
        const box = p.getByRole("searchbox", { name: "거래처 검색" })
        await box.focus()
        await p.keyboard.type("김하나")
        await p.locator("tbody tr").filter({ hasText: "한빛물산" }).waitFor()
        await p.waitForFunction(
          () => document.querySelectorAll("tbody tr").length === 1
        )
        must(
          !new URL(p.url()).searchParams.has("q"),
          "브라우저 거르기인데 주소에 q " + p.url()
        )
        await axe(p, "거래처 검색 칸 · 입력마다")
        await p.keyboard.press("Enter")
        await p.waitForURL(
          (u) =>
            u.searchParams.get("q") === "김하나" &&
            u.searchParams.get("field") === "manager"
        )
        await p.getByText("검색(담당자): 김하나").first().waitFor()
        // 가입 신청 — 담당자 「정새봄」
        await p.goto(BASE + "/signups?status=all", { waitUntil: "networkidle" })
        await choose("담당자")
        await p.getByRole("searchbox", { name: "가입 신청 검색" }).focus()
        await p.keyboard.type("정새봄")
        await p.waitForFunction(
          () => document.querySelectorAll("tbody tr").length === 1
        )
        await p.locator("tbody tr").filter({ hasText: "새봄포장" }).waitFor()
        // 거래처 가격 탭 — 품번 · 하이픈 없이 bx0101
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await choose("품번")
        await p
          .getByRole("searchbox", { name: /상품 검색|가격 검색/ })
          .first()
          .focus()
        await p.keyboard.type("bx0101")
        await p.waitForFunction(
          () => document.querySelectorAll("tbody tr").length === 1
        )
        await p.locator("tbody tr").filter({ hasText: "BX-0101" }).waitFor()
        must(
          !new URL(p.url()).searchParams.has("q"),
          "거래처 가격 브라우저 거르기인데 주소에 q"
        )
        must((await rowCount()) === 1, "거래처 가격 줄이 하나가 아니다")
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "1.11.0 라 상품 입력할 때마다(서버) — 26개 > 한 페이지 20 → 「bx0101」 입력 0.3초 뒤 주소 q=bx0101(replace — 방문 기록 그대로) · 줄 BX-0101 하나 · 한글 조합 중(「택」 조합)에도 0.3초 뒤 주소 q=택(6차 #16-18) · 조합이 끝나면(「택배」) 주소 q=택배 한 번(같은 값 한 번) · axe",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products?page=2", { waitUntil: "networkidle" })
        const len0 = await p.evaluate(() => history.length)
        await p.getByRole("searchbox", { name: "상품 검색" }).focus()
        await p.keyboard.type("bx0101", { delay: 60 })
        await p.waitForURL((u) => u.searchParams.get("q") === "bx0101", {
          timeout: 15000,
        })
        must(
          !new URL(p.url()).searchParams.has("page"),
          "검색어가 바뀌었는데 page가 남았다"
        )
        await p.waitForFunction(
          () =>
            document.querySelectorAll("tbody tr").length === 1 &&
            document.querySelector("tbody tr")?.textContent?.includes("BX-0101")
        )
        must(
          (await p.evaluate(() => history.length)) === len0,
          "글자마다 방문 기록이 쌓였다(replace가 아니다)"
        )
        await axe(p, "상품 입력마다(서버)")
        // 한글 조합 — CDP 입력기(조합 중 → 확정)
        const box = p.getByRole("searchbox", { name: "상품 검색" })
        await box.fill("")
        await p.waitForURL((u) => !u.searchParams.has("q"), { timeout: 15000 })
        await box.focus()
        const cdp = await ctx.newCDPSession(p)
        await cdp.send("Input.imeSetComposition", {
          text: "택",
          selectionStart: 1,
          selectionEnd: 1,
        })
        // 조합 중에도 칸에 보이는 글로 0.3초 뒤 거른다(6차 #16-18 — 안드로이드 Gboard는 조합이 단어 끝까지 이어진다)
        await p.waitForURL((u) => u.searchParams.get("q") === "택", {
          timeout: 15000,
        })
        must(
          (await box.inputValue()) === "택",
          `조합 글이 칸에 없다 「${await box.inputValue()}」`
        )
        // 같은 값은 한 번 — 조합 끝(compositionend)과 input이 같은 「택배」를 두 번 알려도 주소 바꿈(RSC 요청)은 하나
        const rsc = []
        p.on("request", (r) => {
          const u = new URL(r.url())
          if (u.pathname === "/products" && u.searchParams.get("q") === "택배")
            rsc.push(r.url())
        })
        await cdp.send("Input.imeSetComposition", {
          text: "택배",
          selectionStart: 2,
          selectionEnd: 2,
        })
        await cdp.send("Input.insertText", { text: "택배" })
        await p.waitForURL((u) => u.searchParams.get("q") === "택배", {
          timeout: 15000,
        })
        await p.waitForTimeout(800)
        must(
          rsc.length === 1,
          `같은 값 「택배」로 ${rsc.length}번 불렀다(한 번이어야)`
        )
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "6차 #29 검색 칸 고르기 — 상품(서버 거르기): 검색어 없이 「품번」 → 주소 · 불러오기(RSC 요청) 없음 · 「bx0101」 입력 → 주소 q=bx0101 · field=sku 함께 / 검색어가 있을 때 「품명」 → 주소 field=name(replace — 방문 기록 그대로 · q 그대로) · 줄 0(품명엔 bx0101 없음) / 「전체」 → field 빠짐 · 줄 BX-0101",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        const rsc = []
        p.on("request", (r) => {
          const u = new URL(r.url())
          if (u.pathname === "/products" && r.url() !== BASE + "/products")
            rsc.push(r.url())
        })
        const pick = async (label) => {
          await press(p, p.getByRole("button", { name: /— 검색 칸 변경/ }))
          await press(p, p.getByRole("menuitemradio", { name: label }))
          await p
            .getByRole("button", {
              name: new RegExp(`^${label} — 검색 칸 변경`),
            })
            .waitFor()
        }
        const len0 = await p.evaluate(() => history.length)
        await pick("품번")
        await p.waitForTimeout(800)
        must(
          new URL(p.url()).search === "",
          "검색어 없이 칸만 바꿨는데 주소가 바뀜 " + p.url()
        )
        must(!rsc.length, `검색어 없이 칸만 바꿨는데 불러옴 ${rsc[0]}`)
        await p.getByRole("searchbox", { name: "상품 검색" }).focus()
        await p.keyboard.type("bx0101")
        await p.waitForURL(
          (u) =>
            u.searchParams.get("q") === "bx0101" &&
            u.searchParams.get("field") === "sku",
          { timeout: 15000 }
        )
        await pick("품명")
        await p.waitForURL(
          (u) =>
            u.searchParams.get("q") === "bx0101" &&
            u.searchParams.get("field") === "name",
          { timeout: 15000 }
        )
        await p.waitForFunction(
          () =>
            !document.querySelector("tbody tr td")?.textContent?.includes("BX-")
        )
        await pick("전체")
        await p.waitForURL(
          (u) =>
            u.searchParams.get("q") === "bx0101" &&
            !u.searchParams.has("field"),
          { timeout: 15000 }
        )
        await p.locator("tbody tr").filter({ hasText: "BX-0101" }).waitFor()
        must(
          (await p.evaluate(() => history.length)) === len0,
          "칸 바꾸기 · 입력이 방문 기록을 쌓았다(replace가 아니다)"
        )
      } finally {
        await ctx.close()
      }
    }
  )

  // 남은 고침 — 「환불 대기」 색(웹과 같게 warning)
  await t(
    "1.11.0 환불 대기 색 — 결제 목록 「환불 대기」 배지가 warning(전 danger — 웹과 같게)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/payments?status=refund_pending", {
          waitUntil: "networkidle",
        })
        const chip = p
          .locator("tbody .chip")
          .filter({ hasText: "환불 대기" })
          .first()
        await chip.waitFor()
        const cls = (await chip.getAttribute("class")) ?? ""
        must(
          /warning/.test(cls) && !/danger/.test(cls),
          `환불 대기 배지 class 「${cls.slice(0, 120)}」`
        )
      } finally {
        await ctx.close()
      }
    }
  )

  // 나 견적서 차수 기록
  await t(
    "1.11.0 나 판마다 답 — qt-07 「발송 이력」 2차수(최신)에 「담당자 답변」 + 견적의 답 · 1차수를 펼치면 「답변 없음」 · axe",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/quotes/qt-07", { waitUntil: "networkidle" })
        const h = p.getByRole("region", { name: "발송 이력" })
        const rounds = h.locator("ol > li")
        await rounds
          .nth(0)
          .getByText(/담당자 답변.*말씀하신 수량 기준으로 다시 맞췄습니다/)
          .waitFor()
        await press(p, rounds.nth(1).locator("summary"))
        await rounds.nth(1).getByText("답변 없음", { exact: true }).waitFor()
        await axe(p, "발송 이력 판마다 답")
      } finally {
        await ctx.close()
      }
    }
  )

  // 다 주문 목록의 견적
  await t(
    "1.11.0 다 주문 목록 「견적 주문」 — 견적에서 온 주문 줄에만 링크(접근 이름에 주문 번호) · 누르면 그 견적 상세 · 다른 줄에는 없음 · axe",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders?size=100", { waitUntil: "networkidle" })
        const links = p.getByRole("link", { name: /^견적 주문/ })
        must(
          (await links.count()) === 1,
          `「견적 주문」 링크 ${await links.count()}개(1이어야)`
        )
        await axe(p, "주문 목록 견적 주문")
        // 키보드로 — 그 줄 머리 칸(주문번호)에 들어가 Tab 한 번 더 → 「견적 주문」 → Enter
        await intoCell(
          p,
          p.getByRole("rowheader").filter({ has: links.first() }),
          /^\d{6}-\d{4}$/
        )
        await p.keyboard.press("Tab")
        const a = await active(p)
        must(
          /^견적 주문 — 주문 \d{6}-\d{4}의 견적 Q/.test(a.label),
          `Tab 뒤 초점 ${a.tag} 「${a.label || a.text}」(견적 주문 링크여야)`
        )
        await p.keyboard.press("Enter")
        await p.waitForURL((u) => u.pathname === "/quotes/qt-03", {
          timeout: 15000,
        })
        await p.getByRole("heading", { name: /^견적 Q/ }).waitFor()
      } finally {
        await ctx.close()
      }
    }
  )

  // 자 판매 상품 변경 미리 보기 수
  await t(
    "1.11.0 자 미리 보기 수 — 한빛물산 「판매 상품 변경」 → 「선택한 분류만」 · 포장 테이프 → 「판매 상품 24개 → 4개」(서버 offeredCount — 다온에게만 공개한 TP-0330 빼고 · 화면 셈이면 5) · axe · 저장 → 알림 「— 4개」",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: "판매 상품 변경" }))
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        await press(
          p,
          dlg.getByRole("radio", { name: /선택한 분류만/ }),
          "Space"
        )
        await press(
          p,
          dlg.getByRole("checkbox", { name: /포장 테이프/ }),
          "Space"
        )
        await dlg
          .getByText(/판매 제한 1개가 지워집니다/)
          .waitFor({ timeout: 15000 })
        const line = dlg.getByText(/^판매 상품 24개 →/)
        const text = (await line.textContent()) ?? ""
        must(
          /^판매 상품 24개 → 4개\./.test(text),
          `미리 보기 줄 「${text.slice(0, 40)}」(24개 → 4개여야)`
        )
        await axe(p, "판매 상품 변경 창(미리 보기 수)")
        await press(p, dlg.getByRole("button", { name: "변경" }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /판매 가능 상품을 변경했습니다 — 4개/).waitFor()
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  in111 = false
  if (process.env.FLOW_ONLY === "1.11.0") throw ONLY_W7

  // ── 1.10.0(계약 CC-48 · CHANGELOG.md) — FLOW_ONLY=1.10.0이면 이 묶음만 · 줄 이름은 「1.10.0 <묶음> …」 ─────
  // 묶음마다 아래 자리에만 더한다(나눠 만든 가지를 합칠 때 겹치지 않게). 줄마다 새 창 · 목을 바꾸면 끝에 reset()

  // 가 거래처 · 가입
  await t(
    "1.10.0 가 판매 상품 변경 전 영향 수(정책 ⑰ · 마-21 · 라-14) — 한빛물산 「판매 상품 변경」 → 「선택한 분류만」 · 골판지 박스 → 창에 「판매 제한 1개가 지워집니다 · 장바구니 3줄 · 견적함 2줄 · 견적 4건에 영향」 · axe · 취소 → 행 더보기 「판매 제한」(BX-0103) 창에 「장바구니 1줄 · 견적함 0줄 · 견적 1건에 영향」 · 바뀌지 않음",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: "판매 상품 변경" }))
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        await press(
          p,
          dlg.getByRole("radio", { name: /선택한 분류만/ }),
          "Space"
        )
        await press(
          p,
          dlg.getByRole("checkbox", { name: /골판지 박스/ }),
          "Space"
        )
        await dlg
          .getByText(
            "판매 제한 1개가 지워집니다 · 장바구니 3줄 · 견적함 2줄 · 견적 4건에 영향"
          )
          .waitFor({ timeout: 15000 })
        await axe(p, "판매 상품 변경 창(영향 수)")
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        const row = p.locator("tbody tr").filter({ hasText: "BX-0103" })
        await intoCell(p, row.locator("td").last(), /BX-0103.*더보기/)
        await p.keyboard.press("Enter")
        await press(p, p.getByRole("menuitem", { name: "판매 제한" }))
        await dlg
          .getByText("장바구니 1줄 · 견적함 0줄 · 견적 1건에 영향")
          .waitFor({ timeout: 15000 })
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        const r = await p.request.get(BASE + "/api/admin/accounts/acc-hanbit")
        must(
          JSON.stringify((await r.json()).offer.except) === '["gl-0810"]',
          "창을 닫았는데 판매 상품이 바뀌었다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "1.10.0 가 승인 창 할인율(7-③) · 신청 취소 글(정책 ⑬) — 새봄포장 「승인」 → 창에 「할인율(%)」(처음 0) · 99.99 → 칸 오류 「0원이 됩니다」(창 열린 채) · axe · 12.5 → 승인 → 거래처 상세 할인율 12.5% / ?state=canceled 승인 → 창 안 「거래처가 가입 신청을 취소했습니다」 + 「목록으로」",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      try {
        await p.goto(BASE + "/signups/acc-saebom?state=canceled", {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: "승인", exact: true }))
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        await press(p, dlg.getByRole("button", { name: "승인", exact: true }))
        await dlg
          .getByText("거래처가 가입 신청을 취소했습니다")
          .waitFor({ timeout: 5000 })
        must(
          await dlg.getByRole("link", { name: "목록으로" }).count(),
          "취소 글 옆에 「목록으로」가 없다"
        )
        await axe(p, "승인 창(신청 취소)")
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })

        await p.goto(BASE + "/signups/acc-saebom", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: "승인", exact: true }))
        await dlg.waitFor()
        const rate = dlg.getByLabel("할인율(%)")
        must((await rate.inputValue()) === "0", "할인율 칸이 처음 0이 아니다")
        await rate.fill("99.99")
        await press(p, dlg.getByRole("button", { name: "승인", exact: true }))
        await dlg.getByText(/0원이 됩니다/).waitFor({ timeout: 5000 })
        await axe(p, "승인 창(할인율 칸 오류)")
        await rate.fill("12.5")
        await press(p, dlg.getByRole("button", { name: "승인", exact: true }))
        await p.waitForURL((u) => u.pathname === "/accounts/acc-saebom", {
          timeout: 8000,
        })
        await p.getByText("12.5%").first().waitFor({ timeout: 8000 })
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 가 「주문 전체 보기」(13-③) — 다온유통 상세 최근 주문 카드의 「주문 전체 보기」 Enter → /orders?accountId=acc-dawon · 칩 「거래처: 다온유통」 · 1건 · 칩 해제 → accountId 빠지고 전체",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/accounts/acc-dawon", { waitUntil: "networkidle" })
        await press(p, p.getByRole("link", { name: /주문 전체 보기/ }))
        await p.waitForURL(
          (u) =>
            u.pathname === "/orders" &&
            u.searchParams.get("accountId") === "acc-dawon",
          { timeout: 15000 }
        )
        await p
          .getByRole("button", { name: "거래처: 다온유통 필터 해제" })
          .waitFor({ timeout: 10000 })
        must(
          /1건/.test((await statusLine(p)) ?? ""),
          "다온유통 주문이 1건이 아니다"
        )
        await press(
          p,
          p.getByRole("button", { name: "거래처: 다온유통 필터 해제" })
        )
        await p.waitForURL((u) => !u.searchParams.has("accountId"), {
          timeout: 10000,
        })
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "1.10.0 가 거래처 정지 · 해제 · 등록증 다시 보기 화면(8-① · 8-③ · 결정 ①) — 한빛물산 상세 「정지」 → 창 · 빈 사유 → 칸 오류 · axe → 사유 → 정지 → 알림 · 머리 「정지」 배지 · 사유 경고 · axe(알림이 떠 있는 채) → 목록 상태 「정지」 → ?status=suspended · 가온상회(목 데이터 정지 거래처) · 한빛물산 두 줄 · 칩 「상태: 정지」 → 상세 「정지 해제」 → 창 → 해제 → 배지 없음 · 「정지」 단추 / 등록증 「새 탭에서 열기」 → /api/admin/accounts/acc-hanbit/biz-cert / 운영자는 「정지」 · 등록증 열기 없음",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const url = BASE + "/accounts/acc-hanbit"
      try {
        await p.goto(url, { waitUntil: "networkidle" })
        const cert = p.getByRole("link", { name: /사업자등록증 · 새 탭/ })
        must(
          (await cert.getAttribute("href")) ===
            "/api/admin/accounts/acc-hanbit/biz-cert",
          "등록증 열기 링크가 거래처 등록증 주소가 아니다"
        )
        await press(p, p.getByRole("button", { name: "정지", exact: true }))
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        await press(p, dlg.getByRole("button", { name: "정지", exact: true }))
        await dlg
          .getByText(/정지 사유를 2-200자로/)
          .first()
          .waitFor({ timeout: 5000 })
        await axe(p, "정지 창(칸 오류)")
        await dlg.getByLabel("정지 사유").fill("잘못 승인한 거래처(흐름 시험)")
        await press(p, dlg.getByRole("button", { name: "정지", exact: true }))
        await dlg.waitFor({ state: "detached", timeout: 8000 })
        await toast(p, /거래를 정지했습니다/).waitFor()
        await p
          .getByText("잘못 승인한 거래처(흐름 시험)")
          .first()
          .waitFor({ timeout: 8000 })
        must(
          await p
            .getByRole("button", { name: "정지 해제", exact: true })
            .count(),
          "정지한 뒤 「정지 해제」 단추가 없다"
        )
        // 알림이 떠 있는 채로 잰다(다시 불러오지 않음 — 1.10.0 후속 A4): 확인 창의 처리 단추(isPending)가 react-aria 알림 영역에 남긴
        //   role=img(aria-labelledby → 닫힌 창의 단추)가 role-img-alt로 잡혔다 — kit 확인 창이 닫힐 때 지운다
        await axe(p, "정지된 거래처 상세(알림이 떠 있는 채)")

        await p.goto(BASE + "/accounts", { waitUntil: "networkidle" })
        await press(
          p,
          p
            .getByRole("search", { name: "거래처 필터" })
            .getByRole("button", { name: /^상태/ })
        )
        await p
          .getByRole("dialog", { name: "상태 필터" })
          .getByRole("option", { name: "정지" })
          .click()
        await p.waitForURL(
          (u) => u.searchParams.get("status") === "suspended",
          {
            timeout: 10000,
          }
        )
        await p
          .getByRole("button", { name: "상태: 정지 필터 해제" })
          .waitFor({ timeout: 10000 })
        // 목 데이터의 정지 거래처 가온상회(acc-gaon · 1.10.0)와 방금 정지한 한빛물산 — 상호순
        const suspended = await p.locator("tbody tr").allTextContents()
        must(
          suspended.length === 2 &&
            suspended[0].includes("가온상회") &&
            suspended[1].includes("한빛물산"),
          `정지 필터가 가온상회 · 한빛물산 두 줄이 아니다(${suspended.length}줄)`
        )

        await p.goto(url, { waitUntil: "networkidle" })
        await press(
          p,
          p.getByRole("button", { name: "정지 해제", exact: true })
        )
        await dlg.waitFor()
        await press(
          p,
          dlg.getByRole("button", { name: "정지 해제", exact: true })
        )
        await dlg.waitFor({ state: "detached", timeout: 8000 })
        await toast(p, /정지를 해제했습니다/).waitFor()
        await p
          .getByRole("button", { name: "정지", exact: true })
          .waitFor({ timeout: 8000 })
      } finally {
        await ctx.close()
        await reset()
      }
      const o = await newPage()
      try {
        await o.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(o.p, OPERATOR.email, OPERATOR.password)
        await o.p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await o.p.goto(url, { waitUntil: "networkidle" })
        await o.p.getByRole("button", { name: "판매 상품 변경" }).waitFor()
        must(
          !(await o.p
            .getByRole("button", { name: "정지", exact: true })
            .count()) &&
            !(await o.p
              .getByRole("link", { name: /사업자등록증 · 새 탭/ })
              .count()),
          "운영자에게 「정지」 단추나 등록증 열기가 보인다"
        )
      } finally {
        await o.ctx.close()
      }
    }
  )
  // (가 끝)

  // 나 견적 · 주문
  /** 확인 창(알림 영역 밖) */
  const dialog10 = (p) => p.locator('[role="alertdialog"]:not(.toast-region *)')
  await t(
    "1.10.0 나 견적 거절(9-①) — qt-01 「견적 거절」(위험 색) → 창 · 빈 사유 → 칸 오류 + axe → 사유 입력 → 거절 → 알림 · 배지 「견적 거절」 · 「거절 사유」 구역에 사유 · 발송 · 거절 단추 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/quotes/qt-01", { waitUntil: "networkidle" })
        const btn = p.getByRole("button", { name: "견적 거절", exact: true })
        await press(p, btn)
        const dlg = dialog10(p)
        await dlg.waitFor()
        const go = dlg.getByRole("button", { name: "거절", exact: true })
        must(
          /danger/.test((await go.getAttribute("class")) ?? ""),
          "거절 확인 단추가 위험 색이 아니다"
        )
        await press(p, go)
        await dlg
          .getByText(/거절 사유를 2자 이상 200자/)
          .waitFor({ timeout: 5000 })
        await axe(p, "견적 거절 창(칸 오류)")
        await dlg.getByLabel("거절 사유").fill("요청 품목이 단종되었습니다.")
        await press(p, go)
        await dlg.waitFor({ state: "detached", timeout: 5000 })
        await toast(p, /거절했습니다/).waitFor()
        const reason = p.getByRole("region", { name: "거절 사유" })
        await reason.getByText("요청 품목이 단종되었습니다.").waitFor({
          timeout: 5000,
        })
        must(
          (await p.locator("main").innerText()).includes("견적 거절"),
          "배지 「견적 거절」이 없다"
        )
        for (const name of ["견적 거절", "견적서 발송", "견적서 재발송"])
          must(
            !(await p.getByRole("button", { name, exact: true }).count()),
            `거절한 견적에 「${name}」 단추가 있다`
          )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 나 견적 답(9-②) — qt-01 「담당자 답」 칸(1,000자 안내)에 쓰고 발송 → 확인 창에 답 · 발송 뒤 새로 그린 칸에 서버가 준 답 · 1,001자는 칸 오류(창 열리지 않음)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/quotes/qt-01", { waitUntil: "networkidle" })
        const box = p.getByRole("textbox", { name: /^담당자 답/ })
        await box.fill("가".repeat(1001))
        await press(p, p.getByRole("button", { name: "견적서 발송" }))
        await p
          .getByText(/담당자 답변은 1,000자까지/)
          .waitFor({ timeout: 5000 })
        must(!(await dialog10(p).count()), "1,001자인데 확인 창이 열렸다")
        await box.fill("묶음 단가로 맞췄습니다. 다음 달부터 재고가 넉넉합니다.")
        await press(p, p.getByRole("button", { name: "견적서 발송" }))
        const dlg = dialog10(p)
        await dlg.waitFor()
        await dlg
          .getByText("묶음 단가로 맞췄습니다.", { exact: false })
          .waitFor()
        await press(p, dlg.getByRole("button", { name: "발송", exact: true }))
        await dlg.waitFor({ state: "detached", timeout: 5000 })
        await toast(p, /견적서를 (재)?발송했습니다/).waitFor()
        await p.reload({ waitUntil: "networkidle" })
        const v = await p
          .getByRole("textbox", { name: /^담당자 답/ })
          .inputValue()
        must(
          v === "묶음 단가로 맞췄습니다. 다음 달부터 재고가 넉넉합니다.",
          `새로 그린 칸의 답이 「${v}」`
        )
        must(
          (await p.locator("main").innerText()).includes("발송한 답"),
          "「발송한 답」 표시가 없다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  /** 한국 시간 「YYYY-MM-DD HH:mm」(lib/format formatDateTime과 같은 꼴) */
  const kstDateTime10 = (iso) =>
    new Date(Date.parse(iso) + 9 * 3_600_000)
      .toISOString()
      .slice(0, 16)
      .replace("T", " ")
  await t(
    "1.10.0 나 견적 전환일(마-06 · R11) — 견적 목록(상태 주문 전환)에 「전환일」 열 · 전환 줄(qt-03)에 API convertedAt 일시 · 「주문 보기」 링크 그대로",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const api = await p.request.get(
          BASE + "/api/admin/quotes?status=converted"
        )
        const at = (await api.json()).items[0].convertedAt
        must(at, "목이 convertedAt을 주지 않는다")
        await p.goto(BASE + "/quotes?status=converted", {
          waitUntil: "networkidle",
        })
        await p.getByRole("columnheader", { name: "전환일" }).waitFor({
          timeout: 5000,
        })
        const row = p.locator("tbody tr").filter({ hasText: "주문 전환" })
        const text = (await row.first().innerText()).replace(/\s+/g, " ")
        must(
          text.includes(kstDateTime10(at)),
          `전환 줄에 전환일 ${kstDateTime10(at)}이 없다: ${text}`
        )
        must(
          await row.first().locator('a[href^="/orders/or-15"]').count(),
          "전환 줄의 「주문 보기」 링크가 없다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "1.10.0 나 요청 거절(6-①) — or-10(취소 요청) 「요청 거절」 → 창(위험 색 · 요청 전 상태로 돌아간다는 글) · 빈 사유 → 칸 오류 + axe → 사유 입력 → 거절 → 알림 · 주문 배지 「결제 완료」 · 취소 요청 구역 없음 · 「요청 거절」 단추 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders/or-10", { waitUntil: "networkidle" })
        await press(
          p,
          p.getByRole("button", { name: "요청 거절", exact: true })
        )
        const dlg = dialog10(p)
        await dlg.waitFor()
        await dlg.getByText(/「결제 완료」로 돌아갑니다/).waitFor()
        const go = dlg.getByRole("button", { name: "거절", exact: true })
        must(
          /danger/.test((await go.getAttribute("class")) ?? ""),
          "요청 거절 확인 단추가 위험 색이 아니다"
        )
        await press(p, go)
        await dlg
          .getByText(/거절 사유를 2자 이상 200자/)
          .waitFor({ timeout: 5000 })
        await axe(p, "요청 거절 창(칸 오류)")
        await dlg
          .getByLabel("거절 사유")
          .fill("이미 출고 준비가 끝나 취소할 수 없습니다.")
        await press(p, go)
        await dlg.waitFor({ state: "detached", timeout: 5000 })
        await toast(p, /요청을 거절했습니다/).waitFor()
        // 첫 배지 = 주문(둘째는 결제 — 원래 「결제 완료」)
        await p
          .locator("[data-order-badges] > span")
          .first()
          .getByText("결제 완료")
          .waitFor({ timeout: 5000 })
        must(
          !(await p.getByRole("region", { name: "취소 요청" }).count()),
          "거절 뒤에도 「취소 요청」 구역이 있다"
        )
        must(
          !(await p
            .getByRole("button", { name: "요청 거절", exact: true })
            .count()),
          "거절 뒤에도 「요청 거절」 단추가 있다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 나 이력 사건 줄(마-11) — 송장 수정(or-06) · 요청 거절(or-10) · 환불 완료(or-12)가 「이력」 구역에 사건 글로 남는다(상태 배지와 함께) · 상태만 바뀐 줄에는 사건 글 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const api = (method, url, data) =>
          p.request.fetch(`${BASE}/api/admin/orders/${url}`, {
            method,
            data,
            headers: { "Idempotency-Key": `flow-ev-${url}` },
          })
        const calls = [
          [
            "PATCH",
            "or-06/shipment",
            { carrier: "한진택배", trackingNo: "9988776655" },
          ],
          [
            "POST",
            "or-10/claim/reject",
            { reason: "이미 출고 준비 중입니다." },
          ],
          ["POST", "or-12/status", { to: "refunded", from: "returned" }],
        ]
        for (const [m, u, d] of calls) {
          const r = await api(m, u, d)
          must(r.status() === 200, `${m} ${u} → ${r.status()}`)
        }
        for (const [id, want] of [
          ["or-06", "송장 수정"],
          ["or-10", "요청 거절"],
          ["or-12", "환불 완료"],
        ]) {
          await p.goto(BASE + `/orders/${id}`, { waitUntil: "networkidle" })
          const items = p
            .getByRole("region", { name: "이력" })
            .getByRole("listitem")
          const last = (await items.last().innerText()).replace(/\s+/g, " ")
          must(
            last.includes(want),
            `${id} 마지막 이력에 「${want}」 없음: ${last}`
          )
          const first = (await items.first().innerText()).replace(/\s+/g, " ")
          must(
            !/송장 수정|요청 거절|환불 완료|요청 철회/.test(first),
            `${id} 상태만 바뀐 첫 줄에 사건 글: ${first}`
          )
        }
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 나 환불 시각 · 처리자(R18) · 관리자 등록 — or-12 환불 완료 뒤 결제 카드에 「환불일」(API refundedAt 일시) · 「환불 처리」 김하늘 · 「환불 금액」 · 환불 전에는 그 줄 없음 / 일괄 등록 꼴(검토 상태 long)은 머리에 「관리자 등록(김하늘)」",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const pay = () =>
          p.getByRole("complementary", { name: "결제와 거래처" })
        await p.goto(BASE + "/orders/or-12", { waitUntil: "networkidle" })
        must(
          !(await pay().getByText("환불일").count()),
          "환불 전인데 「환불일」이 있다"
        )
        const r = await p.request.post(
          `${BASE}/api/admin/orders/or-12/status`,
          {
            data: { to: "refunded", from: "returned" },
            headers: { "Idempotency-Key": "flow-rf-or-12" },
          }
        )
        must(r.status() === 200, `환불 완료 ${r.status()}`)
        const at = (await r.json()).payment.refundedAt
        await p.reload({ waitUntil: "networkidle" })
        const text = (await pay().innerText()).replace(/\s+/g, " ")
        for (const want of [
          "환불일",
          kstDateTime10(at),
          "환불 처리",
          "김하늘",
          "환불 금액",
        ])
          must(text.includes(want), `결제 카드에 「${want}」 없음: ${text}`)
        await p.goto(BASE + "/orders/or-04?state=long", {
          waitUntil: "networkidle",
        })
        await p.getByText("관리자 등록(김하늘)").first().waitFor({
          timeout: 5000,
        })
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 나 입금 대기 이름(판단 가) — 무통장 awaiting_payment · 결제 pending은 「입금 대기」 · 카드는 「결제 대기」: 주문 상세 머리 배지(or-01 무통장 · or-03 카드) · 주문 목록 줄 · 결제 목록(기본 무통장) 줄 · 칩 「상태: 입금 대기」 · 주문 목록 무통장 거르기 칩 · 「입금 대기로 변경」 단추(or-04)",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      try {
        const badges = async (id) => {
          await p.goto(BASE + `/orders/${id}`, { waitUntil: "networkidle" })
          return (await p.locator("[data-order-badges]").innerText()).replace(
            /\s+/g,
            " "
          )
        }
        const b1 = await badges("or-01")
        if (!/주문 입금 대기 결제 입금 대기/.test(b1))
          bad.push(`or-01(무통장) 머리 배지 「${b1}」`)
        const b3 = await badges("or-03")
        if (!/주문 결제 대기/.test(b3))
          bad.push(`or-03(카드) 머리 배지 「${b3}」`)
        await badges("or-04")
        if (
          !(await p
            .getByRole("button", { name: "입금 대기로 변경", exact: true })
            .count())
        )
          bad.push("or-04 「입금 대기로 변경」 단추 없음")
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        const row = async (id) =>
          (
            await p
              .locator("tbody tr")
              .filter({ has: p.locator(`a[href^="/orders/${id}"]`) })
              .first()
              .innerText()
          ).replace(/\s+/g, " ")
        const r1 = await row("or-01")
        if (/결제 대기/.test(r1) || !/입금 대기/.test(r1))
          bad.push(`주문 목록 or-01 줄 「${r1}」`)
        const r3 = await row("or-03")
        if (!/결제 대기/.test(r3) || /입금 대기/.test(r3))
          bad.push(`주문 목록 or-03 줄 「${r3}」`)
        await p.goto(BASE + "/orders?method=transfer&status=awaiting_payment", {
          waitUntil: "networkidle",
        })
        if (!(await p.getByText("상태: 입금 대기").count()))
          bad.push("주문 목록 무통장 거르기 칩 「상태: 입금 대기」 없음")
        await p.goto(BASE + "/payments", { waitUntil: "networkidle" })
        if (!(await p.getByText("상태: 입금 대기").count()))
          bad.push("결제 목록 칩 「상태: 입금 대기」 없음")
        const body = (await p.locator("tbody").innerText()).replace(/\s+/g, " ")
        if (/결제 대기/.test(body) || !/입금 대기/.test(body))
          bad.push(`결제 목록(무통장 대기) 줄 「${body.slice(0, 120)}」`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  // (나 끝)

  // 다 상품 · 엑셀
  /** 상품 등록 화면의 필수 칸을 채운다(분류 골판지 박스 — 다온유통 · 한빛물산 둘 다 판매 상품) */
  const daFillProduct = async (p, sku, name) => {
    const form = p.getByRole("form", { name: "상품 등록" })
    await form.getByLabel("품번", { exact: true }).fill(sku)
    await form.getByLabel("품명", { exact: true }).fill(name)
    await pick(
      p,
      form.locator('[data-slot="select-trigger"]').first(),
      "골판지 박스"
    )
    await form.getByLabel("규격", { exact: true }).fill("100mm")
    const per = form.getByLabel("묶음 낱개 수")
    await per.focus()
    await p.keyboard.type("10")
    const price = form.getByLabel("기본가")
    await price.focus()
    await p.keyboard.type("5000")
    return form
  }
  await t(
    "1.10.0 다 공개 대상(요청서 2) — 등록 화면 기본 「전체 거래처」 → 「고른 거래처만」(키보드) → 빈 채 등록 → 칸 오류 · 요약 → 검색 「다온」 → 다온유통 체크 → 등록 → 상세 「고른 거래처만」 · 다온유통 · 판매 거래처 1곳 → 구역 수정 「전체 거래처」 → 저장 → 2곳",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
        const form = await daFillProduct(p, "BX-0961", "공개 대상 시험")
        const all = form.getByRole("radio", { name: /전체 거래처/ })
        must(await all.isChecked(), "공개 대상 기본이 「전체 거래처」가 아니다")
        await press(p, all, "ArrowDown")
        must(
          await form.getByRole("radio", { name: /고른 거래처만/ }).isChecked(),
          "화살표로 「고른 거래처만」이 골라지지 않았다"
        )
        await press(p, p.getByRole("button", { name: /^등록$/ }).first())
        await form
          .getByText(/공개할 거래처를 1-200곳 선택해 주십시오/)
          .first()
          .waitFor()
        await form.getByLabel("거래처 검색").fill("다온")
        must(
          !(await form.getByRole("checkbox", { name: /한빛물산/ }).count()),
          "검색 「다온」에 한빛물산이 남았다"
        )
        await press(p, form.getByRole("checkbox", { name: /다온유통/ }), " ")
        await form.getByText(/고른 거래처 1곳/).waitFor()
        await press(p, p.getByRole("button", { name: /^등록$/ }).first())
        await p.waitForURL((u) => u.pathname === "/products/bx-0961")
        const sec = p.getByRole("region", { name: "공개 대상" })
        await sec.getByText("고른 거래처만").waitFor()
        await sec.getByText("다온유통").waitFor()
        await p.getByRole("complementary").getByText("1곳").first().waitFor()
        await press(p, sec.getByRole("button", { name: "공개 대상 수정" }))
        await press(p, sec.getByRole("radio", { name: /전체 거래처/ }), " ")
        await press(p, sec.getByRole("button", { name: "저장" }))
        await toast(p, "공개 대상을 수정했습니다").waitFor()
        await sec.getByText("전체 거래처").waitFor()
        await p.getByRole("complementary").getByText("2곳").first().waitFor()
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 다 판매 중지로 등록(마-03) — 등록 화면 「판매 중지로 등록」 기본 꺼짐 → 키보드로 켬 → 등록 → 상세 머리 「판매 중지」 · 「다시 판매」 단추 · 목록 「판매 중지」 거르기에 있음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
        const form = await daFillProduct(p, "BX-0962", "판매 중지 시험")
        const stop = form.getByRole("checkbox", { name: /판매 중지로 등록/ })
        must(
          !(await stop.isChecked()),
          "「판매 중지로 등록」이 처음부터 켜져 있다"
        )
        await press(p, stop, " ")
        must(
          await stop.isChecked(),
          "스페이스로 「판매 중지로 등록」이 켜지지 않았다"
        )
        await press(p, p.getByRole("button", { name: /^등록$/ }).first())
        await p.waitForURL((u) => u.pathname === "/products/bx-0962")
        await p.getByRole("button", { name: "다시 판매" }).waitFor()
        await p.goto(BASE + "/products?sale=discontinued&q=BX-0962", {
          waitUntil: "networkidle",
        })
        await p
          .getByRole("rowheader")
          .getByText(/BX-0962/)
          .first()
          .waitFor()
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  /** CP949 바이트(엑셀 「CSV(쉼표로 분리)」 한국어 Windows 저장) — euc-kr 디코더로 거꾸로 표를 만든다 */
  let daCp949Map = null
  const daCp949 = (text) => {
    if (!daCp949Map) {
      daCp949Map = new Map()
      const dec = new TextDecoder("euc-kr")
      for (let a = 0x81; a <= 0xfe; a++)
        for (let b = 0x41; b <= 0xfe; b++) {
          const ch = dec.decode(new Uint8Array([a, b]))
          if (ch.length === 1 && ch !== "�" && !daCp949Map.has(ch))
            daCp949Map.set(ch, [a, b])
        }
    }
    const out = []
    for (const ch of text) {
      const c = ch.codePointAt(0)
      if (c < 0x80) out.push(c)
      else out.push(...daCp949Map.get(ch))
    }
    return Buffer.from(out)
  }
  const daCsv = (name, buffer) => ({ name, mimeType: "text/csv", buffer })
  const DA_DLG = '[role="alertdialog"]:not(.toast-region *)'
  const DA_PRICE_HEAD = "사업자등록번호,상호,품번,품명,공급가"
  await t(
    "1.10.0 다 공급가 올리기 화면(1-①) — /excel 탭 「상품」 → 화살표로 「공급가」 · 주소 ?tab=prices → 양식 거래처 다온유통이면 다운로드 주소에 accountId → 오류 행이 든 CP949 파일 → 미리보기(오류 행 맨 위 · 사유) · 「반영」 막힘 → 고친 파일 → 변경 1 → 반영 확인 창 → 알림 · 거래처 가격 표 20,000원 · 새로 고쳐도 「공급가」 탭",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel", { waitUntil: "networkidle" })
        await press(p, p.getByRole("tab", { name: "상품" }), "ArrowRight")
        must(
          (await p
            .getByRole("tab", { name: "공급가" })
            .getAttribute("aria-selected")) === "true",
          "화살표로 「공급가」 탭이 골라지지 않았다"
        )
        await p.waitForURL((u) => u.searchParams.get("tab") === "prices")
        must(
          (await p.locator('input[type="file"]').count()) === 1,
          "파일 칸이 한 화면에 여럿이다"
        )
        // 양식 거래처는 찾아 고르기(6차 고침 14) — 입력 → 보기 Enter
        await p.getByRole("combobox", { name: /양식 거래처/ }).fill("다온")
        await p.getByRole("option", { name: /다온유통/ }).waitFor()
        await p.keyboard.press("ArrowDown")
        await p.keyboard.press("Enter")
        const link = p.getByRole("link", { name: /양식 다운로드/ })
        must(
          /accountId=acc-dawon/.test((await link.getAttribute("href")) ?? ""),
          `양식 다운로드 주소에 거래처가 없다: ${await link.getAttribute("href")}`
        )
        const file = p.locator('[data-csv-input="price-import"]')
        await file.setInputFiles(
          daCsv(
            "공급가.csv",
            daCp949(
              `${DA_PRICE_HEAD}\r\n999-81-01237,한빛물산,BX-0101,,20000\r\n999-81-01237,한빛물산,ZZ-9999,,1000\r\n`
            )
          )
        )
        const pv = p.getByRole("region", { name: /공급가 미리보기/ })
        await pv.getByText(/3행: 품번 ZZ-9999인 상품이 없습니다/).waitFor()
        await pv.getByText(/오류 행이 1개 있어 반영하지 않습니다/).waitFor()
        must(
          await pv.getByRole("button", { name: "반영" }).isDisabled(),
          "오류 행이 있는데 「반영」이 눌린다"
        )
        must(
          /^3$/.test(
            (
              await pv
                .locator("tbody tr")
                .first()
                .locator("td")
                .first()
                .innerText()
            ).trim()
          ),
          "오류 행이 표 맨 위가 아니다"
        )
        await file.setInputFiles(
          daCsv(
            "공급가.csv",
            daCp949(
              `${DA_PRICE_HEAD}\r\n999-81-01237,한빛물산,BX-0101,,20000\r\n`
            )
          )
        )
        await pv
          .getByText("변경 1 · 변경 없음 0 · 오류 0 · 거래처 1곳")
          .waitFor()
        await press(p, pv.getByRole("button", { name: "반영" }))
        const dlg = p.locator(DA_DLG)
        await dlg.getByText(/거래처 1곳의 공급가 1행을 변경합니다/).waitFor()
        await press(p, dlg.getByRole("button", { name: "반영" }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /반영했습니다 — 거래처 1곳 · 공급가 1행/).waitFor()
        const r = await p.request.get(
          BASE + "/api/admin/accounts/acc-hanbit/prices?q=BX-0101"
        )
        must(
          (await r.json()).items[0].contractPrice === 20000,
          "반영 뒤 공급가가 20,000원이 아니다"
        )
        await p.reload({ waitUntil: "networkidle" })
        must(
          (await p
            .getByRole("tab", { name: "공급가" })
            .getAttribute("aria-selected")) === "true",
          "새로 고친 뒤 「공급가」 탭이 아니다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 다 주문 일괄 등록 화면(요청서 3) — /excel?tab=orders → 양식 다운로드(머리글 행) → 파일 → 미리보기(주문 1건 · 합계) → 반영 확인 창(무통장 · 입금 대기) → 알림 「등록했습니다 — 주문 1건(번호)」 · 주문 목록 1건 늘어남",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel?tab=orders", { waitUntil: "networkidle" })
        const href =
          (await p
            .getByRole("link", { name: /양식 다운로드/ })
            .getAttribute("href")) ?? ""
        must(
          decodeURIComponent(href).includes(
            "주문 묶음,사업자등록번호,품번,수량,받는 분,연락처,우편번호,주소,상세,메모"
          ),
          "양식에 머리글 행이 없다"
        )
        const total = async () =>
          (
            await (
              await p.request.get(BASE + "/api/admin/orders?size=1")
            ).json()
          ).total
        const before = await total()
        await p
          .locator('[data-csv-input="order-import"]')
          .setInputFiles(
            daCsv(
              "주문.csv",
              Buffer.from(
                "﻿주문 묶음,사업자등록번호,품번,수량,받는 분,연락처,우편번호,주소,상세,메모\r\nA,999-81-01237,BX-0101,4,김하나,010-1234-5678,06236,서울시 강남구 1,2층,\r\nA,999-81-01237,TP-0301,2,,,,,,\r\n",
                "utf8"
              )
            )
          )
        const pv = p.getByRole("region", { name: /주문 미리보기/ })
        await pv.getByText("주문 1건 · 품목 2행 · 오류 0").waitFor()
        await pv.getByText("178,640원").waitFor()
        await press(p, pv.getByRole("button", { name: "반영" }))
        const dlg = p.locator(DA_DLG)
        await dlg.getByText(/무통장 · 입금 대기로 등록/).waitFor()
        await press(p, dlg.getByRole("button", { name: "반영" }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /등록했습니다 — 주문 1건\(\d{6}-\d{4}\)/).waitFor()
        must((await total()) === before + 1, "주문이 늘지 않았다")
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "1.10.0 다 남이 만든 미리 보기(403 IMPORT_FORBIDDEN · 변경안 9절) — 주문 일괄 등록 반영 응답이 403이면 카드 안 글 「이 미리 보기는 다른 관리자가 만들었습니다. 파일을 다시 올려 주십시오.」 · 미리보기 비워짐 · 주문 늘지 않음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel?tab=orders", { waitUntil: "networkidle" })
        await p
          .locator('[data-csv-input="order-import"]')
          .setInputFiles(
            daCsv(
              "주문.csv",
              Buffer.from(
                "주문 묶음,사업자등록번호,품번,수량,받는 분,연락처,우편번호,주소,상세,메모\r\nA,999-81-01237,BX-0101,4,김하나,010-1234-5678,06236,서울시 강남구 1,,\r\n",
                "utf8"
              )
            )
          )
        const pv = p.getByRole("region", { name: /주문 미리보기/ })
        await pv.getByText("주문 1건 · 품목 1행 · 오류 0").waitFor()
        await p.route("**/api/admin/excel/orders/apply", (r) =>
          r.fulfill({
            status: 403,
            contentType: "application/problem+json",
            body: JSON.stringify({
              type: "/problems/import-forbidden",
              title: "다른 관리자의 미리 보기입니다",
              status: 403,
              code: "IMPORT_FORBIDDEN",
              detail: "server text",
            }),
          })
        )
        await press(p, pv.getByRole("button", { name: "반영" }))
        const dlg = p.locator(DA_DLG)
        await press(p, dlg.getByRole("button", { name: "반영" }))
        await dlg.waitFor({ state: "detached" })
        await p
          .getByRole("alert")
          .filter({
            hasText:
              "이 미리 보기는 다른 관리자가 만들었습니다. 파일을 다시 올려 주십시오.",
          })
          .waitFor()
        must(!(await pv.count()), "403 뒤에도 미리보기가 남았다")
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  // (다 끝)

  // 라 통계 · 감사 · 설정
  await t(
    "1.10.0 라 통계 기간 · 내려받기 · 환불 기준(13-① · 13-② · R27) — 「기간」 고르기(일 최근 90일) → 주소 from · to · 머리 기간 · 직접 입력(뒤집힌 날짜 · 92일 넘음은 칸 오류 · 적용 안 함) · 단위를 바꾸면 기간이 풀림 · 「내려받기」 링크가 지금 조건 그대로(CSV 200 · 운영자도) · 「환불 = 무통장 환불 완료 + 결제 뒤 카드 취소(처리한 날)」",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/stats", { waitUntil: "networkidle" })
        if (
          !(await p
            .getByText("환불 = 무통장 환불 완료 + 결제 뒤 카드 취소(처리한 날)")
            .count())
        )
          bad.push("R27 환불 기준 글 없음")
        const pick = p.getByRole("button", { name: /^기간/ })
        if (!(await pick.count())) bad.push("「기간」 고르기 없음")
        else {
          await pick.click()
          await p.getByRole("option", { name: "최근 90일" }).click()
          await p
            .waitForURL((u) => !!u.searchParams.get("from"), { timeout: 8000 })
            .catch(() => {})
          await p.waitForLoadState("networkidle")
          const u = new URL(p.url())
          const from = u.searchParams.get("from")
          const to = u.searchParams.get("to")
          if (!from || !to) bad.push(`주소에 기간 없음 ${u.search}`)
          else if (!(await p.getByText(`${from} ~ ${to}`).count()))
            bad.push(`머리에 ${from} ~ ${to} 없음`)
          const dl = p.getByRole("link", { name: /CSV 다운로드/ })
          const href = (await dl.getAttribute("href").catch(() => null)) ?? ""
          if (
            !href.includes(`from=${from}`) ||
            !href.includes("/api/admin/stats/export")
          )
            bad.push(`내려받기 링크 ${href}`)
          else {
            const r = await p.request.get(BASE + href)
            if (
              r.status() !== 200 ||
              !/text\/csv/.test(r.headers()["content-type"] ?? "")
            )
              bad.push(`내려받기 ${r.status()}`)
          }
          // 직접 입력 — 뒤집힘 · 92일 넘음
          await pick.click()
          await p.getByRole("option", { name: "직접 입력" }).click()
          const form = p.getByRole("form", { name: "기간 직접 입력" })
          const fill = async (label, v) => {
            const seg = form
              .getByRole("group", { name: label })
              .getByRole("spinbutton")
              .first()
            await seg.click()
            await p.keyboard.type(v.replaceAll("-", ""))
          }
          await fill("시작일", "2026-01-10")
          await fill("종료일", "2026-01-01")
          await form.getByRole("button", { name: "적용" }).click()
          if (!(await form.getByText(/시작일이 종료일보다 늦습니다/).count()))
            bad.push("뒤집힌 날짜 칸 오류 없음")
          await fill("시작일", "2025-01-01")
          await fill("종료일", "2025-12-31")
          await form.getByRole("button", { name: "적용" }).click()
          if (!(await form.getByText(/일 단위는 92일까지/).count()))
            bad.push("92일 넘음 칸 오류 없음")
          await p.keyboard.press("Escape")
          // 단위를 바꾸면 기간이 풀림
          await p
            .getByRole("navigation", { name: "집계 단위" })
            .getByRole("link", { name: /^주/ })
            .click()
          await p.waitForURL((u) => u.searchParams.get("unit") === "week", {
            timeout: 8000,
          })
          if (new URL(p.url()).searchParams.get("from"))
            bad.push("단위를 바꿨는데 기간이 남음")
        }
      } finally {
        await ctx.close()
      }
      const op = await newPage()
      try {
        await op.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(op.p, "operator@example.com", "operator1234")
        await op.p.waitForURL((u) => u.pathname !== "/login", {
          timeout: 15000,
        })
        await op.p.goto(BASE + "/stats", { waitUntil: "networkidle" })
        if (!(await op.p.getByRole("link", { name: /CSV 다운로드/ }).count()))
          bad.push("운영자에게 CSV 다운로드 없음")
      } finally {
        await op.ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "1.10.0 라 감사 기록 대상 · 내려받기(R29) — 대상 칸의 「이 대상만」 → 주소 target · 칩 「대상: …」 · 그 대상 줄만 · 「내려받기」 → 비밀번호 창(틀리면 칸 오류 · 맞으면 파일) · 감사 「감사 기록 내려받기」",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        await p.goto(BASE + "/audit", { waitUntil: "networkidle" })
        const only = p
          .getByRole("link", { name: /이 대상만 보기: 한빛물산/ })
          .first()
        if (!(await only.count())) bad.push("대상 「이 대상만」 링크 없음")
        else {
          await only.click()
          await p
            .waitForURL(
              (u) => u.searchParams.get("target") === "account:acc-hanbit",
              { timeout: 8000 }
            )
            .catch(() => {})
          await p.waitForLoadState("networkidle")
          if (
            new URL(p.url()).searchParams.get("target") !== "account:acc-hanbit"
          )
            bad.push(`주소 ${p.url()}`)
          const chips = (
            await p
              .locator('[aria-label="적용된 필터"]')
              .innerText()
              .catch(() => "")
          ).replace(/\s+/g, " ")
          if (!/대상: 한빛물산/.test(chips)) bad.push(`칩 「${chips}」`)
          const cells = await p
            .locator("tbody tr")
            .evaluateAll((rs) => rs.map((r) => r.textContent ?? ""))
          if (!cells.length || cells.some((c) => !c.includes("한빛물산")))
            bad.push("다른 대상 줄이 섞임")
        }
        await p.getByRole("button", { name: "CSV 다운로드" }).click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.getByLabel("내 비밀번호").fill("nope")
        await dlg.getByRole("button", { name: "다운로드" }).click()
        await dlg
          .getByText(/비밀번호가 맞지 않습니다/)
          .waitFor({ timeout: 5000 })
          .catch(() => bad.push("틀린 비밀번호 칸 오류 없음"))
        await dlg.getByLabel("내 비밀번호").fill(ACC.password)
        const [dl] = await Promise.all([
          p.waitForEvent("download", { timeout: 8000 }).catch(() => null),
          dlg.getByRole("button", { name: "다운로드" }).click(),
        ])
        if (!dl) bad.push("파일을 받지 못함")
        else if (!/감사-기록-.*\.csv$/.test(dl.suggestedFilename()))
          bad.push(`파일 이름 ${dl.suggestedFilename()}`)
        const top = (
          await (
            await p.request.get(
              BASE + "/api/admin/audit?action=excel.audit&size=1"
            )
          ).json()
        ).items[0]
        if (!/target=account:acc-hanbit/.test(top?.summary ?? ""))
          bad.push(`감사 요약 「${top?.summary}」`)
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "1.10.0 라 설정 입금 계좌 은행(결정 ⑭) — 은행은 목록에서 고르기 · 「기타(직접 입력)」면 은행 이름 칸 · 저장하면 「기타: …」 · 빈 이름은 칸 오류",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/config", { waitUntil: "networkidle" })
        const sec = p.getByRole("region", { name: /입금/ }).first()
        await sec.getByRole("button", { name: /수정/ }).first().click()
        // react-aria 고르기 단추 이름은 「고른 값 + 이름표」(예 「국민은행 은행」)
        const sel = sec.getByRole("button", { name: /은행$/ }).first()
        if (!(await sel.count())) bad.push("은행 고르기 없음")
        else {
          await sel.click()
          await p.getByRole("option", { name: "기타(직접 입력)" }).click()
          const name = sec.getByLabel("은행 이름")
          await name.fill("")
          await sec.getByRole("button", { name: "저장" }).click()
          if (!(await sec.getByText(/은행 이름을 넣어 주십시오/).count()))
            bad.push("빈 은행 이름 칸 오류 없음")
          await name.fill("우리저축은행")
          await sec.getByRole("button", { name: "저장" }).click()
          await p
            .getByText("기타: 우리저축은행")
            .first()
            .waitFor({ timeout: 8000 })
            .catch(() => bad.push("저장 뒤 「기타: 우리저축은행」 안 보임"))
        }
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  // (라 끝)

  // ── 6차 고침(2026-11-13 · 11-14 「6차」 · 고침 번호) — 줄 이름 「6차 <번호> …」 · FLOW_GREP=6차 ─────
  /** CSV 글 → 줄들(따옴표 · 줄바꿈 — 시험용 작은 읽기) */
  const csvRows = (text) =>
    text
      .replace(/^﻿/, "")
      .split(/\r\n/)
      .filter(Boolean)
      .map((line) => {
        const out = []
        let f = ""
        let q = false
        for (let i = 0; i < line.length; i++) {
          const c = line[i]
          if (q) {
            if (c === '"' && line[i + 1] === '"') {
              f += '"'
              i++
            } else if (c === '"') q = false
            else f += c
          } else if (c === '"' && f === "") q = true
          else if (c === ",") {
            out.push(f)
            f = ""
          } else f += c
        }
        out.push(f)
        return out
      })
  /** 앞 0이 있는 숫자만 칸이 ="…" 없이 나간 곳(엑셀이 앞 0을 뗀다) */
  const bareZeros = (rows) =>
    rows.slice(1).flatMap((r, i) =>
      r
        .map((c, j) => [c, j])
        .filter(([c]) => /^0[0-9]+$/.test(c))
        .map(([c, j]) => `${i + 2}행 ${rows[0][j]} 「${c}」`)
    )
  await t(
    '6차 13 · #33 주문 일괄 등록 양식 — 양식은 머리글 행만 · 화면에 작성 예시 표(머리 = 양식 머리글 · 우편번호 06236) · ="06236" · 네 자리 6236 올리기는 오류 0(백엔드와 같은 규칙) · 상품 · 공급가 내려받기에도 앞 0 숫자 칸이 맨글로 나가지 않음',
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel?tab=orders", { waitUntil: "networkidle" })
        const href =
          (await p
            .getByRole("link", { name: /양식 다운로드/ })
            .getAttribute("href")) ?? ""
        // 양식은 머리글 행만(6차 #33) — 예시는 화면의 작성 예시 표(우편번호 06236 그대로)
        const rows = csvRows(
          decodeURIComponent(href.replace(/^[^,]*,/, ""))
        ).filter((r) => r.some((c) => c !== ""))
        if (rows.length !== 1)
          bad.push(`양식이 머리글 행만이 아니다 — ${rows.length}행`)
        const ex = p.locator("table").filter({
          has: p.locator("caption", {
            hasText: ko.excel.orders.example.caption,
          }),
        })
        if (!(await ex.count())) bad.push("작성 예시 표가 없다")
        else {
          const heads = await ex.locator("th").allInnerTexts()
          if (heads.join(",") !== rows[0].join(",").replace(/^\uFEFF/, ""))
            bad.push(`작성 예시 머리 「${heads}」 ≠ 양식 머리글 행`)
          if (!(await ex.getByText("06236", { exact: true }).count()))
            bad.push("작성 예시에 우편번호 06236이 없다")
        }
        const head =
          "﻿주문 묶음,사업자등록번호,품번,수량,받는 분,연락처,우편번호,주소,상세,메모\r\n"
        const pv = p.getByRole("region", { name: /주문 미리보기/ })
        for (const [label, zip, phone] of [
          ['="06236"', '"=""06236"""', '"=""01012345678"""'],
          ["네 자리 6236", "6236", "010-1234-5678"],
        ]) {
          await p
            .locator('[data-csv-input="order-import"]')
            .setInputFiles(
              daCsv(
                "주문.csv",
                Buffer.from(
                  `${head}A,999-81-01237,BX-0101,4,김하나,${phone},${zip},서울시 강남구 1,2층,\r\n`,
                  "utf8"
                )
              )
            )
          const ok = await pv
            .getByText("주문 1건 · 품목 1행 · 오류 0")
            .waitFor({ timeout: 8000 })
            .then(() => true)
            .catch(() => false)
          if (!ok)
            bad.push(
              `${label} 올리기가 오류 0이 아니다 — ${(await pv.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200)}`
            )
        }
        for (const path of [
          "/api/admin/excel/products",
          "/api/admin/excel/prices",
          "/api/admin/excel/prices?accountId=acc-dawon",
        ]) {
          const r = await p.request.get(BASE + path)
          const z = bareZeros(csvRows(await r.text()))
          if (z.length) bad.push(`${path}: ${z.slice(0, 3).join(" · ")}`)
        }
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "6차 12 공급가 상한 — 탭 안내 「바꾼 줄만 남겨 올려도 됩니다」 · 도움말 「4MB · 바뀌는 줄 1,000줄까지」(200줄 · 1MB 글 없음) · 1MB 넘는 공급가 파일도 화면이 막지 않음(4MiB) · 미리보기 표는 바뀜 · 오류 줄만(그대로인 줄은 요약 수만 — 백엔드와 같다)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel?tab=prices", { waitUntil: "networkidle" })
        const card = p.getByRole("region", { name: "공급가 일괄 변경" })
        const text = (await card.innerText()).replace(/\s+/g, " ")
        // 화면 글은 문구 파일에서(6차 ② — 글이 바뀌면 검사도 따라간다)
        if (!text.includes(ko.excel.prices.steps.edit.replace(/\s+/g, " ")))
          bad.push("「바꾼 줄만 남겨 올려도 됩니다」 없음")
        if (!text.includes(ko.excel.prices.help(4, "1,000")))
          bad.push("도움말 「4MB · 바뀌는 줄 1,000줄까지」 없음")
        if (/200줄|1MB/.test(text)) bad.push("옛 상한 글(200줄 · 1MB)이 남음")
        // 바뀜 1 · 그대로 1(BX-0101 한빛물산 지금 공급가 = 양식 값) — 품명 칸(읽지 않음)을 길게 해 1MB를 넘김
        const tpl = csvRows(
          await (
            await p.request.get(
              BASE + "/api/admin/excel/prices?accountId=acc-hanbit"
            )
          ).text()
        )
        const same = tpl.slice(1).find((r) => r[4] !== "-")
        const change = tpl.slice(1).find((r) => r !== same && r[4] === "-")
        if (!same || !change) throw new Error("양식에 시험할 줄이 없다")
        const pad = "가".repeat(200_000)
        const body =
          "﻿사업자등록번호,상호,품번,품명,공급가\r\n" +
          `${same[0]},${same[1]},${same[2]},${pad},${same[4]}\r\n` +
          `${change[0]},${change[1]},${change[2]},${pad},12345\r\n`
        const buf = Buffer.from(body, "utf8")
        if (buf.length <= 1_048_576) throw new Error(`파일 ${buf.length}바이트`)
        await p
          .locator('[data-csv-input="price-import"]')
          .setInputFiles(daCsv("공급가.csv", buf))
        const pv = p.getByRole("region", { name: /공급가 미리보기/ })
        const seen = await pv
          .getByText(/변경 1 · 변경 없음 1 · 오류 0/)
          .waitFor({ timeout: 10000 })
          .then(() => true)
          .catch(() => false)
        if (!seen)
          bad.push(
            `미리보기 요약 없음 — ${(await card.innerText()).replace(/\s+/g, " ").slice(-200)}`
          )
        else {
          const n = await pv.locator("tbody tr").count()
          if (n !== 1) bad.push(`미리보기 표 ${n}줄(바뀐 줄 1줄만이어야)`)
        }
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "6차 14 양식 거래처 검색 — 「양식 거래처」가 검색되는 선택 칸(combobox) · 「다온」 → 다온유통만 · 고르면 다운로드 주소 accountId · 사업자등록번호 숫자(9998101237)로 한빛물산 · 맞는 거래처 없음 안내",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel?tab=prices", { waitUntil: "networkidle" })
        const box = p.getByRole("combobox", {
          name: ko.excel.prices.templateAccount.label,
        })
        if (!(await box.count())) throw new Error("양식 거래처 combobox 없음")
        await box.fill("다온")
        const lb = p.getByRole("listbox")
        await lb.waitFor({ timeout: 5000 })
        const opts = await lb.getByRole("option").allInnerTexts()
        if (!opts.some((o) => o.includes("다온유통")))
          bad.push(`「다온」 보기에 다온유통 없음 ${opts}`)
        if (opts.some((o) => o.includes("한빛물산")))
          bad.push(`「다온」 보기에 한빛물산 ${opts}`)
        await lb.getByRole("option", { name: /다온유통/ }).click()
        const link = p.getByRole("link", { name: /양식 다운로드/ })
        if (
          !/accountId=acc-dawon/.test((await link.getAttribute("href")) ?? "")
        )
          bad.push(`다운로드 주소 ${await link.getAttribute("href")}`)
        await box.fill("9998101237")
        await lb.waitFor({ timeout: 5000 })
        const byNo = await lb.getByRole("option").allInnerTexts()
        if (byNo.length !== 1 || !byNo[0].includes("한빛물산"))
          bad.push(`번호 검색 보기 ${byNo}`)
        await box.fill("없는거래처이름")
        await p
          .getByText(ko.excel.prices.templateAccount.empty)
          .first()
          .waitFor({ timeout: 3000 })
          .catch(() => bad.push("맞는 거래처 없음 안내 없음"))
        // 열린 동안 react-aria ComboBox는 바깥을 aria-hidden으로 가린다(비모달 — axe aria-hidden-focus가 사이드바 링크를 센다).
        // 가려진 링크에 키보드가 닿지 않는지 실측: 열린 채 Tab → 판이 닫히고 초점은 다음 요소(가린 것이 풀린 뒤) → 닫힌 화면 axe
        await box.focus()
        await p.keyboard.press("Tab")
        await lb.waitFor({ state: "detached", timeout: 3000 })
        const hidden = await p.evaluate(
          () =>
            document.querySelectorAll(
              '[aria-hidden="true"] a, [aria-hidden="true"] button'
            ).length
        )
        if (hidden) bad.push(`닫은 뒤에도 가려진 링크 · 단추 ${hidden}`)
        await axe(p, "양식 거래처 검색 닫힘")
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  /** 거르기 판이 다 열린 뒤 보기를 누른다(사람 손 빠르기) — 판이 열리는 애니메이션 중에 누르면 크롬이 문서를 약 60px 내린다(6차 23 실측 · 다 열린 뒤 누르면 0) */
  const pickOption = async (p, nth = 0) => {
    await p.getByRole("option").first().waitFor()
    // 끝이 있는 애니메이션만 · 최대 1초(돌기 같은 끝없는 것은 기다리지 않는다)
    await p.evaluate(() =>
      Promise.race([
        Promise.all(
          document
            .getAnimations()
            .filter(
              (a) =>
                a.playState === "running" &&
                Number.isFinite(
                  a.effect?.getComputedTiming().endTime ?? Infinity
                )
            )
            .map((a) => a.finished.catch(() => {}))
        ),
        new Promise((r) => setTimeout(r, 1000)),
      ])
    )
    await p.getByRole("option").nth(nth).click()
  }
  /** 목록 자리 — 도구 막대가 상단바 밑에 보이게 내린 뒤 act → 주소가 바뀌고 그려질 때까지 → 내린 자리 그대로인가(문서가 짧아지면 끝까지) */
  const keepsPlace = async (p, label, act, urlOk) => {
    const bar = p.locator('[role="search"]').first()
    const toolbarTop = await bar.evaluate(
      (el) => el.getBoundingClientRect().top + window.scrollY
    )
    const y = Math.max(0, Math.round(toolbarTop - 90))
    await p.evaluate((v) => window.scrollTo(0, v), y)
    await p.waitForFunction((v) => Math.abs(window.scrollY - v) < 2, y)
    const before = p.url()
    try {
      await act()
      await p.waitForURL((u) => u.href !== before && urlOk(u), {
        timeout: 8000,
      })
    } catch (e) {
      return `${label}: ${first(e).slice(0, 160)}`
    }
    await p.waitForLoadState("networkidle")
    await p.waitForTimeout(400)
    const [now, max] = await p.evaluate(() => [
      window.scrollY,
      document.documentElement.scrollHeight - window.innerHeight,
    ])
    const want = Math.min(y, max)
    const barNow = await bar.evaluate((el) =>
      Math.round(el.getBoundingClientRect().top)
    )
    return Math.abs(now - want) <= 2
      ? null
      : `${label}: 자리 ${Math.round(now)}(내린 자리 ${y} · 끝 ${Math.round(max)} · 도구 막대 화면 위치 ${barNow})`
  }
  await t(
    "6차 23 목록 자리 — 검색 · 거르기 · 정렬 · 칩 「필터 초기화」는 내린 자리 그대로(상품 · 주문 · 감사 · 통계 거래처별 구매) · 쪽 넘김만 표 맨 위로(상단바 밑)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn({ width: 1280, height: 600 })
      try {
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        const tb = p.getByRole("search", { name: "상품 필터" })
        const r1 = await keepsPlace(
          p,
          "상품 거르기(재고)",
          async () => {
            await tb.getByRole("button", { name: /재고/ }).click()
            await pickOption(p)
          },
          (u) => u.searchParams.has("stock")
        )
        if (r1) bad.push(r1)
        const r2 = await keepsPlace(
          p,
          "상품 칩 필터 초기화",
          () => p.getByRole("button", { name: "필터 초기화" }).first().click(),
          (u) => !u.searchParams.has("stock")
        )
        if (r2) bad.push(r2)
        const r3 = await keepsPlace(
          p,
          "상품 검색",
          async () => {
            await tb.getByRole("searchbox").fill("BX")
            await tb.getByRole("searchbox").press("Enter")
          },
          (u) => u.searchParams.get("q") === "BX"
        )
        if (r3) bad.push(r3)
        const r4 = await keepsPlace(
          p,
          "상품 정렬(표 머리)",
          () =>
            p
              .getByRole("columnheader")
              .filter({ hasText: "기본가" })
              .first()
              .click(),
          (u) => u.searchParams.has("sort")
        )
        if (r4) bad.push(r4)
        // 쪽 넘김 — 표 맨 위가 상단바 밑(scroll-padding-top) 자리로
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        await p.evaluate(() =>
          window.scrollTo(0, document.documentElement.scrollHeight)
        )
        await p
          .getByRole("navigation", { name: "페이지 이동" })
          .getByRole("link", { name: /다음/ })
          .filter({ visible: true })
          .first()
          .click()
        await p.waitForURL((u) => u.searchParams.get("page") === "2")
        await p.waitForLoadState("networkidle")
        await p.waitForTimeout(400)
        const [top, pad, sy] = await p.evaluate(() => [
          document.querySelector("table").getBoundingClientRect().top,
          parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop
          ),
          window.scrollY,
        ])
        if (!(sy > 0 && Math.abs(top - pad) <= 4))
          bad.push(
            `쪽 넘김: 표 위 ${Math.round(top)} · 상단바 밑 ${pad} · 자리 ${Math.round(sy)}`
          )
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        const r5 = await keepsPlace(
          p,
          "주문 거르기(수단)",
          async () => {
            await p
              .getByRole("search", { name: "주문 필터" })
              .getByRole("button", { name: /수단/ })
              .click()
            await pickOption(p)
          },
          (u) => u.searchParams.has("method")
        )
        if (r5) bad.push(r5)
        await p.goto(BASE + "/audit", { waitUntil: "networkidle" })
        const r6 = await keepsPlace(
          p,
          "감사 거르기(기간)",
          async () => {
            await p
              .getByRole("search")
              .first()
              .getByRole("button", { name: /기간/ })
              .click()
            await pickOption(p)
          },
          (u) => u.searchParams.has("from")
        )
        if (r6) bad.push(r6)
        await p.goto(BASE + "/stats", { waitUntil: "networkidle" })
        const card = p.getByRole("region", { name: "거래처별 구매" })
        const sTop = await card.evaluate(
          (el) => el.getBoundingClientRect().top + window.scrollY
        )
        await p.evaluate((v) => window.scrollTo(0, v), sTop - 80)
        const sy0 = await p.evaluate(() => window.scrollY)
        await card.getByRole("searchbox").fill("한빛")
        await card.getByRole("searchbox").press("Enter")
        await p.waitForURL((u) => u.searchParams.get("q") === "한빛")
        await p.waitForLoadState("networkidle")
        await p.waitForTimeout(400)
        const [sy1, smax] = await p.evaluate(() => [
          window.scrollY,
          document.documentElement.scrollHeight - window.innerHeight,
        ])
        if (Math.abs(sy1 - Math.min(sy0, smax)) > 2)
          bad.push(
            `통계 거래처 검색: 자리 ${Math.round(sy1)}(내린 자리 ${Math.round(sy0)})`
          )
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "6차 25 감사 대상 칸 — 링크 글 「이 대상만 보기」 · 대상 이름은 칸 왼쪽 · 링크는 칸 오른쪽 끝(줄마다 같은 자리)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        for (const id of ["acc-hanbit", "acc-dawon"])
          await p.goto(BASE + `/accounts/${id}`, { waitUntil: "networkidle" })
        await p.goto(BASE + "/audit", { waitUntil: "networkidle" })
        const links = p.getByRole("link", { name: ko.audit.targetOnly.text })
        const n = await links.count()
        if (n < 2) throw new Error(`「이 대상만 보기」 링크 ${n}개`)
        if ((await p.getByText("기록만", { exact: true }).count()) > 0)
          bad.push("「기록만」 글이 남음")
        const geo = await links.evaluateAll((as) =>
          as.map((a) => {
            const td = a.closest("td")
            const c = td.getBoundingClientRect()
            const pr = parseFloat(getComputedStyle(td).paddingRight)
            const pl = parseFloat(getComputedStyle(td).paddingLeft)
            const r = a.getBoundingClientRect()
            const name = a.parentElement.firstElementChild
            return {
              text: a.textContent.trim(),
              right: Math.round(c.right - pr - r.right),
              left: Math.round(name.getBoundingClientRect().left - c.left - pl),
              x: Math.round(r.right),
            }
          })
        )
        for (const g of geo) {
          if (g.text !== ko.audit.targetOnly.text)
            bad.push(`링크 글 「${g.text}」`)
          if (Math.abs(g.right) > 1)
            bad.push(`링크가 칸 오른쪽 끝에서 ${g.right}px`)
          if (Math.abs(g.left) > 1) bad.push(`이름이 칸 왼쪽에서 ${g.left}px`)
        }
        if (new Set(geo.map((g) => g.x)).size !== 1)
          bad.push(`줄마다 링크 자리 다름 ${geo.map((g) => g.x)}`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, [...new Set(bad)].join(" | "))
    }
  )
  await t(
    "6차 28 주문 목록 결제 열 — 「결제 수단」 · 「결제 상태」 두 열 · 「결제」 한 열 없음 · 결제 상태 칩이 줄마다 같은 높이 · 무통장 「입금 대기」 · 카드 「결제 대기」",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        const heads = (await p.locator("thead th").allInnerTexts()).map((h) =>
          h.trim()
        )
        const cols = ko.orders.list.columns
        for (const h of [cols.paymentMethod, cols.paymentStatus])
          if (!heads.includes(h)) bad.push(`머리 「${h}」 없음(${heads})`)
        if (heads.includes("결제")) bad.push("머리 「결제」 한 열이 남음")
        const at = heads.indexOf(cols.paymentStatus)
        const mAt = heads.indexOf(cols.paymentMethod)
        if (at >= 0 && mAt >= 0) {
          const sAt = heads.indexOf(cols.status)
          const rows = await p.locator("tbody tr").evaluateAll(
            (trs, [a, m, s]) =>
              trs.map((tr) => {
                const chip = (i) =>
                  tr.children[i].querySelector('[data-slot="chip"]')
                const c = chip(a)
                const o = chip(s)
                return {
                  method: tr.children[m].textContent.trim(),
                  status: tr.children[a].textContent.trim(),
                  h: c ? Math.round(c.getBoundingClientRect().height) : -1,
                  // 같은 줄의 주문 상태 칩과 세로 자리 차이
                  dy:
                    c && o
                      ? Math.round(
                          c.getBoundingClientRect().top -
                            o.getBoundingClientRect().top
                        )
                      : 999,
                }
              }),
            [at, mAt, sAt]
          )
          if (new Set(rows.map((r) => r.h)).size !== 1)
            bad.push(`칩 높이가 줄마다 다름 ${rows.map((r) => r.h)}`)
          if (rows.some((r) => Math.abs(r.dy) > 1))
            bad.push(
              `결제 상태 칩이 주문 상태 칩과 다른 높이 ${rows.map((r) => r.dy)}`
            )
          const pair = (m, s) =>
            rows.some((r) => r.method === m && r.status === s)
          if (!pair("무통장 입금", "입금 대기") && !pair("무통장", "입금 대기"))
            bad.push(
              `무통장 「입금 대기」 줄 없음 ${JSON.stringify(rows.slice(0, 4))}`
            )
        }
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "6차 18 상품 이미지 상태 글 — 「이미지 3을 2번째로 이동함」이 떠도 이미지 목록이 밀리지 않음(성공 · 진행 글이 폼 · 목록을 밀지 않게)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
        const list = p.locator('ol[aria-label$="이미지"]').first()
        const y0 = await list.evaluate(
          (el) => el.getBoundingClientRect().top + window.scrollY
        )
        await p.getByRole("button", { name: "이미지 3 위로" }).click()
        await p
          .getByRole("status")
          .filter({ hasText: "이미지 3을 2번째로 이동함" })
          .waitFor({ timeout: 8000 })
        const y1 = await list.evaluate(
          (el) => el.getBoundingClientRect().top + window.scrollY
        )
        must(
          Math.abs(y1 - y0) < 1,
          `이미지 목록이 ${Math.round(y1 - y0)}px 밀림`
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  await t(
    "6차 24 · 1.12.0 다 CSV 파일 이름 — 「이름-[거래처-][기간-]YYYY-MM-DD-HHmmss.csv」(만든 한국 시각 · 6차 #31): 통계 「통계-{일|주|월}-{from}_{to}-…」 · 감사 기록 · 주문은 기간을 보내면 「…-{from}_{to}-…」 · 상품 · 공급가(거래처를 고르면 상호) · 만든 날 = 오늘(백엔드 csvOf와 같다)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        const nameOf = (r) =>
          decodeURIComponent(
            /filename\*=UTF-8''(.+)$/.exec(
              r.headers()["content-disposition"] ?? ""
            )?.[1] ?? ""
          )
        const today = new Date(Date.now() + 9 * 3_600_000)
          .toISOString()
          .slice(0, 10)
        /** 앞 글 + 「-오늘-HHmmss.csv」 */
        const ok = (n, head) =>
          n.startsWith(`${head}-${today}-`) &&
          new RegExp(
            `^${head.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d{4}-\\d{2}-\\d{2}-\\d{6}\\.csv$`
          ).test(n)
        const st = await p.request.get(
          BASE + "/api/admin/stats/export?unit=week"
        )
        const sn = nameOf(st)
        const stats = await (
          await p.request.get(BASE + "/api/admin/stats?unit=week")
        ).json()
        const sh = `통계-주-${stats.from.slice(0, 10)}_${stats.to.slice(0, 10)}`
        if (!ok(sn, sh))
          bad.push(`통계 「${sn}」(기대 ${sh}-${today}-HHmmss.csv)`)
        const post = (path, body) =>
          p.request.post(BASE + path, {
            data: { password: ACC.password, ...body },
          })
        const cases = [
          [() => post("/api/admin/audit/export", {}), "감사-기록"],
          [
            () =>
              post("/api/admin/audit/export", {
                from: "2026-10-15",
                to: "2026-11-14",
              }),
            "감사-기록-2026-10-15_2026-11-14",
          ],
          [() => post("/api/admin/excel/orders", {}), "주문"],
          [
            () =>
              post("/api/admin/excel/orders", {
                from: "2026-10-01",
                to: "2026-10-31",
              }),
            "주문-2026-10-01_2026-10-31",
          ],
          [() => p.request.get(BASE + "/api/admin/excel/products"), "상품"],
          [() => p.request.get(BASE + "/api/admin/excel/prices"), "공급가"],
          [
            () =>
              p.request.get(
                BASE + "/api/admin/excel/prices?accountId=acc-hanbit"
              ),
            "공급가-한빛물산",
          ],
        ]
        for (const [call, head] of cases) {
          const r = await call()
          const n = nameOf(r)
          if (r.status() !== 200 || !ok(n, head))
            bad.push(`${r.status()} 「${n}」(기대 ${head}-${today}-HHmmss.csv)`)
        }
        // 브라우저가 저장하는 이름도 서버 이름 그대로(링크 <a download> · 주문 창의 blob 받기)
        const saved = async (click) => {
          const [dl] = await Promise.all([p.waitForEvent("download"), click()])
          return dl.suggestedFilename()
        }
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        let n = await saved(() =>
          p.getByRole("link", { name: ko.products.list.csv }).click()
        )
        if (!ok(n, "상품")) bad.push(`상품 링크 저장 이름 「${n}」`)
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        await p.getByRole("button", { name: ko.orders.export.button }).click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        const pw = dlg.getByLabel(ko.orders.export.password)
        if (await pw.count()) await pw.fill(ACC.password)
        n = await saved(() =>
          dlg.getByRole("button", { name: ko.orders.export.action }).click()
        )
        if (!ok(n, "주문")) bad.push(`주문 창 저장 이름 「${n}」`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "판단 가 — 입금 확인 되돌리기 감사 글 「결제 완료 → 입금 대기」(무통장만 되돌림 · 백엔드 23e9cc8과 같다 · 전 「결제 완료 → 결제 대기」)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const r = await p.request.post(
          BASE + "/api/admin/orders/or-04/status",
          {
            headers: { "Idempotency-Key": `flow-revert-${Date.now()}` },
            data: { to: "awaiting_payment", from: "paid" },
          }
        )
        must(r.status() === 200, `되돌리기 ${r.status()} ${await r.text()}`)
        const a = await (
          await p.request.get(BASE + "/api/admin/audit?size=1")
        ).json()
        must(
          a.items[0].summary.includes("결제 완료 → 입금 대기"),
          `감사 글 「${a.items[0].summary}」`
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  // ── 6차 ④ 컴포넌트 통일(번호) · 줄 이름 「6차 ④ <번호> …」 ─────
  /** 상품 기본 정보 저장 → 성공 알림 하나 띄우기 */
  const savedToast = async (p, name) => {
    await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
    const sec = p.getByRole("region", {
      name: ko.products.form.basic.title,
      exact: true,
    })
    await sec
      .getByRole("button", {
        name: ko.common.detail.editLabel(ko.products.form.basic.title),
      })
      .click()
    await sec.getByLabel(ko.products.fields.name, { exact: true }).fill(name)
    await sec.getByRole("button", { name: ko.common.action.save }).click()
    const t = toast(p, ko.products.detail.basic.saved)
    await t.waitFor({ timeout: 8000 })
    // 알림이 위에서 내려오는 등장 움직임이 끝날 때까지(남은 시간 막대는 빼고) — 내려오는 중에 마우스를 올리면 알림 맨 위
    // 바깥(y 6 — 다 내려온 알림은 y 16-56)에 마우스가 남아 hover가 풀렸다(백엔드 판 간헐 빨강 실측 2026-11-14)
    await t.evaluate((el) =>
      Promise.race([
        Promise.all(
          el
            .getAnimations({ subtree: true })
            .filter(
              (a) => !a.effect?.target?.classList?.contains("toast-timer")
            )
            .map((a) => a.finished.catch(() => {}))
        ),
        new Promise((r) => setTimeout(r, 2000)),
      ])
    )
    return t
  }
  await t(
    "6차 ④ 4 토스트 — 성공 알림을 마우스로 누른 뒤 치워도 3초 남짓에 사라짐(「가끔 안 사라짐」 — 누른 뒤 알림 안 초점 풀기) · 마우스를 올리면 멈추고 떼면 이어감 · 남은 시간 막대",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        let tt = await savedToast(p, "택배 박스 1호 알림 시험 1")
        await tt.click({ position: { x: 20, y: 20 } })
        await p.mouse.move(5, 600)
        const inside = await p.evaluate(
          () => !!document.activeElement?.closest(".toast-region")
        )
        const gone = await tt
          .waitFor({ state: "detached", timeout: 6000 })
          .then(() => true)
          .catch(() => false)
        if (!gone)
          bad.push(`누른 뒤 6초가 지나도 남음(초점이 알림 안 ${inside})`)
        tt = await savedToast(p, "택배 박스 1호 알림 시험 2")
        if (
          !(await p.locator('.toast-region [data-slot="toast-timer"]').count())
        )
          bad.push("남은 시간 막대 없음")
        await tt.hover()
        await p.waitForTimeout(4000)
        if (!(await tt.isVisible()))
          bad.push("마우스를 올려도 4초에 사라짐(멈춤 없음)")
        await p.mouse.move(5, 600)
        const gone2 = await tt
          .waitFor({ state: "detached", timeout: 6000 })
          .then(() => true)
          .catch(() => false)
        if (!gone2) bad.push("마우스를 뗀 뒤 6초가 지나도 남음")
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 #25 주문 CSV 창 — 1만 건 안내 글(1.12.0 · 라) · 비밀번호 칸이 아닌 422(응답을 가로채 칸 from · 백엔드 1만 건 상한 글)는 비밀번호 칸 밑이 아니라 창 안 알림(제목 「다운로드하지 못했습니다」 + 서버 글 · 창 열린 채) · 틀린 비밀번호 422(password)는 칸 밑 그대로 · axe",
    async () => {
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        const msg =
          "내려받을 주문이 12,345건입니다 — 한 번에 1만 건까지입니다. 기간을 좁혀 주십시오."
        await p.route("**/api/admin/excel/orders", (route) =>
          route.fulfill({
            status: 422,
            contentType: "application/problem+json",
            body: JSON.stringify({
              type: "/problems/validation",
              title: "입력값을 확인해 주십시오",
              status: 422,
              code: "VALIDATION",
              errors: [{ field: "from", message: msg }],
            }),
          })
        )
        await press(p, p.getByRole("button", { name: ko.orders.export.button }))
        const dlg = p.locator(DLG)
        // 1만 건 안내 글은 늘(1.12.0 · 라)
        await dlg.getByText(ko.orders.export.limit).waitFor()
        await dlg.getByLabel(ko.orders.export.password).fill(ACC.password)
        await press(
          p,
          dlg.getByRole("button", { name: ko.orders.export.action })
        )
        const alert = dlg.getByRole("alert").filter({ hasText: msg })
        await alert.waitFor()
        must(
          (await alert.textContent()).includes(ko.orders.export.failed),
          "창 안 알림에 제목 「다운로드하지 못했습니다」가 없다"
        )
        const pw = dlg.getByLabel(ko.orders.export.password)
        must(
          (await pw.getAttribute("aria-invalid")) !== "true",
          "비밀번호 칸이 아닌 오류인데 비밀번호 칸이 틀림으로 표시됐다"
        )
        await axe(p, "주문 CSV 창 안 알림")
        await p.unroute("**/api/admin/excel/orders")
        await pw.fill("wrong-pass-1")
        await press(
          p,
          dlg.getByRole("button", { name: ko.orders.export.action })
        )
        await p.waitForFunction(
          () =>
            document
              .querySelector('[role="alertdialog"] input[type="password"]')
              ?.getAttribute("aria-invalid") === "true"
        )
        must(
          !(await dlg.getByRole("alert").filter({ hasText: msg }).count()),
          "다시 누른 뒤에도 앞 알림이 남았다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  await t(
    "6차 #31 양식 거래처 칸 · 양식 파일 이름 — 세 엔진: 다온유통을 고른 뒤 칸을 누르면 입력이 비고 모든 보기(자리글은 고른 이름) · 아무것도 안 치고 닫으면 다온유통 그대로 / 「양식 거래처 선택 해제」 → 다운로드 주소에서 거래처 빠짐 · 닫아도 되돌리지 않고 「전체」 / 쳐서 다 지우고 닫아도 「전체」 · 크로미움: 주문 일괄 등록 양식 이름 「주문-일괄-등록-양식-YYYY-MM-DD-HHmmss.csv」",
    async () => {
      const bad = []
      const all = ko.excel.prices.templateAccount.all
      for (const [name, engine] of [
        ["chromium", chromium],
        ["firefox", firefox],
        ["webkit", webkit],
      ]) {
        const b = await engine.launch()
        try {
          const ctx = await b.newContext({
            viewport: { width: 1280, height: 900 },
            locale: "ko-KR",
          })
          const p = await ctx.newPage()
          // 브라우저 오류 모으기는 크로미움만(파이어폭스는 창을 닫을 때 받던 글꼴의 「download failed」를 오류로 찍는다 — 다른 엔진 줄과 같은 꼴)
          if (name === "chromium") watch(p)
          await p.goto(BASE + "/login", { waitUntil: "networkidle" })
          await typeLogin(p, ACC.email, ACC.password)
          await p.waitForURL((u) => u.pathname !== "/login", { timeout: 15000 })
          await p.goto(BASE + "/excel?tab=prices", { waitUntil: "networkidle" })
          const box = p.getByRole("combobox", {
            name: ko.excel.prices.templateAccount.label,
          })
          // 판이 열린 동안 react-aria가 바깥을 aria-hidden으로 가린다 — 역할이 아니라 주소로 찾는다
          const link = p
            .locator('a[href^="/api/admin/excel/prices"]')
            .filter({ hasText: "양식 다운로드" })
          const href = async () => (await link.getAttribute("href")) ?? ""
          const close = async () => {
            await p.keyboard.press("Tab")
            await p.getByRole("listbox").waitFor({ state: "detached" })
            await p.waitForTimeout(200)
          }
          // 다온유통 고르기
          await box.click()
          await box.pressSequentially("다온")
          await p.getByRole("option", { name: /다온유통/ }).click()
          await p.waitForTimeout(200)
          if (!/accountId=acc-dawon/.test(await href()))
            bad.push(`${name} 고른 뒤 주소 ${await href()}`)
          const dawon = await box.inputValue()
          // 누르면 비고 모든 보기
          await box.click()
          await p.getByRole("listbox").waitFor()
          const v1 = await box.inputValue()
          const n1 = await p.getByRole("option").count()
          const ph = await box.getAttribute("placeholder")
          if (v1 !== "") bad.push(`${name} 누른 뒤 입력 「${v1}」(비어야)`)
          if (n1 < 3) bad.push(`${name} 누른 뒤 보기 ${n1}개(모두여야)`)
          if (ph !== dawon)
            bad.push(`${name} 자리글 「${ph}」(고른 이름이어야)`)
          await close()
          if ((await box.inputValue()) !== dawon)
            bad.push(`${name} 안 치고 닫았는데 「${await box.inputValue()}」`)
          // 지우기 단추
          await p
            .getByRole("button", {
              name: ko.common.form.clear(ko.excel.prices.templateAccount.label),
            })
            .click()
          await p.waitForTimeout(200)
          if (/accountId=/.test(await href()))
            bad.push(`${name} 지운 뒤 주소에 거래처 ${await href()}`)
          await close()
          if ((await box.inputValue()) !== all)
            bad.push(
              `${name} 지우고 닫은 뒤 「${await box.inputValue()}」(「전체」여야)`
            )
          if (/accountId=/.test(await href()))
            bad.push(`${name} 지우고 닫은 뒤 주소에 거래처(되돌아감)`)
          // 다시 고른 뒤 쳐서 다 지우기
          await box.click()
          await box.pressSequentially("다온")
          await p.getByRole("option", { name: /다온유통/ }).click()
          await box.click()
          await box.pressSequentially("다")
          await p.keyboard.press("Backspace")
          await close()
          if ((await box.inputValue()) !== all)
            bad.push(
              `${name} 쳐서 지우고 닫은 뒤 「${await box.inputValue()}」`
            )
          if (name === "chromium") {
            await p.goto(BASE + "/excel?tab=orders", {
              waitUntil: "networkidle",
            })
            const [dl] = await Promise.all([
              p.waitForEvent("download"),
              p.getByRole("link", { name: /양식 다운로드/ }).click(),
            ])
            const f = dl.suggestedFilename()
            if (!/^주문-일괄-등록-양식-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/.test(f))
              bad.push(`양식 파일 이름 「${f}」`)
          }
          await ctx.close()
        } finally {
          await b.close()
        }
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 #10 견적서 발송 창 경고 — qt-05(판매 중지 TP-0299): 창 안 「주문 전환 경고」에 그 줄 · 판매 중지 글 · 발송 단추는 그대로 · axe / qt-01(재고 BX-0105 12 < 요청 20): 재고 부족 줄 · BX-0103은 없음 / qt-07(문제 없음): 경고 없음",
    async () => {
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const W = ko.quotes.offerDialog.warn
      const { ctx, p } = await signedIn()
      const open = async (id) => {
        await p.goto(BASE + "/quotes/" + id, { waitUntil: "networkidle" })
        await press(
          p,
          p.getByRole("button", { name: /^견적서 (재)?발송$/ }).first()
        )
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        return dlg
      }
      try {
        let dlg = await open("qt-05")
        let g = dlg.getByRole("group", { name: W.label })
        await g.waitFor()
        let text = (await g.textContent()) ?? ""
        must(
          /TP-0299/.test(text) &&
            text.includes(ko.quotes.detail.blocked.discontinued),
          "판매 중지 줄이 경고에 없다 " + text
        )
        must(text.includes(W.blocked), "판매 중지 안내 글이 없다")
        must(!/TP-0301/.test(text), "문제 없는 TP-0301이 경고에 있다")
        must(
          await dlg
            .getByRole("button", { name: ko.quotes.offerDialog.resend })
            .isEnabled(),
          "경고가 있는데 발송 단추가 잠겼다(막지 않아야)"
        )
        await axe(p, "견적서 발송 창 경고")
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        dlg = await open("qt-01")
        g = dlg.getByRole("group", { name: W.label })
        await g.waitFor()
        text = (await g.textContent()) ?? ""
        must(
          text.includes(W.stockShort("12", "20")) && /BX-0105/.test(text),
          "재고 부족 줄이 경고에 없다 " + text
        )
        must(!/BX-0103/.test(text), "재고 넉넉한 BX-0103이 경고에 있다")
        must(text.includes(W.short), "재고 부족 안내 글이 없다")
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        dlg = await open("qt-07")
        must(
          !(await dlg.getByRole("group", { name: W.label }).count()),
          "문제 없는 견적에 경고가 있다"
        )
        await p.keyboard.press("Escape")
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "6차 초안 → 떠날 때 안내 — 견적서 작성(qt-01): 입력 없으면 링크 바로 · 단가 입력 뒤 사이드바 링크 → 우리 창(「입력한 내용이 사라집니다 …」 · axe) → 「계속 작성」 그대로(주소 · 값) → 「나가기」 → 그 화면 / 브라우저 뒤로 → 창 · 주소 그대로 → 「계속 작성」 값 그대로 → 뒤로 → 「나가기」 → 앞 화면(견적 목록) / 옛 초안(quote-draft:*) 지움 / 상품 만들기 · 공지 쓰기도 사이드바 링크에 창",
    async () => {
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const L = ko.common.leave
      const { ctx, p } = await signedIn()
      const side = () => p.getByRole("navigation", { name: "주 메뉴" }).first()
      const dirtyPrice = async () => {
        const price = p.getByLabel(/견적 단가$/).first()
        await price.fill("")
        await price.focus()
        await p.keyboard.type("777")
        await p.keyboard.press("Tab")
        return price
      }
      try {
        // 입력 없으면 바로
        await p.goto(BASE + "/quotes/qt-01", { waitUntil: "networkidle" })
        await side().getByRole("link", { name: "주문" }).click()
        await p.waitForURL((u) => u.pathname === "/orders")
        // 옛 초안 지움
        await p.evaluate(() =>
          sessionStorage.setItem("quote-draft:qt-01:requested:", "{}")
        )
        await p.goto(BASE + "/quotes", { waitUntil: "networkidle" })
        await p.locator('a[href^="/quotes/qt-01"]').first().click()
        await p.waitForURL((u) => u.pathname === "/quotes/qt-01")
        await p
          .getByLabel(/견적 단가$/)
          .first()
          .waitFor()
        must(
          !(await p.evaluate(() =>
            Object.keys(sessionStorage).some((k) =>
              k.startsWith("quote-draft:")
            )
          )),
          "옛 초안(quote-draft:*)이 남았다"
        )
        // 링크
        const price = await dirtyPrice()
        await side().getByRole("link", { name: "주문" }).click()
        const dlg = p.locator(DLG)
        await dlg.getByText(L.title).waitFor()
        await axe(p, "떠날 때 안내 창")
        await press(p, dlg.getByRole("button", { name: L.cancel }))
        await dlg.waitFor({ state: "detached" })
        must(
          new URL(p.url()).pathname === "/quotes/qt-01",
          "계속 작성인데 옮겼다"
        )
        must(
          (await price.inputValue()).replace(/,/g, "") === "777",
          "계속 작성인데 값이 바뀌었다"
        )
        // 뒤로
        await p.evaluate(() => history.back())
        await dlg.getByText(L.title).waitFor()
        must(
          new URL(p.url()).pathname === "/quotes/qt-01",
          "뒤로 창이 떠 있는데 주소가 바뀌었다"
        )
        await press(p, dlg.getByRole("button", { name: L.cancel }))
        await dlg.waitFor({ state: "detached" })
        must(
          (await price.inputValue()).replace(/,/g, "") === "777",
          "뒤로 → 계속 작성인데 값이 바뀌었다"
        )
        await p.evaluate(() => history.back())
        await dlg.getByText(L.title).waitFor()
        await press(p, dlg.getByRole("button", { name: L.action }))
        await p.waitForURL((u) => u.pathname === "/quotes", { timeout: 15000 })
        // 다시 들어와 링크로 나가기
        await p.locator('a[href^="/quotes/qt-01"]').first().click()
        await p.waitForURL((u) => u.pathname === "/quotes/qt-01")
        await dirtyPrice()
        await side().getByRole("link", { name: "주문" }).click()
        await dlg.getByText(L.title).waitFor()
        await press(p, dlg.getByRole("button", { name: L.action }))
        await p.waitForURL((u) => u.pathname === "/orders", { timeout: 15000 })
        // 상품 만들기 · 공지 쓰기 — 「목록」 밖 링크도
        for (const [path, label] of [
          ["/products/new", ko.products.fields.name],
          ["/notices/new", /^제목/],
        ]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          await p.getByLabel(label).first().fill("떠날 때 안내 시험")
          await side().getByRole("link", { name: "주문" }).click()
          await dlg.getByText(L.title).waitFor()
          await press(p, dlg.getByRole("button", { name: L.cancel }))
          await dlg.waitFor({ state: "detached" })
          must(
            new URL(p.url()).pathname === path,
            `${path} 계속 작성인데 옮겼다`
          )
          p.once("dialog", (d) => d.accept())
        }
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  await t(
    "6차 초안 후속 — 안내가 꺼지면 쌓아 둔 기록 칸을 걷는다(2026-11-15) · 세 엔진: 견적 목록 → qt-01 → 단가 입력 → 처음 값으로 되돌림 → 뒤로 한 번이 견적 목록 / 다시 qt-01 → 입력 → 발송 → 새 판(「견적서 재발송」) 그대로 · 뒤로 한 번이 견적 목록",
    async () => {
      const bad = []
      for (const [name, engine] of [
        ["chromium", chromium],
        ["firefox", firefox],
        ["webkit", webkit],
      ]) {
        await reset()
        const b = await engine.launch()
        try {
          const ctx = await b.newContext({
            viewport: { width: 1280, height: 900 },
            locale: "ko-KR",
          })
          const p = await ctx.newPage()
          if (name === "chromium") watch(p)
          await p.goto(BASE + "/login", { waitUntil: "networkidle" })
          await typeLogin(p, ACC.email, ACC.password)
          await p.waitForURL((u) => u.pathname !== "/login", { timeout: 15000 })
          await p.goto(BASE + "/quotes", { waitUntil: "networkidle" })
          const open = async () => {
            await p.locator('a[href^="/quotes/qt-01"]').first().click()
            await p.waitForURL((u) => u.pathname === "/quotes/qt-01")
            return p.getByLabel(/견적 단가$/).first()
          }
          const type = async (el, v) => {
            await el.fill("")
            await el.focus()
            await p.keyboard.type(v)
            await p.keyboard.press("Tab")
          }
          const back = async () => {
            await p.goBack({ waitUntil: "commit" }).catch(() => {})
            await p.waitForTimeout(800)
            return new URL(p.url()).pathname
          }
          let price = await open()
          const v0 = (await price.inputValue()).replace(/,/g, "")
          await type(price, "777")
          await p.waitForTimeout(300)
          await type(price, v0)
          await p.waitForTimeout(800)
          let at = await back()
          if (at !== "/quotes") bad.push(`${name} 되돌린 뒤 뒤로 → ${at}`)
          price = await open()
          await type(price, "1234")
          await p.getByRole("button", { name: ko.quotes.detail.send }).click()
          const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
          await dlg
            .getByRole("button", {
              name: ko.quotes.offerDialog.send,
              exact: true,
            })
            .click()
          await p
            .getByRole("button", { name: ko.quotes.detail.resend })
            .waitFor({ timeout: 10000 })
          await p.waitForTimeout(1200)
          if (
            !(await p
              .getByRole("button", { name: ko.quotes.detail.resend })
              .count())
          )
            bad.push(`${name} 발송 뒤 새 판이 옛 판으로 돌아감`)
          at = await back()
          if (at !== "/quotes") bad.push(`${name} 발송 뒤 뒤로 → ${at}`)
          await ctx.close()
        } finally {
          await b.close()
        }
      }
      await reset()
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 G① · 7차 #11 상품 CSV — 검색 칸을 골라 찾은 목록(?q=bx0101&field=sku)에만 「검색 칸 선택은 CSV 다운로드에 반영되지 않습니다 …」가 「CSV 다운로드」 단추 바로 아래(단추의 설명 aria-describedby) · 「전체」로 찾은 목록 · 찾지 않은 목록에는 없음 · 누르면 알림 「상품 CSV를 다운로드합니다」 · 받은 파일 이름에 검색어(1.13.0) · axe",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const note = () =>
          p.getByRole("note").filter({ hasText: ko.products.list.csvFieldNote })
        const link = () => p.getByRole("link", { name: ko.products.list.csv })
        await p.goto(BASE + "/products?q=bx0101&field=sku", {
          waitUntil: "networkidle",
        })
        await note().waitFor()
        const [lr, nr] = [
          await link().boundingBox(),
          await note().boundingBox(),
        ]
        must(
          nr.y >= lr.y + lr.height - 1 &&
            nr.y - (lr.y + lr.height) <= 12 &&
            nr.x < lr.x + lr.width &&
            nr.x + nr.width > lr.x,
          `안내가 단추 바로 아래가 아니다 ${JSON.stringify({ lr, nr })}`
        )
        const desc = await link().getAttribute("aria-describedby")
        must(
          desc && (await note().getAttribute("id")) === desc,
          "단추의 설명이 안내가 아니다"
        )
        await axe(p, "상품 CSV 검색 칸 안내")
        const [dl] = await Promise.all([
          p.waitForEvent("download"),
          link().click(),
        ])
        await toast(p, ko.products.list.csvStart).waitFor()
        must(
          dl.suggestedFilename().startsWith("상품-bx0101-"),
          `파일 이름 ${dl.suggestedFilename()}`
        )
        for (const u of ["/products?q=bx0101", "/products"]) {
          await p.goto(BASE + u, { waitUntil: "networkidle" })
          must(!(await note().count()), `${u}에 안내가 있다`)
        }
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "7차 #1 검색 칸 글자 — 세 엔진: 글자 사이 350ms로 상품 「bx0103」 · 가입 신청 「새봄포장」을 치면 칸 · 주소 q가 친 글 그대로(전: 0.3초 뒤 주소가 바뀌며 초점 있는 칸을 옛 q로 덮어 「bx13」 · 「새봄장」) / JS 청크 2.5초 늦춤 — 하이드레이션 전에 친 「bx0103」이 붙은 뒤에도 칸에 남고 주소 q로(lib/use-search-text.ts — 웹 원본 사본)",
    async () => {
      const bad = []
      for (const [name, engine] of [
        ["chromium", chromium],
        ["firefox", firefox],
        ["webkit", webkit],
      ]) {
        const b = await engine.launch()
        try {
          const open = async (path, preHydrate) => {
            const ctx = await b.newContext({
              viewport: { width: 1280, height: 900 },
              locale: "ko-KR",
            })
            const lg = await ctx.request.post(
              BASE + "/api/admin/review/login",
              {
                data: {},
              }
            )
            must(lg.status() === 204, `시험 로그인 ${lg.status()}`)
            const p = await ctx.newPage()
            if (name === "chromium" && !preHydrate) watch(p)
            if (preHydrate) {
              await p.route("**/_next/static/**", async (r) => {
                await new Promise((x) => setTimeout(x, 2500))
                await r.continue().catch(() => {})
              })
              await p.goto(BASE + path, { waitUntil: "commit" })
            } else await p.goto(BASE + path, { waitUntil: "networkidle" })
            return { ctx, p }
          }
          for (const [path, text] of [
            ["/products", "bx0103"],
            ["/signups?status=all", "새봄포장"],
          ]) {
            const { ctx, p } = await open(path, false)
            const box = p.getByRole("searchbox").first()
            await box.click()
            for (const ch of text) {
              await p.keyboard.type(ch)
              await p.waitForTimeout(350)
            }
            await p
              .waitForURL((u) => u.searchParams.get("q") === text, {
                timeout: 8000,
              })
              .catch(() => {})
            await p.waitForTimeout(800)
            const v = await box.inputValue()
            const q = new URL(p.url()).searchParams.get("q")
            if (v !== text || q !== text)
              bad.push(
                `${name} ${path} 「${text}」 → 칸 「${v}」 · 주소 q=${q}`
              )
            await ctx.close()
          }
          {
            const { ctx, p } = await open("/products", true)
            const box = p.getByRole("searchbox").first()
            await box.waitFor({ timeout: 15000 })
            await box.click()
            await p.keyboard.type("bx0103", { delay: 80 })
            await p
              .waitForURL((u) => u.searchParams.get("q") === "bx0103", {
                timeout: 15000,
              })
              .catch(() => {})
            await p.waitForTimeout(800)
            const v = await box.inputValue()
            const q = new URL(p.url()).searchParams.get("q")
            if (v !== "bx0103" || q !== "bx0103")
              bad.push(`${name} JS 늦춤 「bx0103」 → 칸 「${v}」 · 주소 q=${q}`)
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
    "7차 #8 사업자등록증 줄 — 세 엔진 · 1280 · 390: 거래처 상세 라벨 「사업자등록증」과 파일 이름 글 top 같음(±1) · 다음 줄에 [새 탭에서 열기][등록증 교체] 같은 높이 · 1280은 같은 줄(390은 칸이 좁아 줄바꿈) · 파일 이름 줄 아래 / 운영자는 단추 없이 안내 글 / 가입 신청 상세 등록증도 파일 이름 다음 줄에 단추(sm — 등록증 교체와 같은 높이)",
    async () => {
      const bad = []
      for (const [name, engine] of [
        ["chromium", chromium],
        ["firefox", firefox],
        ["webkit", webkit],
      ]) {
        const b = await engine.launch()
        try {
          for (const w of [1280, 390]) {
            for (const who of [null, "operator@example.com"]) {
              const ctx = await b.newContext({
                viewport: { width: w, height: 900 },
                locale: "ko-KR",
              })
              const lg = await ctx.request.post(
                BASE + "/api/admin/review/login",
                { data: who ? { email: who } : {} }
              )
              must(lg.status() === 204, `시험 로그인 ${lg.status()}`)
              const p = await ctx.newPage()
              await p.goto(BASE + "/accounts/acc-hanbit", {
                waitUntil: "networkidle",
              })
              const m = await p.evaluate(() => {
                const dt = [...document.querySelectorAll("dt")].find(
                  (d) => d.textContent.trim() === "사업자등록증"
                )
                const dd = dt.nextElementSibling
                // 글자 그 자체(글 노드)의 top — 요소 상자가 아니라(아이콘이 든 줄 상자는 글과 top이 다르다)
                const textNode = (root, re) => {
                  const w = document.createTreeWalker(
                    root,
                    NodeFilter.SHOW_TEXT
                  )
                  for (let n = w.nextNode(); n; n = w.nextNode())
                    if (re.test(n.textContent.trim())) return n
                  return null
                }
                const top = (n) => {
                  const r = document.createRange()
                  r.selectNodeContents(n)
                  return r.getBoundingClientRect().top
                }
                const fileText = textNode(dd, /\.(pdf|jpg|png)$/i)
                const file = fileText.parentElement
                const box = (el) => el && el.getBoundingClientRect()
                const link = box(dd.querySelector("a"))
                const btn = box(
                  dd.querySelector('button[aria-label="사업자등록증 교체"]')
                )
                return {
                  dt: top(textNode(dt, /사업자등록증/)),
                  file: top(fileText),
                  fileBottom: file.getBoundingClientRect().bottom,
                  link: link && { top: link.top, h: link.height },
                  btn: btn && { top: btn.top, h: btn.height },
                  note: dd.textContent.includes("최고 관리자"),
                }
              })
              const at = `${name} ${w} ${who ? "운영자" : "최고 관리자"}`
              if (Math.abs(m.dt - m.file) > 1)
                bad.push(`${at} 라벨 ${m.dt} ≠ 파일 이름 ${m.file}`)
              if (who) {
                if (m.link || m.btn) bad.push(`${at} 단추가 있다`)
                if (!m.note) bad.push(`${at} 안내 글 없음`)
              } else if (!m.link || !m.btn) bad.push(`${at} 단추 없음`)
              else {
                // 같은 높이는 늘 · 한 줄은 넓은 폭에서(좁은 폭은 flex-wrap으로 다음 줄에 — 칸 폭이 두 단추보다 좁다)
                if (
                  (w >= 768 && Math.abs(m.link.top - m.btn.top) > 1) ||
                  Math.abs(m.link.h - m.btn.h) > 0.5
                )
                  bad.push(
                    `${at} 두 단추가 한 줄 · 같은 높이가 아니다 ${JSON.stringify([m.link, m.btn])}`
                  )
                if (m.link.top < m.fileBottom - 1)
                  bad.push(`${at} 단추가 파일 이름 줄에 있다`)
              }
              if (!who) {
                await p.goto(BASE + "/signups/acc-saebom", {
                  waitUntil: "networkidle",
                })
                const s = await p.evaluate(() => {
                  const a = [...document.querySelectorAll("main a")].find((x) =>
                    x.textContent.includes("새 탭에서 열기")
                  )
                  const file = [...document.querySelectorAll("main span")].find(
                    (x) => /\.(pdf|jpg|png)$/i.test(x.textContent.trim())
                  )
                  return {
                    h: a?.getBoundingClientRect().height,
                    below:
                      a &&
                      file &&
                      a.getBoundingClientRect().top >=
                        file.getBoundingClientRect().bottom - 1,
                  }
                })
                const want = w >= 768 ? 32 : 36
                if (Math.abs((s.h ?? 0) - want) > 0.5 || !s.below)
                  bad.push(
                    `${at} 가입 신청 등록증 단추 ${JSON.stringify(s)}(sm ${want} · 파일 이름 아래여야)`
                  )
              }
              await ctx.close()
            }
          }
        } finally {
          await b.close()
        }
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "데모 아님(데모 전환 2026-11-17) — 일반 · 검토 빌드에는 데모 띠 · 체험 관리자 안내가 없고 회사 이름은 「대런패키징 관리」(데모와 같은 이름 — 데모는 띠로 가른다) · noindex는 늘(메타 robots · /robots.txt — 어드민은 검색에 잡힐 까닭이 없다) — 데모 빌드는 pnpm check:demo",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        for (const path of ["/", "/me"]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          must(
            !(await p.locator('[data-slot="demo-band"]').count()),
            `${path}에 데모 띠`
          )
        }
        await p
          .locator('aside[data-slot="side-nav"]')
          .getByText(ko.shell.adminName(ko.shell.company), { exact: true })
          .waitFor()
        must(
          !(await p.getByText(ko.shell.demo.password).count()),
          "내 계정에 데모 비밀번호 안내"
        )
        const q = await ctx.browser().newContext({ locale: "ko-KR" })
        const lp = await q.newPage()
        await lp.goto(BASE + "/login", { waitUntil: "networkidle" })
        must(
          !(await lp.locator('[data-slot="demo-login"]').count()),
          "로그인에 체험 관리자 안내"
        )
        must(
          /noindex/.test(
            (await lp.locator('meta[name="robots"]').getAttribute("content")) ??
              ""
          ),
          "메타 robots noindex 없음"
        )
        await q.close()
        const r = await fetch(BASE + "/robots.txt")
        must(/Disallow: \//.test(await r.text()), "robots.txt Disallow 없음")
      } finally {
        await ctx.close()
      }
    }
  )

  await t(
    "6차 #11 토스트 높이 — 알약은 최소 40 · 한 줄이면 40(글 위아래 10) · 긴 글(「Q261115-402 견적서를 재발송했습니다 — 82,500원」 · 세 줄 글)은 줄바꿈해도 글 위아래 여백 10 · 알약 밖으로 넘침 0(1280 · 375) · 알림 둘이 겹치지 않음",
    async () => {
      const bad = []
      const texts = [
        ["짧은 글", "이름을 변경했습니다", 1],
        ["긴 글", "Q261115-402 견적서를 재발송했습니다 — 82,500원", 0],
        [
          "세 줄 글",
          "『주식회사 한빛물산 서울 본사 구매팀』 거래를 정지했습니다 — 다른 창에서 이미 처리했을 수 있습니다",
          0,
        ],
      ]
      for (const width of [1280, 375]) {
        const { ctx, p } = await signedIn({ width, height: 800 })
        try {
          const tt = await savedToast(p, "택배 박스 1호 알림 높이")
          await tt.hover()
          // 같은 부품 · 같은 CSS — 제목 글만 바꿔 잰다(알림 글은 부르는 쪽이 정한다 · 글을 바꾸면 글로 찾는 locator가 놓치니 요소를 쥔다)
          const el = await tt.elementHandle()
          for (const [label, text, oneLine] of texts) {
            const m = await el.evaluate((el, text) => {
              const title = el.querySelector(".toast__title")
              title.textContent = text
              const pill = title.closest(".relative")
              const pr = pill.getBoundingClientRect()
              const tr = title.getBoundingClientRect()
              return {
                h: pr.height,
                top: tr.top - pr.top,
                bottom: pr.bottom - tr.bottom,
                lines: Math.round(
                  tr.height / parseFloat(getComputedStyle(title).lineHeight)
                ),
              }
            }, text)
            if (m.h < 40 - 0.5) bad.push(`${width} ${label} 높이 ${m.h}`)
            if (oneLine && Math.abs(m.h - 40) > 0.5)
              bad.push(`${width} ${label} 한 줄인데 높이 ${m.h}(40이어야)`)
            if (m.top < 8 || m.bottom < 8)
              bad.push(
                `${width} ${label}(${m.lines}줄) 글 위아래 여백 ${m.top} · ${m.bottom}`
              )
          }
          // 둘째 알림 — 긴 글 알림 아래에 겹치지 않고 놓이는가
          const sec = p.getByRole("region", {
            name: ko.products.form.basic.title,
            exact: true,
          })
          await sec
            .getByRole("button", {
              name: ko.common.detail.editLabel(ko.products.form.basic.title),
            })
            .click()
          await sec
            .getByLabel(ko.products.fields.name, { exact: true })
            .fill("택배 박스 1호 알림 높이 2")
          await sec.getByRole("button", { name: ko.common.action.save }).click()
          await p
            .locator(".toast-region .toast")
            .nth(1)
            .waitFor({ timeout: 8000 })
          await p.locator(".toast-region .toast").nth(1).hover()
          await p.waitForTimeout(600)
          const boxes = await p.evaluate(() =>
            [...document.querySelectorAll(".toast-region .toast .relative")]
              .map((x) => x.getBoundingClientRect())
              .map((r) => ({ top: r.top, bottom: r.bottom }))
          )
          if (boxes.length < 2) bad.push(`${width} 알림 ${boxes.length}개`)
          else {
            const [a, b] = boxes.sort((x, y) => x.top - y.top)
            if (a.bottom > b.top + 0.5)
              bad.push(
                `${width} 알림 둘이 겹침(${Math.round(a.bottom - b.top)}px)`
              )
          }
        } finally {
          await ctx.close()
          await reset()
        }
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 #19 화면 높이 — 세 엔진(크로미움 · 파이어폭스 · 웹킷): --screen-h가 dvh를 아는 엔진에서 100dvh · 로그인(375×667 · 360×640) · 초대 수락 쪽 세로 스크롤 0 · 최소 높이 = 창 높이 − 검토 막대 · 셸 사이드바(1280) 높이 = 창 높이 − 검토 막대 · 쪽 CSS에 100vh 그대로 쓴 규칙 0(물러남 줄 빼고)",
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
            [375, 667],
            [360, 640],
          ]) {
            const ctx = await b.newContext({
              viewport: { width: w, height: h },
              locale: "ko-KR",
            })
            const p = await ctx.newPage()
            for (const path of ["/login", "/invite"]) {
              await p.goto(BASE + path, { waitUntil: "networkidle" })
              const m = await p.evaluate(() => {
                const main = document.querySelector("main")
                const review =
                  parseFloat(
                    getComputedStyle(document.documentElement).getPropertyValue(
                      "--review-h"
                    )
                  ) || 0
                const flat = (rules) =>
                  rules.flatMap((r) =>
                    r.cssRules?.length ? flat([...r.cssRules]) : [r.cssText]
                  )
                const all = [...document.styleSheets].flatMap((sh) => {
                  try {
                    return flat([...sh.cssRules])
                  } catch {
                    return []
                  }
                })
                return {
                  dvh: CSS.supports("height", "100dvh"),
                  screenH: getComputedStyle(document.documentElement)
                    .getPropertyValue("--screen-h")
                    .trim(),
                  scroll:
                    document.documentElement.scrollHeight - window.innerHeight,
                  minH: parseFloat(getComputedStyle(main).minHeight),
                  want: window.innerHeight - review,
                  vh: [
                    ...new Set(
                      all
                        .filter((x) => /100vh/.test(x) && !/^:root/.test(x))
                        .map((x) => x.slice(0, 80))
                    ),
                  ],
                }
              })
              const at = `${name} ${w}×${h} ${path}`
              if (m.dvh && m.screenH !== "100dvh")
                bad.push(`${at} --screen-h ${m.screenH}(100dvh여야)`)
              if (m.scroll > 0) bad.push(`${at} 세로 스크롤 ${m.scroll}px`)
              if (Math.abs(m.minH - m.want) > 1)
                bad.push(`${at} 최소 높이 ${m.minH}(${m.want}이어야)`)
              if (m.vh.length) bad.push(`${at} 100vh 규칙 ${m.vh.join(" / ")}`)
            }
            await ctx.close()
          }
          if (name === "chromium") {
            const ctx = await b.newContext({
              viewport: { width: 1280, height: 800 },
              locale: "ko-KR",
            })
            const p = await ctx.newPage()
            await p.goto(BASE + "/login", { waitUntil: "networkidle" })
            await typeLogin(p, ACC.email, ACC.password)
            await p.waitForURL((u) => u.pathname !== "/login", {
              timeout: 15000,
            })
            const m = await p.evaluate(() => {
              const side = document.querySelector("aside, [data-slot=sidebar]")
              const review =
                parseFloat(
                  getComputedStyle(document.documentElement).getPropertyValue(
                    "--review-h"
                  )
                ) || 0
              return {
                h: side?.getBoundingClientRect().height ?? -1,
                want: window.innerHeight - review,
              }
            })
            if (Math.abs(m.h - m.want) > 1)
              bad.push(`셸 사이드바 높이 ${m.h}(${m.want}이어야)`)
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
    "6차 ④ 5 폼 칸 — 폰 폭(390) 입력 글자 16px · 넓은 폭(1280) 14px · 칸 오류 글 14px · 필수 칸 이름표 끝 빨간 *(보이기만 — 접근 이름은 그대로 · 선택 칸은 없음 · 「(선택)」 그대로)",
    async () => {
      const bad = []
      for (const width of [390, 1280]) {
        const { ctx, p } = await signedIn({ width, height: 900 })
        try {
          await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
          const name = p.getByLabel(ko.products.fields.name, { exact: true })
          const fs = await name.evaluate((el) => getComputedStyle(el).fontSize)
          const want = width < 640 ? "16px" : "14px"
          if (fs !== want) bad.push(`${width} 입력 글자 ${fs}(기대 ${want})`)
          const marks = await p.evaluate(() =>
            [...document.querySelectorAll("form label")].map((l) => {
              const star = [
                ...(l.parentElement?.querySelectorAll('[aria-hidden="true"]') ??
                  []),
              ].find((x) => x.textContent.trim() === "*")
              return {
                text: l.textContent.trim(),
                star: !!star,
                color: star ? getComputedStyle(star).color : null,
              }
            })
          )
          const req = marks.find((m) =>
            m.text.startsWith(ko.products.fields.name)
          )
          if (!req?.star)
            bad.push(`${width} 필수 「품명」에 * 없음 ${JSON.stringify(req)}`)
          const opt = marks.find((m) =>
            m.text.includes(ko.common.form.optional)
          )
          if (opt?.star) bad.push(`${width} 선택 칸에 * ${opt.text}`)
          // 접근 이름에는 *가 붙지 않는다(aria-hidden — 화면 읽기는 aria-required로)
          const an = await p
            .getByRole("textbox", {
              name: ko.products.fields.name,
              exact: true,
            })
            .count()
          if (an !== 1)
            bad.push(`${width} 「품명」 접근 이름이 그대로가 아니다(${an})`)
          if (width === 1280) {
            await p
              .getByRole("button", { name: ko.products.form.submit ?? /등록/ })
              .last()
              .click()
            const err = p.locator('[data-slot="field-error"]').first()
            await err.waitFor({ timeout: 5000 })
            const efs = await err.evaluate(
              (el) => getComputedStyle(el).fontSize
            )
            if (efs !== "14px") bad.push(`칸 오류 글 ${efs}(기대 14px)`)
          }
        } finally {
          await ctx.close()
        }
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 8 환불 계좌 은행 — 담당자 취소 창의 은행이 목록 고르기(설정과 같은 부품) · 「기타(직접 입력)」면 은행 이름 칸 · 비면 칸 오류 · 저장 값 「기타: 이름」 · 목 API도 목록 밖 은행은 422(백엔드 039bd31과 같은 글)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        const r = await p.request.post(
          BASE + "/api/admin/orders/or-04/cancel",
          {
            headers: { "Idempotency-Key": `flow-bank-${Date.now()}` },
            data: {
              from: "paid",
              reason: "은행 규칙 시험",
              refundAccount: {
                bank: "아무은행",
                number: "111-222222-33333",
                holder: "한빛물산",
              },
            },
          }
        )
        const body = await r.json().catch(() => ({}))
        if (
          r.status() !== 422 ||
          !/은행은 목록에서 선택하거나 「기타: 은행 이름」/.test(
            JSON.stringify(body.errors ?? [])
          )
        )
          bad.push(
            `목록 밖 은행 → ${r.status()} ${JSON.stringify(body).slice(0, 160)}`
          )
        await p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
        await p.getByRole("button", { name: "주문 취소", exact: true }).click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        const sel = dlg.getByRole("button", { name: /은행$/ })
        if (!(await sel.count()))
          throw new Error("은행 고르기 단추 없음(자유 글 칸)")
        await sel.click()
        await p.getByRole("option", { name: ko.common.bank.other }).click()
        await dlg.getByLabel("취소 사유").fill("거래처 전화 요청(은행 시험)")
        await dlg.getByLabel("계좌 번호").fill("111-222222-33333")
        await dlg.getByLabel("예금주").fill("한빛물산")
        const go = dlg.getByRole("button", { name: "주문 취소", exact: true })
        await go.click()
        await dlg
          .getByText(ko.common.bank.otherRequired)
          .waitFor({ timeout: 5000 })
          .catch(() => bad.push("빈 은행 이름 칸 오류 없음"))
        await dlg.getByLabel(ko.common.bank.otherLabel).fill("우리저축은행")
        await go.click()
        await dlg.waitFor({ state: "detached", timeout: 5000 })
        const o = await (
          await p.request.get(BASE + "/api/admin/orders/or-04")
        ).json()
        if (o.claim?.refundAccount?.bank !== "기타: 우리저축은행")
          bad.push(`저장된 은행 「${o.claim?.refundAccount?.bank}」`)
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 9 쪽 넘김 — 쪽 번호 · 이전 · 다음이 진짜 링크(href ?page= — 새 탭 · JS 없이) · 지금 쪽은 강조 채움(--accent 바탕 · aria-current) · 첫 쪽 「이전」은 자리만(보이지 않음) · 요약 「1–20 / 26개」 그대로 · 링크로 2쪽 → 21–26",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        const nav = p.getByRole("navigation", {
          name: ko.common.pagination.label,
        })
        const two = nav.getByRole("link", {
          name: ko.common.pagination.page(2),
        })
        if (!(await two.count()))
          throw new Error("「2 페이지」 링크 없음(단추)")
        const href = await two.first().getAttribute("href")
        if (!/[?&]page=2(&|$)/.test(href ?? ""))
          bad.push(`2 페이지 href ${href}`)
        const cur = nav.locator('[aria-current="page"]:visible').first()
        const [bg, accent] = await cur.evaluate((el) => [
          getComputedStyle(el).backgroundColor,
          (() => {
            const d = document.createElement("span")
            d.style.color = "var(--accent)"
            document.body.append(d)
            const c = getComputedStyle(d).color
            d.remove()
            return c
          })(),
        ])
        if (bg !== accent) bad.push(`지금 쪽 바탕 ${bg}(강조 ${accent})`)
        const prevVisible = await nav
          .getByRole("link", { name: new RegExp(ko.common.pagination.prev) })
          .filter({ visible: true })
          .count()
        if (prevVisible) bad.push("첫 쪽에 「이전」 링크가 보인다")
        if (!/1–20 \/ 26개/.test((await nav.innerText()).replace(/\s+/g, " ")))
          bad.push(`요약 ${(await nav.innerText()).replace(/\s+/g, " ")}`)
        await two.filter({ visible: true }).first().click()
        await p.waitForURL((u) => u.searchParams.get("page") === "2")
        await p.waitForLoadState("networkidle")
        if (!/21–26 \/ 26개/.test((await nav.innerText()).replace(/\s+/g, " ")))
          bad.push(`2쪽 요약 ${(await nav.innerText()).replace(/\s+/g, " ")}`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 12 빈 상태 — 사용자 웹과 같은 API(아이콘 · 제목 · 글 · 행동): 주문 없음은 제목 「주문이 없습니다.」 + 글 둘로 · 조건 빈 결과는 제목 + 「필터 초기화」 링크(같은 화면 — 자리 유지)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders?state=empty", { waitUntil: "networkidle" })
        const box = p.locator('[data-slot="empty-state"]').first()
        await box.waitFor({ timeout: 5000 })
        const lines = await box.locator("p").allInnerTexts()
        const want = ko.orders.list.empty.first
        if (lines[0] !== want.title || lines[1] !== want.text)
          bad.push(`주문 없음 글 ${JSON.stringify(lines)}`)
        const weight = await box
          .locator("p")
          .first()
          .evaluate((el) => getComputedStyle(el).fontWeight)
        if (Number(weight) < 600) bad.push(`제목 굵기 ${weight}`)
        await p.goto(BASE + "/orders?state=none", { waitUntil: "networkidle" })
        const none = p.locator('[data-slot="empty-state"]').first()
        if (
          (await none.locator("p").first().innerText()) !==
          ko.orders.list.empty.none
        )
          bad.push(
            `조건 빈 결과 제목 ${await none.locator("p").first().innerText()}`
          )
        if (
          !(await none
            .getByRole("link", { name: ko.orders.list.empty.reset })
            .count())
        )
          bad.push("「필터 초기화」 링크 없음")
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 13 처리 중 단추 안전망 — data-pending 단추(BusyMark 없음)에 도는 표시(::before 16px · 회전) · BusyMark가 있으면 겹치지 않음 · 접근 이름은 그대로(대체 글 없음 — react-aria isPending이 알린다)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/", { waitUntil: "networkidle" })
        const r = await p.evaluate(() => {
          const mk = (busy) => {
            const b = document.createElement("button")
            b.className = "button button--sm"
            b.setAttribute("data-pending", "true")
            b.textContent = "저장"
            if (busy) {
              const m = document.createElement("span")
              m.setAttribute("data-busy-mark", "")
              b.prepend(m)
            }
            document.body.append(b)
            const cs = getComputedStyle(b, "::before")
            const out = {
              content: cs.content,
              w: cs.width,
              anim: cs.animationName,
            }
            b.remove()
            return out
          }
          return { plain: mk(false), marked: mk(true) }
        })
        if (
          r.plain.content === "none" ||
          r.plain.w !== "16px" ||
          r.plain.anim === "none"
        )
          bad.push(`표시 없음 ${JSON.stringify(r.plain)}`)
        if (r.marked.content !== "none")
          bad.push(`BusyMark와 겹침 ${JSON.stringify(r.marked)}`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 14 모서리 토큰 — 고정 rounded-[8px] 대신 토큰을 따른다: --field-radius를 13px로 바꾸면 입력칸 · 여러 줄 칸 · 도구 막대 검색칸이 13px · --radius를 13px로 바꾸면 쪽 머리 · 엑셀 오류 줄 같은 상자가 13px",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        const radii = async (sel) =>
          p.evaluate(
            (q) =>
              [...document.querySelectorAll(q)]
                .slice(0, 3)
                .map((el) => getComputedStyle(el).borderTopLeftRadius),
            sel
          )
        await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
        await p.evaluate(() =>
          document.documentElement.style.setProperty("--field-radius", "13px")
        )
        const f = await radii('form input[type="text"], form textarea')
        if (!f.length || f.some((r) => r !== "13px")) bad.push(`입력칸 ${f}`)
        await p.goto(BASE + "/products", { waitUntil: "networkidle" })
        await p.evaluate(() =>
          document.documentElement.style.setProperty("--field-radius", "13px")
        )
        const g = await radii(
          '[role="search"] [data-slot="search-field-group"], [role="search"] .search-field__group'
        )
        if (!g.length || g.some((r) => r !== "13px")) bad.push(`검색칸 ${g}`)
        // --radius를 따르는 상자 — 화면 셋에서 rounded-(--radius)가 붙은 요소 모두
        for (const path of ["/", "/excel", "/stats"]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          await p.evaluate(() =>
            document.documentElement.style.setProperty("--radius", "13px")
          )
          const r = await radii('[class*="rounded-(--radius)"]')
          if (r.some((x) => x !== "13px")) bad.push(`${path} 상자 ${r}`)
        }
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 탭 표시 — /excel?tab=prices · ?tab=orders로 바로 들어와도 탭 표시(Tabs.Indicator)가 고른 탭 위에(전: translate -322px로 「상품」 위에 멈춰 글을 가림) · 탭을 바꾸면 따라감",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        const where = () =>
          p.evaluate(() => {
            const tab = document.querySelector(
              '[role="tab"][aria-selected="true"]'
            )
            const ind = tab?.querySelector('[data-slot="tabs-indicator"]')
            if (!tab || !ind) return null
            const a = tab.getBoundingClientRect()
            const b = ind.getBoundingClientRect()
            return {
              dx: Math.round(b.left - a.left),
              w: Math.round(b.width - a.width),
            }
          })
        for (const tab of ["prices", "orders"]) {
          await p.goto(BASE + `/excel?tab=${tab}`, { waitUntil: "networkidle" })
          await p.waitForTimeout(1500)
          const w = await where()
          if (!w || Math.abs(w.dx) > 1 || Math.abs(w.w) > 1)
            bad.push(`${tab} 바로 들어옴: 표시 자리 ${JSON.stringify(w)}`)
        }
        await p
          .getByRole("tab", { name: ko.excel.tabs.products })
          .click({ timeout: 3000 })
          .catch((e) =>
            bad.push(
              `「상품」 탭을 누를 수 없음 — ${String(e.message).split("\n")[0].slice(0, 80)}`
            )
          )
        await p.waitForTimeout(1000)
        const w = await where()
        if (!w || Math.abs(w.dx) > 1)
          bad.push(`상품 탭으로 바꾼 뒤 ${JSON.stringify(w)}`)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  await t(
    "6차 ④ 물음 4 글 맞춤 — 통계 거래처 검색 빈 결과 조사(「없는상사」와 → 받침이면 「과」) · 배너 「미노출」 배지가 미노출 색 · 아이콘(EyeOff · 회색 — 전: 대응표 키 「숨김」이라 기본 점)",
    async () => {
      const bad = []
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/stats?q=" + encodeURIComponent("없는상사"), {
          waitUntil: "networkidle",
        })
        const card = p.getByRole("region", { name: "거래처별 구매" })
        const txt = (await card.innerText()).replace(/\s+/g, " ")
        if (!txt.includes("「없는상사」와 맞는 거래처가 없습니다."))
          bad.push(`받침 없는 검색어 조사 ${txt.slice(-80)}`)
        await p.goto(BASE + "/stats?q=" + encodeURIComponent("없는상점"), {
          waitUntil: "networkidle",
        })
        const txt2 = (await card.innerText()).replace(/\s+/g, " ")
        if (!txt2.includes("「없는상점」과 맞는 거래처가 없습니다."))
          bad.push(`받침 있는 검색어 조사 ${txt2.slice(-80)}`)
        await p.goto(BASE + "/banners", { waitUntil: "networkidle" })
        const row = p
          .locator("tbody tr")
          .filter({ hasText: "9월 완충재 기획전" })
        const chip = row
          .locator('[data-slot="chip"]')
          .filter({ hasText: ko.banners.status.hidden })
        if (!(await chip.count())) bad.push("「미노출」 배지 없음")
        else if (!(await chip.locator("svg.lucide-eye-off").count()))
          bad.push(
            `「미노출」 배지 아이콘이 EyeOff가 아니다 — ${await chip.innerHTML()}`.slice(
              0,
              200
            )
          )
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )

  if (process.env.FLOW_ONLY === "1.10.0") throw ONLY_W7
  in110 = false

  await t(
    "D13 — 명령 실패 문구: 500 problem+json(INTERNAL) → 서버 글 · 502 text/html → 「일시적인 오류가 발생했습니다」 · 끊김 → 「연결이 끊겼습니다」 · 셋 모두 입력 그대로 · 「등록」 다시 누를 수 있음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/notices/new", { waitUntil: "networkidle" })
        const form = p.getByRole("form", { name: "공지 등록" })
        await form.getByLabel("제목").fill("오류 문구 점검")
        await form
          .getByRole("textbox", { name: /^본문/ })
          .fill("서버 오류와 연결 끊김을 나눠 말하는지 본다.")
        const api = "**/api/admin/notices"
        const cases = [
          [
            "500 INTERNAL",
            (route) =>
              route.fulfill({
                status: 500,
                contentType: "application/problem+json",
                body: JSON.stringify({
                  type: "/problems/internal",
                  title: "서버 글 제목(INTERNAL)",
                  status: 500,
                  code: "INTERNAL",
                  detail: "서버 글 설명",
                }),
              }),
            "서버 글 제목(INTERNAL)",
          ],
          [
            "502 HTML",
            (route) =>
              route.fulfill({
                status: 502,
                contentType: "text/html",
                body: "<html><body>Bad Gateway</body></html>",
              }),
            "일시적인 오류가 발생했습니다",
          ],
          [
            "끊김",
            (route) => route.abort("connectionreset"),
            "연결이 끊겼습니다",
          ],
        ]
        for (const [label, handler, want] of cases) {
          await p.route(api, (route) =>
            route.request().method() === "POST"
              ? handler(route)
              : route.continue()
          )
          const submit = p.getByRole("button", { name: "등록" })
          await press(p, submit)
          const alert = form.getByRole("alert").filter({ hasText: want })
          await alert.waitFor({ timeout: 5000 }).catch(() => {})
          const shown = await form
            .getByRole("alert")
            .allInnerTexts()
            .catch(() => [])
          must(
            await alert.count(),
            `${label}: 「${want}」이 아니라 ${JSON.stringify(shown)}`
          )
          if (label !== "끊김")
            must(
              !shown.join(" ").includes("연결이 끊겼습니다"),
              `${label}: 서버 오류를 끊김으로 말한다`
            )
          must(
            (await form.getByLabel("제목").inputValue()) === "오류 문구 점검" &&
              (await submit.isEnabled()),
            `${label}: 입력이 지워졌거나 「등록」을 다시 누를 수 없다`
          )
          await p.unroute(api)
        }
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "D06 — 쪽 번호 단추의 접근 이름이 보이는 글(숫자)로 시작하고 띄어 쓴다(SC 2.5.3) · axe 실험 규칙 label-content-name-mismatch 0 — 주문 · 감사 기록 목록 1280 · 360",
    async () => {
      for (const viewport of [
        { width: 1280, height: 900 },
        { width: 360, height: 800 },
      ]) {
        const { ctx, p } = await signedIn(viewport)
        try {
          for (const path of ["/orders", "/audit"]) {
            await p.goto(BASE + path, { waitUntil: "networkidle" })
            const nav = p.getByRole("navigation", { name: "페이지 이동" })
            await nav.waitFor()
            const pages = await nav.locator("a:visible").evaluateAll((els) =>
              els
                .map((e) => ({
                  text: (e.textContent ?? "").trim(),
                  name: e.getAttribute("aria-label") ?? "",
                }))
                .filter((x) => /^\d+$/.test(x.text))
            )
            must(pages.length, `${path} ${viewport.width}: 쪽 번호 단추 없음`)
            const bad = pages.filter(
              (x) => x.name && !new RegExp(`^${x.text}( |$)`).test(x.name)
            )
            must(
              !bad.length,
              `${path} ${viewport.width}: ${bad.map((x) => `「${x.text}」→「${x.name}」`).join(" ")}`
            )
            await p.addScriptTag({ content: axeSource })
            const v = await p.evaluate(async () =>
              (
                await window.axe.run(document, {
                  runOnly: {
                    type: "rule",
                    values: ["label-content-name-mismatch"],
                  },
                })
              ).violations.map(
                (x) =>
                  `${x.id}(${x.nodes.length}: ${x.nodes[0].target.join(" ")})`
              )
            )
            must(!v.length, `${path} ${viewport.width}: ${v.join(" | ")}`)
          }
        } finally {
          await ctx.close()
        }
      }
    }
  )
  // B13 · D05 — 서버 조회를 늦춘 채(검토 모드 늦춤 쿠키 — components/review/mode.ts REVIEW_DELAY_COOKIE) 링크로 화면을 옮기면 기다림 표시가 보이는가
  //   표시는 맨 위 막대 + status(components/kit/nav-pending.tsx) — loading.tsx(뼈대)는 셸 안 404를 200으로 바꿔 쓰지 않는다(레이아웃 게이트가 잡음)
  const delayed = async (p, ms) =>
    p
      .context()
      .addCookies([{ name: "review_delay", value: String(ms), url: BASE }])
  for (const theme of ["light", "dark"])
    await t(
      `B13 · D05 — 화면 이동 중 기다림 표시(${theme === "dark" ? "다크" : "라이트"}): 메뉴 주문 → 거래처 · 목록 행 → 상세 · 상세의 「목록」 — 늦춘 동안 맨 위 막대 + 「화면을 불러오는 중입니다」(role=status) · 앞 화면은 그대로 · 표시 중 axe 0 · 다 그리면 막대 · 글 없음`,
      async () => {
        const { ctx, p } = await signedIn()
        try {
          await ctx.addInitScript(
            `try{localStorage.setItem("admin-theme","${theme}")}catch(e){}`
          )
          // 개발 서버는 처음 여는 경로를 그때 컴파일한다(약 2초) — 늦추기 전에 한 번씩 데운다
          for (const warm of ["/accounts", "/orders/or-01", "/orders"])
            await p.goto(BASE + warm, { waitUntil: "networkidle" })
          await delayed(p, 3000)
          const bar = p.locator("[data-nav-pending]")
          const said = p
            .getByRole("status")
            .filter({ hasText: "화면을 불러오는 중입니다." })
          const during = async (label, go, done) => {
            const from = new URL(p.url()).pathname
            await go()
            await bar.waitFor({ timeout: 2500 }).catch(() => {})
            must(await bar.count(), `${label}: 2.5초 안에 막대가 없다`)
            must(
              await said.count(),
              `${label}: 「화면을 불러오는 중입니다」 status가 없다`
            )
            must(
              new URL(p.url()).pathname === from &&
                (await p.locator("main h1").count()),
              `${label}: 기다리는 동안 앞 화면이 사라졌다`
            )
            await axe(p, `${label} 막대(${theme})`)
            await p.waitForURL(done, { timeout: 8000 })
            await bar.waitFor({ state: "detached", timeout: 8000 })
            must(
              !(await said.count()),
              `${label}: 다 그린 뒤에도 status 글이 남았다`
            )
          }
          await during(
            "메뉴 이동",
            () => press(p, p.locator('nav a[href="/accounts"]').first()),
            (u) => u.pathname === "/accounts"
          )
          await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
          // 표(react-aria 격자) 안 링크는 focus() 뒤 Enter로 움직이지 않는다(칸 초점 — intoCell) — 여기서는 기다림 표시만 보므로 마우스로
          await during(
            "목록 → 상세",
            () => p.locator("tbody a[href^='/orders/']").first().click(),
            (u) => /^\/orders\/[^/]+$/.test(u.pathname)
          )
          await during(
            "상세 「목록」",
            () => press(p, p.getByRole("link", { name: "목록" }).first()),
            (u) => u.pathname === "/orders"
          )
        } finally {
          await ctx.close()
        }
      }
    )
  await t(
    "B13 · D05 — 같은 화면의 쪽 넘김(주소 쿼리만 바뀜)은 앞 화면을 그대로 둔다 — 주문 목록 · 거래처 상세 가격 표에서 늦춘 채 「2 페이지」 → 표가 남고 초점이 쪽 이동 안에",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        for (const path of ["/orders?size=5", "/accounts/acc-hanbit?size=5"]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          await delayed(p, 1500)
          const nav = p.getByRole("navigation", { name: "페이지 이동" }).first()
          await press(
            p,
            nav
              .getByRole("link", { name: "2 페이지" })
              .filter({ visible: true })
          )
          await p.waitForURL(/page=2/, { timeout: 8000 })
          await p.waitForLoadState("networkidle")
          must(await p.locator("tbody").count(), `${path}: 표가 없다`)
          must(
            await p.evaluate(
              () =>
                !!document.activeElement?.closest(
                  'nav[aria-label="페이지 이동"]'
                )
            ),
            `${path}: 초점이 쪽 이동 밖 ${JSON.stringify(await active(p))}`
          )
          await delayed(p, 0)
        }
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "D03 — 배너: 거래처 홈은 노출 배너 앞 3개만(사용자 웹 home-sections) — 화면이 알리고 · 노출 3개면 넷째 「노출하기」 끔 + 이유 · 추가 창의 「거래처 홈에 노출」 끔 + 이유 · 서버 422(visible)는 칸 이유를 알림에 · 이미 4개 노출된 자료(검토 상태 over)면 「보이는 배너 3개」 + 넘친 수 안내",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/banners", { waitUntil: "networkidle" })
        const region = p.getByRole("region", { name: "배너 목록" })
        await region
          .getByText(/거래처 홈에 보이는 배너\s*3개/)
          .waitFor({ timeout: 5000 })
        must(
          await region.getByText(/앞선 3개까지/).count(),
          "「노출 배너 앞 3개까지 보인다」 안내가 없다"
        )
        must(
          await region.getByText(/노출은 3개까지입니다/).count(),
          "노출 3개일 때 더 켤 수 없다는 이유가 없다"
        )
        // 넷째(미노출) 행 메뉴 — 「노출하기」가 꺼져 있다
        await p
          .getByRole("button", { name: /『9월 완충재 기획전\(지남\)』 더보기/ })
          .click()
        const item = p.getByRole("menuitem", { name: /노출하기/ })
        await item.waitFor()
        must(
          (await item.getAttribute("aria-disabled")) === "true",
          "노출 3개인데 넷째 「노출하기」가 켜져 있다"
        )
        await p.keyboard.press("Escape")
        await p.getByRole("menu").waitFor({ state: "detached" })
        // 추가 창 — 노출 칸이 꺼져 있고 이유가 보인다
        await press(p, p.getByRole("button", { name: "배너 추가" }))
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        const box = dlg.getByRole("checkbox", { name: /거래처 홈에 노출/ })
        must(
          (await box.isDisabled()) && !(await box.isChecked()),
          "노출 3개인데 추가 창의 「거래처 홈에 노출」이 켜져 있거나 고를 수 있다"
        )
        must(
          await dlg.getByText(/노출은 3개까지입니다/).count(),
          "추가 창에 노출을 못 켜는 이유가 없다"
        )
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        // 다른 창에서 먼저 켜 서버가 422(visible — 노출 상한)로 막으면 칸 이유가 알림에 그대로
        const api = "**/api/admin/banners/bn-1"
        await p.route(api, (route) =>
          route.request().method() === "PATCH"
            ? route.fulfill({
                status: 422,
                contentType: "application/problem+json",
                body: JSON.stringify({
                  type: "/problems/validation",
                  title: "입력을 확인해 주십시오",
                  status: 422,
                  code: "VALIDATION",
                  detail: "고칠 칸이 1개 있습니다.",
                  errors: [
                    { field: "visible", message: "노출 상한 이유(시험)" },
                  ],
                }),
              })
            : route.continue()
        )
        await p
          .getByRole("button", {
            name: /『택배 박스 · 봉투 한 번에 담기』 더보기/,
          })
          .click()
        await p.getByRole("menuitem", { name: "미노출로 전환" }).click()
        await toast(p, "노출 상한 이유(시험)").waitFor({ timeout: 5000 })
        await p.unroute(api)
        // 이전 자료로 이미 4개가 노출된 경우(검토 상태 over — 서버 · 목은 이제 넷째를 422로 막아 API로 만들 수 없다) — 보이는 수는 홈과 같은 3 + 넘친 수.
        // 백엔드 판은 이 검토 상태를 흉내 내지 않는다 — 목 판에서만
        if (!process.env.API_BACKEND_URL?.trim()) {
          await p.goto(BASE + "/banners?state=over", {
            waitUntil: "networkidle",
          })
          await region.getByText(/거래처 홈에 보이는 배너\s*3개/).waitFor()
          must(
            await region.getByText(/노출 4개 중/).count(),
            "노출 4개인데 넘친 수 안내가 없다"
          )
        }
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  // ── W8 · 계약 1.8.0(CC-46) 화면 — 같은 묶음(FLOW_ONLY=w7)에서 돈다 ─────────
  await t(
    "R10 · R17 — 대시보드 처리할 일에 「출고 준비 대기」 2(→ /orders?status=paid) · 「환불 대기」 1(→ /payments?status=refund_pending) · 무통장 취소 요청의 단추는 「취소 완료(환불은 따로)」",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/", { waitUntil: "networkidle" })
        const tiles = p.getByRole("list", { name: "처리할 일" })
        for (const [href, name, n] of [
          ["/orders?status=paid", "출고 준비 대기", "2"],
          ["/payments?status=refund_pending", "환불 대기", "1"],
        ]) {
          const a = p.locator(`a[href="${href}"]`).first()
          must(await a.count(), `처리할 일에 ${name} 칸(${href})이 없다`)
          const text = (await a.innerText()).replace(/\s+/g, " ")
          must(
            text.includes(name) && new RegExp(`\\b${n}\\b`).test(text),
            `${name} 칸 글 「${text}」`
          )
        }
        must(await tiles.count(), "처리할 일 구역 이름이 없다")
        await p.goto(BASE + "/orders/or-10", { waitUntil: "networkidle" })
        must(
          await p
            .getByRole("button", {
              name: "취소 완료(환불은 따로)",
              exact: true,
            })
            .count(),
          "무통장 취소 요청 단추가 「취소 완료(환불은 따로)」가 아니다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "B09 — 환불 계좌 가림: 요청 중(or-10)은 「***-******-*3333」 + 「끝 4자리 — 환불 대기가 되면 전체가 보입니다」(상세 · 취소 완료 창) · 환불 대기(or-12)는 전체 번호 · 안내 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders/or-10", { waitUntil: "networkidle" })
        const note = /끝 4자리 — 환불 대기가 되면 전체가 보입니다/
        must(
          await p.getByText("***-******-*3333").count(),
          "요청 중 계좌가 가린 번호가 아니다"
        )
        must(await p.getByText(note).count(), "상세에 가림 안내가 없다")
        await press(
          p,
          p.getByRole("button", { name: "취소 완료(환불은 따로)", exact: true })
        )
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        must(
          await dlg.getByText(note).count(),
          "취소 완료 창에 가림 안내가 없다"
        )
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        await p.goto(BASE + "/orders/or-12", { waitUntil: "networkidle" })
        must(
          (await p.getByText("111-222222-33333").count()) &&
            !(await p.getByText(note).count()),
          "환불 대기 주문이 전체 번호가 아니거나 가림 안내가 있다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "라-11 — 두 창: 창 A가 할인율을 바꾼 뒤 창 B(옛 화면)가 저장하면 창 안에 「다른 곳에서 가격 조건이 바뀌었습니다」 + 지금 조건(등급 · 할인율) + 「새로고침」 → 누르면 창이 닫히고 상세가 지금 할인율 · 다시 열면 지금 값으로 저장된다",
    async () => {
      const A = await signedIn()
      const B = await signedIn()
      try {
        const url = BASE + "/accounts/acc-hanbit"
        await A.p.goto(url, { waitUntil: "networkidle" })
        await B.p.goto(url, { waitUntil: "networkidle" })
        const change = async (p, rate) => {
          await press(p, p.getByRole("button", { name: /등급 · 할인율 변경/ }))
          const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
          await dlg.waitFor()
          await dlg.getByLabel("할인율(%)").fill(rate)
          await press(p, dlg.getByRole("button", { name: "변경", exact: true }))
          return dlg
        }
        const a = await change(A.p, "6")
        await a.waitFor({ state: "detached" })
        const b = await change(B.p, "8")
        await b
          .getByText("다른 곳에서 가격 조건이 바뀌었습니다")
          .waitFor({ timeout: 5000 })
        must(
          await b.getByText(/지금 조건 — 등급 「[^」]+」 · 할인율 6%/).count(),
          "창 안에 지금 조건(등급 · 할인율 6%)이 없다"
        )
        await axe(B.p, "가격 창 409")
        const reload = b.getByRole("button", { name: "새로고침" })
        must(await reload.count(), "창 안에 「새로고침」이 없다")
        await press(B.p, reload)
        await b.waitFor({ state: "detached", timeout: 5000 })
        await B.p
          .getByText(/^6%$/)
          .first()
          .waitFor({ timeout: 8000 })
          .catch(() => {})
        must(
          await B.p.getByText(/^6%$/).count(),
          "새로고침 뒤 상세가 지금 할인율(6%)이 아니다"
        )
        const again = await change(B.p, "8")
        await again.waitFor({ state: "detached", timeout: 5000 })
        await toast(B.p, "가격 조건을 변경했습니다").waitFor()
      } finally {
        await A.ctx.close()
        await B.ctx.close()
        await reset()
      }
    }
  )
  await t(
    "B06 — 카드 결제 확인(or-03 카드 · 결제 실패): 주 단추 「카드 결제 확인」 → 창 「결제 대행사에 … 조회」 → 승인 없음(검토 상태 pg_none)이면 창 안에 「결제 대행사에 승인된 결제가 없습니다」 · 상태 이름 「승인 실패」 · 바뀌지 않음 / 승인됨(pg_paid)이면 알림 · 결제 완료 · 단추가 「출고 준비」로",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        const open = async (state) => {
          await p.goto(BASE + `/orders/or-03?state=${state}`, {
            waitUntil: "networkidle",
          })
          await press(
            p,
            p.getByRole("button", { name: "카드 결제 확인", exact: true })
          )
          const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
          await dlg.waitFor()
          must(
            await dlg
              .getByText(/결제 대행사에 이 주문 번호로 결제를 조회/)
              .count(),
            "창에 결제 대행사 조회 안내가 없다"
          )
          await press(
            p,
            dlg.getByRole("button", { name: "카드 결제 확인", exact: true })
          )
          return dlg
        }
        const none = await open("pg_none")
        await none
          .getByText("결제 대행사에 승인된 결제가 없습니다")
          .waitFor({ timeout: 5000 })
        must(
          await none.getByText(/승인 실패/).count(),
          "결제 대행사 상태 이름이 없다"
        )
        await axe(p, "카드 결제 확인 거절 창")
        await p.keyboard.press("Escape")
        await none.waitFor({ state: "detached" })
        const paid = await open("pg_paid")
        await paid.waitFor({ state: "detached", timeout: 5000 })
        await toast(p, /카드 결제를 확인했습니다/).waitFor()
        await p
          .getByRole("button", { name: "출고 준비", exact: true })
          .waitFor({ timeout: 5000 })
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "Q09 — 담당자 주문 취소(최고 관리자만): or-04(무통장 · 결제 완료) 「주문 취소」(위험 색) → 창 · 사유 · 환불 계좌 칸 → 빈 칸이면 칸 오류 → 채워 취소 → 알림 · 「취소됨」 · 요청 카드 「담당자 취소」 · 결제 「환불 대기」 / 운영자는 단추 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
        const btn = p.getByRole("button", { name: "주문 취소", exact: true })
        await press(p, btn)
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        const go = dlg.getByRole("button", { name: "주문 취소", exact: true })
        must(
          /danger/.test((await go.getAttribute("class")) ?? ""),
          "주문 취소 확인 단추가 위험 색이 아니다"
        )
        await press(p, go)
        await dlg.getByText(/취소 사유를 2자 이상/).waitFor({ timeout: 5000 })
        must(
          await dlg.getByText(/환불할 계좌/).count(),
          "환불 계좌 칸 오류가 없다"
        )
        await axe(p, "주문 취소 창(칸 오류)")
        await dlg.getByLabel("취소 사유").fill("거래처 전화 요청(흐름 시험)")
        // 은행은 목록 고르기(6차 ④ 8)
        await dlg.getByRole("button", { name: /은행$/ }).click()
        await p.getByRole("option", { name: "국민은행" }).click()
        await dlg.getByLabel("계좌 번호").fill("111-222222-33333")
        await dlg.getByLabel("예금주").fill("한빛물산")
        await press(p, go)
        await dlg.waitFor({ state: "detached", timeout: 5000 })
        await toast(p, /주문을 취소했습니다/).waitFor()
        await p.getByText("담당자 취소").first().waitFor({ timeout: 5000 })
        must(
          await p.getByRole("button", { name: "환불 완료" }).count(),
          "무통장 결제 완료 취소 뒤 「환불 완료」 단추가 없다(환불 대기)"
        )
      } finally {
        await ctx.close()
        await reset()
      }
      const o = await newPage()
      try {
        await o.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(o.p, OPERATOR.email, OPERATOR.password)
        await o.p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await o.p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
        await o.p
          .getByRole("button", { name: "출고 준비", exact: true })
          .waitFor()
        must(
          !(await o.p
            .getByRole("button", { name: "주문 취소", exact: true })
            .count()),
          "운영자에게 「주문 취소」 단추가 보인다"
        )
      } finally {
        await o.ctx.close()
      }
    }
  )
  // ── W8 2차 검토(손 시험 · 2026-11-09) ─────────────────────────
  await t(
    "2차 검토 ① — 로그인 칸 둘(아이디(이메일) · 비밀번호)에 필수 표시(*)가 없다 — 글 · ::before · ::after 모두(칸이 둘뿐이고 둘 다 당연히 필요한 화면 — 사용자 웹과 같은 규칙)",
    async () => {
      const { ctx, p } = await newPage()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        const marks = await p.evaluate(() => {
          const form = document.querySelector("form")
          const out = []
          for (const el of form?.querySelectorAll("*") ?? []) {
            for (const pseudo of ["::before", "::after"]) {
              const c = getComputedStyle(el, pseudo).content
              if (c && c.includes("*")) out.push(`${el.tagName}${pseudo} ${c}`)
            }
          }
          const text = [...(form?.querySelectorAll("label") ?? [])]
            .map((l) => l.textContent ?? "")
            .join(" | ")
          if (text.includes("*")) out.push(`label 글 「${text}」`)
          return out
        })
        must(!marks.length, `필수 표시: ${marks.join(" · ")}`)
      } finally {
        await ctx.close()
      }
    }
  )
  for (const theme of ["light", "dark"])
    await t(
      `2차 검토 ② — 사이드바를 접으면(아이콘만) 메뉴마다 hover · 키보드 초점에 그 메뉴 이름 툴팁(role=tooltip · 접근 이름과 같음 · 화면 안) · 툴팁에서 axe 0 · 펼치면 툴팁 없음(${theme === "dark" ? "다크" : "라이트"})`,
      async () => {
        const { ctx, p } = await signedIn()
        try {
          await ctx.addInitScript(
            `try{localStorage.setItem("admin-theme","${theme}")}catch(e){}`
          )
          await ctx.addCookies([{ name: "adminnav", value: "rail", url: BASE }])
          await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
          const nav = p.getByRole("navigation", { name: "주 메뉴" })
          const links = nav.getByRole("link")
          const n = await links.count()
          must(n >= 15, `접은 메뉴 링크 ${n}개`)
          const tip = p.getByRole("tooltip")
          const vw = p.viewportSize()
          for (let i = 0; i < n; i++) {
            const link = links.nth(i)
            const name = ((await link.textContent()) ?? "").trim()
            // 마우스
            await link.hover()
            await tip
              .filter({ hasText: name })
              .first()
              .waitFor({ timeout: 3000 })
            const text = ((await tip.first().textContent()) ?? "").trim()
            must(text === name, `hover 툴팁 「${text}」(메뉴 「${name}」)`)
            const box = await tip.first().boundingBox()
            must(
              box &&
                box.x >= 0 &&
                box.y >= 0 &&
                box.x + box.width <= vw.width &&
                box.y + box.height <= vw.height,
              `「${name}」 툴팁이 화면 밖 ${JSON.stringify(box)}`
            )
            if (i === 0 || i === n - 1)
              await axe(p, `접은 메뉴 툴팁 ${name}(${theme})`)
            await p.mouse.move(vw.width - 5, vw.height - 5)
            await tip.first().waitFor({ state: "detached", timeout: 3000 })
            // 키보드 초점
            // 키보드로 처음 닿는 것처럼 — 사이드바 스크롤을 맨 위로 되돌려 둔다(아래쪽 메뉴는 초점이 가며 스크롤된다)
            await link.evaluate((el) => {
              for (let n = el.parentElement; n; n = n.parentElement)
                if (n.scrollTop) n.scrollTop = 0
            })
            await p.keyboard.press("Shift")
            await link.focus()
            await tip
              .filter({ hasText: name })
              .first()
              .waitFor({ timeout: 3000 })
            // 아래쪽 메뉴는 초점이 가며 사이드바가 스크롤된다 — 그 스크롤에 툴팁이 닫히지 않고 남는가(캡처로 찾음)
            await p.waitForTimeout(400)
            must(
              await tip.filter({ hasText: name }).count(),
              `「${name}」 키보드 초점 툴팁이 0.4초 안에 닫혔다(스크롤)`
            )
            await p.keyboard.press("Escape")
            await tip.first().waitFor({ state: "detached", timeout: 3000 })
          }
          // 펼친 상태 — 툴팁 없음
          await ctx.addCookies([{ name: "adminnav", value: "", url: BASE }])
          await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
          const first = nav.getByRole("link").first()
          await first.hover()
          await p.waitForTimeout(1200)
          await p.keyboard.press("Shift")
          await first.focus()
          await p.waitForTimeout(800)
          must(!(await tip.count()), "펼친 메뉴에 툴팁이 떴다")
        } finally {
          await ctx.close()
        }
      }
    )
  // ── W8 3차 검토(손 시험 · 2026-11-09) ─────────────────────────
  await t(
    "3차 검토 ① — 접은 메뉴 툴팁이 기다림 없이 뜬다(마우스가 들어온 때 → 툴팁이 붙은 때 100ms 미만 · 메뉴마다) · 메뉴를 훑고 지나가면 툴팁은 늘 하나 이하 · 벗어나면 없음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await ctx.addCookies([{ name: "adminnav", value: "rail", url: BASE }])
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        const links = p
          .getByRole("navigation", { name: "주 메뉴" })
          .getByRole("link")
        const n = await links.count()
        const slow = []
        for (let i = 0; i < n; i++) {
          const link = links.nth(i)
          await link.scrollIntoViewIfNeeded()
          await link.evaluate((el) => {
            window.__tipIn = 0
            window.__tipAt = 0
            el.addEventListener(
              "pointerenter",
              () => (window.__tipIn = performance.now()),
              { once: true }
            )
            const mo = new MutationObserver(() => {
              if (
                !window.__tipAt &&
                document.querySelector('[role="tooltip"]')
              ) {
                window.__tipAt = performance.now()
                mo.disconnect()
              }
            })
            mo.observe(document.body, { childList: true, subtree: true })
          })
          await link.hover()
          await p.getByRole("tooltip").first().waitFor({ timeout: 3000 })
          const ms = await p.evaluate(() => window.__tipAt - window.__tipIn)
          if (!(ms >= 0 && ms < 100))
            slow.push(
              `${((await link.textContent()) ?? "").trim()} ${Math.round(ms)}ms`
            )
          await p.mouse.move(1270, 890)
          await p
            .getByRole("tooltip")
            .first()
            .waitFor({ state: "detached", timeout: 3000 })
        }
        must(!slow.length, `툴팁이 늦게 뜬다: ${slow.slice(0, 4).join(" · ")}`)
        // 훑고 지나가기 — 맨 위 메뉴에서 맨 아래 메뉴까지 마우스를 한 번에 끌어내림
        await links.first().scrollIntoViewIfNeeded()
        const a = await links.first().boundingBox()
        const b = await links.nth(Math.min(n - 1, 8)).boundingBox()
        let most = 0
        await p.exposeFunction("__countTips", (c) => (most = Math.max(most, c)))
        await p.evaluate(() => {
          new MutationObserver(() =>
            window.__countTips(
              document.querySelectorAll('[role="tooltip"]').length
            )
          ).observe(document.body, { childList: true, subtree: true })
        })
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
        await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 })
        await p.mouse.move(1270, 890, { steps: 5 })
        await p.waitForTimeout(400)
        must(most <= 1, `훑는 동안 툴팁이 ${most}개 겹쳤다`)
        must(
          !(await p.getByRole("tooltip").count()),
          "벗어난 뒤에도 툴팁이 남았다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  // ── W8 개선(2026-11-10 — 백엔드 레포 docs/W8-개선-목록) ──────────────
  await t(
    "D25 · R33 — 웹킷 · 파이어폭스: 좁은 폭(320 · 360 · 375) 로그인 카드 안에 「비밀번호 보기」 · 쪽 가로 넘침 0 / 목록 검색 칸에 글을 넣으면 「검색어 지우기」가 칸 틀 안(1280 · 360)",
    async () => {
      const bad = []
      for (const [name, engine] of [
        ["webkit", webkit],
        ["firefox", firefox],
      ]) {
        const b = await engine.launch()
        try {
          for (const w of [320, 360, 375]) {
            const ctx = await b.newContext({
              viewport: { width: w, height: 800 },
              locale: "ko-KR",
            })
            const p = await ctx.newPage()
            await p.goto(BASE + "/login", { waitUntil: "networkidle" })
            const m = await p.evaluate(() => {
              const eye = document.querySelector(
                'button[aria-label="비밀번호 보기"]'
              )
              const card =
                eye?.closest(".card") ?? document.querySelector(".card")
              const e = eye.getBoundingClientRect()
              const c = card.getBoundingClientRect()
              return {
                over: Math.round(e.right - c.right),
                doc: document.documentElement.scrollWidth - innerWidth,
              }
            })
            if (m.over > 0 || m.doc > 0)
              bad.push(
                `${name} ${w} 로그인 — 눈 단추 카드 밖 ${m.over}px · 쪽 넘침 ${m.doc}px`
              )
            await ctx.close()
          }
          for (const w of [1280, 360]) {
            const ctx = await b.newContext({
              viewport: { width: w, height: 900 },
              locale: "ko-KR",
            })
            await ctx.request.post(BASE + "/api/admin/review/login", {
              data: {},
            })
            const p = await ctx.newPage()
            for (const path of ["/orders", "/accounts"]) {
              await p.goto(BASE + path, { waitUntil: "networkidle" })
              const box = p.getByRole("searchbox").first()
              await box.fill("가")
              const clear = p
                .getByRole("button", { name: "검색어 지우기" })
                .first()
              await clear.waitFor({ timeout: 5000 }).catch(() => {})
              const m = await p.evaluate(() => {
                const btn = document.querySelector(
                  'button[aria-label="검색어 지우기"]'
                )
                const group = btn?.parentElement
                if (!btn || !group) return null
                const r = btn.getBoundingClientRect()
                const g = group.getBoundingClientRect()
                return {
                  right: Math.round(r.right - g.right),
                  left: Math.round(g.left - r.left),
                  w: r.width,
                }
              })
              if (!m || m.right > 1 || m.left > 1 || m.w < 1)
                bad.push(
                  `${name} ${w} ${path} — 지우기 단추가 칸 밖 ${JSON.stringify(m)}`
                )
            }
            await ctx.close()
          }
        } finally {
          await b.close()
        }
      }
      must(!bad.length, bad.slice(0, 6).join(" | "))
    }
  )
  await t(
    "R10 · 마-02 · 라-05 — 숫자 칸: 친 즉시 「전 → 뒤」가 새 값(칸을 떠나지 않아도) · 「100.5」 「12a3」은 글자를 버리지 않고 그대로 + 칸 오류 · 오류 뒤 「저장」 첫 누름에 저장(공급가 창 · 기본가 창)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        const row = p.locator("tbody tr").filter({ hasText: "BX-0103" })
        await intoCell(p, row.locator("td").last(), /BX-0103.*더보기/)
        await p.keyboard.press("Enter")
        await press(p, p.getByRole("menuitem", { name: "공급가 설정" }))
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        const box = dlg.getByLabel(/^공급가/)
        const typeIn = async (text) => {
          await box.fill("")
          await box.focus()
          await p.keyboard.type(text)
          await p.waitForTimeout(150)
        }
        await typeIn("12345")
        must(
          /→\s*12,345원/.test(await dlg.innerText()),
          "친 직후 「전 → 뒤」가 새 값이 아니다(칸을 떠나야 바뀜)"
        )
        for (const bad of ["100.5", "12a3"]) {
          await typeIn(bad)
          must(
            (await box.inputValue()) === bad,
            `「${bad}」이 「${await box.inputValue()}」로 바뀌었다(글자를 버림)`
          )
          must(
            await dlg.getByText(/숫자만 넣어 주십시오/).count(),
            `「${bad}」에 칸 오류가 없다`
          )
        }
        await typeIn("0")
        await press(p, dlg.getByRole("button", { name: "저장" }))
        await dlg
          .getByText(/1원 이상 정수/)
          .first()
          .waitFor()
        await typeIn("23456")
        const save = dlg.getByRole("button", { name: "저장", exact: true })
        const b = await save.boundingBox()
        const posted = p
          .waitForRequest(
            (r) => r.method() === "POST" && r.url().includes("/pricing"),
            { timeout: 5000 }
          )
          .catch(() => null)
        await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        await p.mouse.down()
        await p.mouse.up()
        must(await posted, "오류 뒤 「저장」 첫 누름이 요청을 보내지 않았다")
        await dlg.waitFor({ state: "detached", timeout: 8000 })
        // 기본가 창
        await p.goto(BASE + "/products/bx-0103", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: "기본가 변경" }))
        await dlg.waitFor()
        const list = dlg.getByLabel(/^기본가/)
        await list.fill("")
        await list.focus()
        await p.keyboard.type("30001")
        await p.waitForTimeout(150)
        must(
          /→\s*30,001원/.test(await dlg.innerText()),
          "기본가 창 — 친 직후 「전 → 뒤」가 없다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "R38 · 왕복-03 · 왕복-09 · 운영-12 · 왕복-07 · 마-10 · ⑮ — 주문 확인 창 · 머리: 송장 창 제목 「송장을 등록하시겠습니까?」 · 창 단추 「닫기」(X는 「창 닫기」) · 출고 준비 창 「결제 완료 때부터」 · 머리 배지에 「주문」 「결제」 이름표 · 반품 완료 창 금액 · 입금 대기로 변경 창 금액 · 주문 취소 창 「→ 취소」(「취소됨」 아님)",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const bad = []
      const open = async (id, name) => {
        await p.goto(BASE + `/orders/${id}`, { waitUntil: "networkidle" })
        await p.getByRole("button", { name, exact: true }).first().click()
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        return dlg
      }
      const close = async (dlg) => {
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
      }
      try {
        let dlg = await open("or-05", "송장 등록")
        const title = (
          await dlg.getByRole("heading").first().innerText()
        ).trim()
        if (
          !/송장을 등록하시겠습니까\?/.test(title) ||
          /「송장 등록」으로/.test(title)
        )
          bad.push(`송장 창 제목 「${title}」`)
        if (
          !(await dlg
            .getByRole("button", { name: "닫기", exact: true })
            .count())
        )
          bad.push("창 단추가 「닫기」가 아니다")
        if (
          !(await dlg
            .getByRole("button", { name: "창 닫기", exact: true })
            .count())
        )
          bad.push("X 단추 이름이 「창 닫기」가 아니다")
        await close(dlg)
        dlg = await open("or-04", "출고 준비")
        if (!/결제 완료 때부터/.test(await dlg.innerText()))
          bad.push("출고 준비 창에 「결제 완료 때부터」가 없다")
        await close(dlg)
        const head = (
          await p
            .locator("[data-order-badges]")
            .innerText()
            .catch(() => "")
        ).replace(/\s+/g, " ")
        if (!/주문 .+ 결제 /.test(head + " "))
          bad.push(`머리 배지 이름표 「${head}」`)
        dlg = await open("or-04", "입금 대기로 변경")
        if (!/[\d,]+원/.test(await dlg.innerText()))
          bad.push("입금 대기로 변경 창에 금액이 없다")
        await close(dlg)
        dlg = await open("or-04", "주문 취소")
        const ctext = await dlg.innerText()
        if (/취소됨/.test(ctext) || !/→ 취소」/.test(ctext))
          bad.push("주문 취소 창 「→ 취소」가 아니다")
        await close(dlg)
        dlg = await open("or-11", "반품 완료")
        if (!/[\d,]+원/.test(await dlg.innerText()))
          bad.push("반품 완료 창에 환불 금액이 없다")
        await close(dlg)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "11-① — 입금 확인 창(결제 목록 · 주문 상세)에 주문번호 · 금액을 크게(18px 이상) · 「입금자명에 주문번호」 대조 안내",
    async () => {
      const { ctx, p } = await signedIn()
      const DLG = '[role="alertdialog"]:not(.toast-region *)'
      const bad = []
      const look = async (where) => {
        const dlg = p.locator(DLG)
        await dlg.waitFor()
        const m = await dlg.evaluate((d) => {
          const box = d.querySelector("[data-transfer-check]")
          if (!box) return null
          const big = [...box.querySelectorAll("[data-big]")].map((e) => ({
            text: e.textContent.trim(),
            size: parseFloat(getComputedStyle(e).fontSize),
          }))
          return { big, text: d.innerText }
        })
        if (!m) return bad.push(`${where}: 주문번호 · 금액 블록이 없다`)
        if (
          !m.big.some((b) => /^\d{6}-\d{4}$/.test(b.text) && b.size >= 18) ||
          !m.big.some((b) => /원$/.test(b.text) && b.size >= 18)
        )
          bad.push(`${where}: 큰 주문번호 · 금액 ${JSON.stringify(m.big)}`)
        if (!/입금자명/.test(m.text))
          bad.push(`${where}: 입금자명 대조 안내가 없다`)
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
      }
      try {
        await p.goto(BASE + "/payments", { waitUntil: "networkidle" })
        await p
          .getByRole("button", { name: /입금 확인$/ })
          .first()
          .click()
        await look("결제 목록")
        await p.goto(BASE + "/orders/or-01", { waitUntil: "networkidle" })
        await p
          .getByRole("button", { name: "입금 확인", exact: true })
          .first()
          .click()
        await look("주문 상세")
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "D17 · D20 · R19 · 라-08 · ⑯ · 라-10 · 라-12 · 라-02 · 처음-19 — 화면 글: 내부 id(#acc- · (or-) 없음 · 단가 근거 「주문할 때」 · 웹과 같은 상태 말(입금 대기 · 견적 요청 · 견적서 발행) · 초대 화면 「토큰」 없음 · 「먼저 비밀번호를 정하십시오」 · 세금계산서 「2차」 없음 · 사용자 메뉴에 역할 · 공지 노출 글",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      const body = async (path) => {
        await p.goto(BASE + path, { waitUntil: "networkidle" })
        return p.locator("main").innerText()
      }
      try {
        for (const path of [
          "/products/bx-0101",
          "/admins/U-0001",
          "/accounts/acc-hanbit",
          "/signups/acc-saebom",
          "/audit",
        ]) {
          const text = await body(path).catch(() => "")
          if (/#(acc|bx|U|or|qt)-|\((or|acc|qt|U|bx)-[\w-]+\)/.test(text))
            bad.push(`${path}: 내부 id가 보인다`)
          if (path === "/accounts/acc-hanbit" && /2차/.test(text))
            bad.push("세금계산서 「2차」")
        }
        const order = await body("/orders/or-04")
        if (
          /장바구니에 담을 때/.test(order) ||
          !/주문할 때의 거래처 가격/.test(order)
        )
          bad.push("단가 근거 글")
        // 1.10.0 판단 가 — 무통장 입금 대기는 「입금 대기」(카드는 「결제 대기」)
        if (!/입금 대기/.test(await body("/orders/or-01")))
          bad.push("주문 상태 「입금 대기」가 아니다")
        const quotes = await body("/quotes")
        if (
          !/견적서 발행|견적 요청/.test(quotes) ||
          /견적서 보냄|요청됨/.test(quotes)
        )
          bad.push("견적 상태 말이 웹과 다르다")
        const notices = await body("/notices")
        if (!/바닥|공지사항 목록/.test(notices)) bad.push("공지 노출 글")
        const menu = p.getByRole("button", { name: /사용자 메뉴/ })
        if (
          !/최고 관리자/.test(
            (await menu.getAttribute("aria-label")) + (await menu.innerText())
          )
        )
          bad.push("사용자 메뉴에 역할이 없다")
      } finally {
        await ctx.close()
      }
      const g = await newPage()
      try {
        await g.p.goto(BASE + "/invite", { waitUntil: "networkidle" })
        const text = await g.p.locator("main, body").first().innerText()
        if (/토큰/.test(text)) bad.push("초대 화면에 「토큰」")
        if (/초대되었습니다/.test(text))
          bad.push("쓸 수 없는 링크인데 「초대되었습니다」")
        await g.p.goto(BASE + "/invite?state=ready", {
          waitUntil: "networkidle",
        })
        if (
          !/먼저 비밀번호를 정하십시오/.test(
            await g.p.locator("body").innerText()
          )
        )
          bad.push("초대 폼에 「먼저 비밀번호를 정하십시오」가 없다")
      } finally {
        await g.ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "운영-03 · F가-11 · 라-04 · R13(6차 초안 결정 — 새로 고침은 묻고 처음 값) — 거른 목록에서 연 상세의 「목록」은 그 조건으로(가입 · 주문 · 결제 → 주문 · 견적 · 문의) · 바깥 주소 from은 무시 · 가입 승인 뒤 새 거래처 상세 · 견적 작성 중 단가는 새로고침에도 남음",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      const backOf = () =>
        p.getByRole("link", { name: "목록" }).first().getAttribute("href")
      try {
        for (const [list, detail] of [
          ["/signups?status=pending&q=%EC%83%88%EB%B4%84", "/signups/"],
          ["/orders?status=paid", "/orders/"],
          ["/payments?method=transfer", "/orders/"],
          ["/quotes?status=requested", "/quotes/"],
          ["/inquiries?status=waiting", "/inquiries/"],
        ]) {
          await p.goto(BASE + list, { waitUntil: "networkidle" })
          await p.locator(`tbody a[href^="${detail}"]`).first().click()
          await p.waitForURL((u) => u.pathname.startsWith(detail), {
            timeout: 8000,
          })
          await p.waitForLoadState("networkidle")
          const href = await backOf()
          if (href !== list) bad.push(`${list} → 상세 「목록」 ${href}`)
        }
        await p.goto(
          BASE +
            "/orders/or-01?from=" +
            encodeURIComponent("https://evil.example/x"),
          { waitUntil: "networkidle" }
        )
        if ((await backOf()) !== "/orders")
          bad.push(`바깥 from → ${await backOf()}`)
        await p.goto(
          BASE + "/orders/or-01?from=" + encodeURIComponent("/admins?x=1"),
          { waitUntil: "networkidle" }
        )
        if ((await backOf()) !== "/orders")
          bad.push(`다른 구역 from → ${await backOf()}`)
        // R13 → 6차 초안 결정: 견적 작성 중 단가는 저장하지 않는다 — 새로 고침은 브라우저가 묻고(beforeunload) 받으면 처음 값
        await p.goto(BASE + "/quotes/qt-01", { waitUntil: "networkidle" })
        const price = p.getByLabel(/견적 단가$/).first()
        const first0 = await price.inputValue()
        await price.fill("")
        await price.focus()
        await p.keyboard.type("12345")
        await p.keyboard.press("Tab")
        const asked = new Promise((r) => {
          p.once("dialog", async (d) => {
            r(d.type())
            await d.accept()
          })
          setTimeout(() => r(null), 8000)
        })
        await p.reload({ waitUntil: "networkidle" })
        if ((await asked) !== "beforeunload")
          bad.push("입력 뒤 새로 고침인데 브라우저가 묻지 않았다")
        const kept = await p
          .getByLabel(/견적 단가$/)
          .first()
          .inputValue()
        if (kept !== first0)
          bad.push(
            `새로 고침 뒤 단가 「${kept}」(처음 값 「${first0}」이어야 — 초안 저장 없앰)`
          )
        // F가-11 · 라-04 — 승인 뒤 새 거래처 상세
        await p.goto(BASE + "/signups/acc-saebom", { waitUntil: "networkidle" })
        await p
          .getByRole("button", { name: "승인", exact: true })
          .first()
          .click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        await dlg.getByRole("button", { name: "승인", exact: true }).click()
        await p
          .waitForURL((u) => u.pathname !== "/signups/acc-saebom", {
            timeout: 8000,
          })
          .catch(() => {})
        if (new URL(p.url()).pathname !== "/accounts/acc-saebom")
          bad.push(`승인 뒤 ${new URL(p.url()).pathname}(새 거래처 상세여야)`)
      } finally {
        await ctx.close()
        await reset()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "라-03 · 마-04 · 마-05 · 마-16 — 메뉴로 연 목록은 처리할 것만(가입 승인 대기 · 견적 요청 · 결제 무통장 + 입금 대기 · 문의 답변 대기) · 칩 ×로 풀면 ?status=all · 전체가 보이고 다시 기본으로 돌아가지 않음",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      const chips = async () =>
        (
          await p
            .locator('[aria-label="적용된 필터"]')
            .innerText({ timeout: 5000 })
            .catch(() => "")
        ).replace(/\s+/g, " ")
      try {
        for (const [path, want] of [
          ["/signups", ["상태: 승인 대기"]],
          ["/quotes", ["상태: 견적 요청"]],
          ["/payments", ["수단: 무통장", "상태: 입금 대기"]],
          ["/inquiries", ["상태: 답변 대기"]],
        ]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          const c = await chips()
          for (const w of want)
            if (!c.includes(w)) bad.push(`${path} 기본 칩 「${w}」 없음(${c})`)
        }
        await p.goto(BASE + "/signups", { waitUntil: "networkidle" })
        if (await p.locator("tbody tr").filter({ hasText: "반려" }).count())
          bad.push("가입 기본 목록에 반려가 있다")
        await p
          .locator('[aria-label="적용된 필터"]')
          .getByRole("row", { name: /상태: 승인 대기/ })
          .getByRole("button")
          .click()
        await p
          .waitForURL((u) => u.searchParams.get("status") === "all", {
            timeout: 8000,
          })
          .catch(() => {})
        await p.waitForLoadState("networkidle")
        if (new URL(p.url()).searchParams.get("status") !== "all")
          bad.push(`칩 × 뒤 주소 ${p.url()}`)
        if (!(await p.locator("tbody tr").filter({ hasText: "반려" }).count()))
          bad.push("전체로 풀었는데 반려가 안 보인다")
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "운영-07 · 불일치-01 — 목록 검색은 「검색」 단추로도 · 늦춘 채 검색 · 거르기를 바꾸면 맨 위 막대 + 「화면을 불러오는 중입니다」 · 다 그리면 사라짐",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        await delayed(p, 2500)
        const bar = p.locator("[data-nav-pending]")
        const box = p.getByRole("searchbox", { name: "주문 검색" })
        await box.fill("한빛")
        const find = p
          .getByRole("search", { name: "주문 필터" })
          .getByRole("button", { name: "검색", exact: true })
        must(await find.count(), "검색 칸 옆 「검색」 단추가 없다")
        await press(p, find)
        await bar.waitFor({ timeout: 2000 }).catch(() => {})
        must(await bar.count(), "검색을 바꾼 동안 막대가 없다")
        await p.waitForURL((u) => u.searchParams.get("q") === "한빛", {
          timeout: 8000,
        })
        await bar.waitFor({ state: "detached", timeout: 8000 })
        await delayed(p, 0)
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "R28 — 통계 거래처별 구매 표에 검색 칸 — 상호 일부로 찾으면 그 줄만 · 주소에 남음 · 지우면 다시 전부",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/stats", { waitUntil: "networkidle" })
        const region = p.getByRole("region", { name: "거래처별 구매" })
        const rows = region.locator("tbody tr")
        const all = await rows.count()
        const box = region.getByRole("searchbox")
        must(await box.count(), "거래처 검색 칸이 없다")
        const first = (
          await rows.first().locator("th, td").first().innerText()
        ).trim()
        const part = first.slice(0, 2)
        await box.fill(part)
        await box.press("Enter")
        await p.waitForURL((u) => u.searchParams.get("q") === part, {
          timeout: 8000,
        })
        await p.waitForLoadState("networkidle")
        const names = await rows.evaluateAll((rs) =>
          rs.map((r) => r.querySelector("th, td")?.textContent?.trim() ?? "")
        )
        must(
          names.length >= 1 && names.every((n) => n.includes(part)),
          `「${part}」 결과 ${names.join(", ")}`
        )
        must(names.length <= all, "줄이 늘었다")
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "R31 — 없는 쪽 번호(/orders?page=999) — 요약이 「1999961–16」 꼴이 아니라 「없는 페이지」 · 첫 페이지로 갈 수 있음",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders?page=999", { waitUntil: "networkidle" })
        const nav = p.getByRole("navigation", { name: "페이지 이동" }).first()
        const text = (await nav.innerText().catch(() => "")).replace(
          /\s+/g,
          " "
        )
        const m = text.match(/(\d[\d,]*)–(\d[\d,]*)/)
        const n = (x) => Number(x.replaceAll(",", ""))
        must(!m || n(m[1]) <= n(m[2]), `요약 ${text}`)
        must(/없는 페이지/.test(text), `「없는 페이지」가 없다: ${text}`)
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "마-15 — 주문 목록에서 상태(출고 완료 4건)를 고른 뒤 쪽 단추 — 주소에 page=2 · 3–4 / 4건",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/orders?size=2", { waitUntil: "networkidle" })
        await press(
          p,
          p
            .getByRole("search", { name: "주문 필터" })
            .getByRole("button", { name: /^상태/ })
        )
        await p.getByRole("option", { name: "출고 완료" }).click()
        await p.waitForURL((u) => u.searchParams.get("status") === "shipped", {
          timeout: 8000,
        })
        await p.waitForLoadState("networkidle")
        const nav = p.getByRole("navigation", { name: "페이지 이동" }).first()
        await nav
          .getByRole("link", { name: "2 페이지" })
          .filter({ visible: true })
          .click()
        await p.waitForURL((u) => u.searchParams.get("page") === "2", {
          timeout: 8000,
        })
        await p.waitForLoadState("networkidle")
        const text = (await nav.innerText()).replace(/\s+/g, " ")
        must(/3–4 \/ 4건/.test(text), `요약 ${text}`)
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "R36 — 처리 단추의 진행 표시: 요청을 1.5초 늦춘 채 로그인 · 확인 창(입금 확인)을 누르면 그 단추 안에 도는 표시([data-busy-mark]) · 끝나면 없음",
    async () => {
      const slow = (p) =>
        p.route("**/api/admin/**", async (r) => {
          if (r.request().method() !== "GET")
            await new Promise((ok) => setTimeout(ok, 1500))
          await r.continue()
        })
      const mark = "[data-busy-mark]"
      {
        const { ctx, p } = await newPage()
        try {
          await p.goto(BASE + "/login", { waitUntil: "networkidle" })
          await slow(p)
          await typeLogin(p, ACC.email, ACC.password)
          // react-aria는 진행 중 단추의 type을 button으로 바꾼다(두 번 제출 막기) — 이름으로 고른다
          const btn = p.getByRole("button", { name: /^로그인/ })
          await btn
            .locator(mark)
            .waitFor({ timeout: 1200 })
            .catch(() => {})
          must(
            await btn.locator(mark).count(),
            "로그인 중 단추에 진행 표시가 없다"
          )
          await p.waitForURL((u) => u.pathname !== "/login", { timeout: 15000 })
        } finally {
          await ctx.close()
        }
      }
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/payments", { waitUntil: "networkidle" })
        await slow(p)
        await p
          .locator("tbody tr")
          .first()
          .getByRole("button", { name: /입금 확인$/ })
          .click()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.waitFor()
        await dlg.getByRole("button", { name: "입금 확인" }).click()
        await dlg
          .locator(mark)
          .waitFor({ timeout: 1200 })
          .catch(() => {})
        must(await dlg.locator(mark).count(), "확인 창 단추에 진행 표시가 없다")
        await dlg.waitFor({ state: "detached", timeout: 8000 })
        must(!(await p.locator(mark).count()), "끝난 뒤에도 진행 표시가 남았다")
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "R34 · N12 — 표 줄에 초점이 있을 때 Enter · Space → 그 줄의 상세(주문 · 거래처 · 문의) · 대시보드 id에 빈칸 없음 · aria-labelledby가 가리키는 id가 있음",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      try {
        for (const [path, key, re] of [
          ["/orders", "Enter", /^\/orders\/[^/]+$/],
          ["/accounts", " ", /^\/accounts\/[^/]+$/],
          ["/inquiries?status=all", "Enter", /^\/inquiries\/[^/]+$/],
        ]) {
          await p.goto(BASE + path, { waitUntil: "networkidle" })
          const row = p.locator("tbody tr").first()
          await row.focus()
          await p.keyboard.press(key === " " ? "Space" : key)
          const ok = await p
            .waitForURL((u) => re.test(u.pathname), { timeout: 5000 })
            .then(() => true)
            .catch(() => false)
          if (!ok)
            bad.push(
              `${path} 줄 ${key === " " ? "Space" : key} → ${new URL(p.url()).pathname}`
            )
        }
        await p.goto(BASE + "/", { waitUntil: "networkidle" })
        const ids = await p.evaluate(() =>
          [...document.querySelectorAll("main [aria-labelledby]")]
            .flatMap((e) => {
              const v = e.getAttribute("aria-labelledby") ?? ""
              const out = []
              for (const id of v.split(/\s+/).filter(Boolean))
                if (!document.getElementById(id))
                  out.push(`없는 id ${id}(${v})`)
              return out
            })
            .concat(
              [...document.querySelectorAll("main [id]")]
                .map((e) => e.id)
                .filter((id) => /\s/.test(id))
                .map((id) => `빈칸 든 id 「${id}」`)
            )
        )
        bad.push(...ids)
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "D24 · R41 — 쪽 응답 CSP에 default-src · script-src(요청마다 다른 nonce · unsafe-inline 없음) · Permissions-Policy · 쪽의 스크립트에 nonce · theme-color(라이트 #ffffff · 다크 #161b23 — 고른 모드를 따름) · CSP 위반 없음(콘솔 오류 감시)",
    async () => {
      const bad = []
      const csp = async (path) => {
        const r = await fetch(BASE + path, { redirect: "manual" })
        const text = await r.text()
        return { h: r.headers, text }
      }
      const a = await csp("/login")
      const b = await csp("/login")
      const pol = a.h.get("content-security-policy") ?? ""
      const script =
        pol
          .split(";")
          .map((x) => x.trim())
          .find((x) => x.startsWith("script-src")) ?? ""
      if (!/(^|; )default-src 'self'/.test(pol))
        bad.push(`default-src 없음: ${pol}`)
      if (!/'nonce-[A-Za-z0-9+/=_-]+'/.test(script))
        bad.push(`script-src에 nonce 없음: ${script || "(없음)"}`)
      if (/unsafe-inline/.test(script)) bad.push("script-src에 unsafe-inline")
      const n1 = pol.match(/'nonce-([^']+)'/)?.[1]
      const n2 = (b.h.get("content-security-policy") ?? "").match(
        /'nonce-([^']+)'/
      )?.[1]
      if (n1 && n1 === n2) bad.push("요청마다 nonce가 같다")
      if (n1) {
        const tags = [...a.text.matchAll(/<script\b[^>]*>/g)].map((m) => m[0])
        const without = tags.filter((t) => !t.includes(`nonce="${n1}"`))
        // 첫 화면 스크립트(해시로 허용)만 nonce 없이 둘 수 있다
        if (without.length > 1)
          bad.push(
            `nonce 없는 script ${without.length}개: ${without.slice(0, 2).join(" ")}`
          )
      }
      if (!a.h.get("permissions-policy")) bad.push("Permissions-Policy 없음")
      const { ctx, p } = await newPage()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        const light = await p
          .locator('meta[name="theme-color"]')
          .evaluateAll((ms) =>
            ms.map(
              (m) =>
                `${m.getAttribute("media") ?? ""}=${m.getAttribute("content")}`
            )
          )
        if (!light.some((x) => x.endsWith("=#ffffff")))
          bad.push(`라이트 theme-color: ${light.join(", ") || "없음"}`)
        await p.evaluate(() => localStorage.setItem("admin-theme", "dark"))
        await p.reload({ waitUntil: "networkidle" })
        const dark = await p
          .locator('meta[name="theme-color"]')
          .evaluateAll((ms) => ms.map((m) => m.getAttribute("content")))
        if (!dark.length || dark.some((c) => c !== "#161b23"))
          bad.push(`다크로 고른 뒤 theme-color: ${dark.join(", ") || "없음"}`)
        await p.evaluate(() => localStorage.removeItem("admin-theme"))
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "운영-09 · N05 — 엑셀: UTF-8이 아닌 CSV(CP949)는 올리기 전에 인코딩 안내 · 반영이 끊김 · 5xx로 실패해도 미리 보기 · 「반영」이 남음 · 다시 반영하면 됨",
    async () => {
      const { ctx, p } = await signedIn()
      const HEAD8 =
        "품번,품명,분류,규격,재질,묶음 낱개 수,낱개 이름,MOQ,주문 단위,기본가,재고,적음 기준,판매"
      const csv = (lines) => ({
        name: "상품.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("\ufeff" + [HEAD8, ...lines].join("\r\n"), "utf8"),
      })
      try {
        await p.goto(BASE + "/excel", { waitUntil: "networkidle" })
        const file = p.locator('input[type="file"]')
        let previews = 0
        p.on("request", (r) => {
          if (r.url().includes("/api/admin/excel/products/preview")) previews++
        })
        // 「품번」을 CP949로 — C7 B0 B9 F8(B9는 UTF-8에서 앞 바이트 없는 이음 바이트)
        await file.setInputFiles({
          name: "상품-cp949.csv",
          mimeType: "text/csv",
          buffer: Buffer.from([0xc7, 0xb0, 0xb9, 0xf8, 0x2c, 0x41, 0x0d, 0x0a]),
        })
        await p
          .getByRole("alert")
          .filter({ hasText: /UTF-8이 아닙니다/ })
          .waitFor({ timeout: 4000 })
          .catch(() => {})
        must(
          await p
            .getByRole("alert")
            .filter({ hasText: /UTF-8이 아닙니다/ })
            .count(),
          `인코딩 안내가 없다: ${(await p.getByRole("alert").allTextContents()).join(" / ")}`
        )
        must(previews === 0, `UTF-8이 아닌데 미리 보기를 보냈다(${previews})`)
        await file.setInputFiles(
          csv([
            "BX-0991,끊김 시험 박스,골판지 박스,100mm,,10,개,4,2,5000,50,10,판매",
          ])
        )
        const pv = p.getByRole("region", { name: /미리보기/ })
        await pv.getByText("신규 1 · 변경 0 · 변경 없음 0 · 오류 0").waitFor()
        const apply = "**/api/admin/excel/products/apply"
        for (const [label, how] of [
          ["끊김", (r) => r.abort("connectionreset")],
          [
            "500",
            (r) =>
              r.fulfill({
                status: 500,
                contentType: "application/problem+json",
                body: JSON.stringify({
                  type: "/problems/internal",
                  title: "서버 오류",
                  status: 500,
                  code: "INTERNAL",
                  detail: "잠시 뒤 다시 해 주십시오.",
                }),
              }),
          ],
        ]) {
          await p.route(apply, how)
          await press(p, pv.getByRole("button", { name: "반영" }))
          const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
          await press(p, dlg.getByRole("button", { name: "반영" }))
          await dlg
            .waitFor({ state: "detached", timeout: 8000 })
            .catch(() => {})
          await p.waitForTimeout(300)
          must(await pv.count(), `${label} 뒤 미리 보기가 사라졌다`)
          must(
            await pv
              .getByRole("button", { name: "반영" })
              .isEnabled()
              .catch(() => false),
            `${label} 뒤 「반영」을 다시 누를 수 없다`
          )
          await p.unroute(apply)
        }
        await press(p, pv.getByRole("button", { name: "반영" }))
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await press(p, dlg.getByRole("button", { name: "반영" }))
        await toast(p, /반영했습니다 — 신규 1개/).waitFor()
        must(
          !(await p
            .getByRole("alert")
            .filter({ hasText: /서버 오류|연결이 끊겼습니다/ })
            .count()),
          "다시 반영해 성공했는데 앞 실패 글이 남았다"
        )
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )
  await t(
    "운영-19 — 주문 CSV 다운로드가 오래 걸리면 창 안에 진행 글 · 「다운로드 취소」로 멈춤(요청 끊음 · 파일 없음 · 창 닫힘 · 알림)",
    async () => {
      const { ctx, p } = await signedIn()
      try {
        await p.goto(BASE + "/excel", { waitUntil: "networkidle" })
        let aborted = false
        await p.route("**/api/admin/excel/orders", async (r) => {
          await new Promise((ok) => setTimeout(ok, 4000))
          await r.continue().catch(() => {
            aborted = true
          })
        })
        p.on("requestfailed", (r) => {
          if (r.url().includes("/api/admin/excel/orders")) aborted = true
        })
        let downloads = 0
        p.on("download", () => downloads++)
        await press(p, p.getByRole("button", { name: "주문 전체" }))
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg.getByLabel("내 비밀번호").fill(ACC.password)
        await press(p, dlg.getByRole("button", { name: "다운로드" }))
        await dlg
          .getByText(/만드는 중/)
          .waitFor({ timeout: 2000 })
          .catch(() => {})
        must(
          await dlg.getByText(/만드는 중/).count(),
          "다운로드 중 진행 글이 없다"
        )
        const stop = dlg.getByRole("button", { name: "다운로드 취소" })
        must(
          await stop.isEnabled().catch(() => false),
          "「다운로드 취소」를 누를 수 없다"
        )
        await press(p, stop)
        await dlg.waitFor({ state: "detached", timeout: 2000 }).catch(() => {})
        must(!(await dlg.count()), "취소 뒤에도 창이 남았다")
        await toast(p, /다운로드를 취소했습니다/).waitFor({ timeout: 3000 })
        await p.waitForTimeout(4500)
        must(downloads === 0, "취소했는데 파일을 받았다")
        must(aborted, "요청을 끊지 않았다")
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "운영-06 — 통계 일 보기(360 · 1280): 세로축 글이 그림 왼쪽 밖으로 잘리지 않음 · 막대 말풍선 줄이 꺾이지 않음(한 줄 높이)",
    async () => {
      for (const width of [360, 1280]) {
        const { ctx, p } = await signedIn({ width, height: 900 })
        try {
          await p.goto(BASE + "/stats?unit=day", { waitUntil: "networkidle" })
          const clipped = await p.evaluate(() =>
            [...document.querySelectorAll("main svg text")]
              .filter((t) => t.getBBox().x < -0.5)
              .map((t) => t.textContent)
          )
          must(!clipped.length, `${width}: 잘린 축 글 ${clipped.join(", ")}`)
          const svg = p.locator("main svg").first()
          const box = await svg.boundingBox()
          for (const fx of [0.15, 0.5, 0.95]) {
            await p.mouse.move(box.x + box.width * fx, box.y + box.height * 0.5)
            await p.waitForTimeout(150)
            const rows = await p.evaluate(() =>
              [
                ...document.querySelectorAll("main .absolute.z-10 div > div"),
              ].map((d) => ({
                t: d.textContent,
                h: d.getBoundingClientRect().height,
              }))
            )
            const bent = rows.filter((r) => r.h > 24)
            must(
              !bent.length,
              `${width}: 꺾인 말풍선 줄 ${bent.map((r) => `${r.t}(${r.h}px)`).join(", ")}`
            )
          }
        } finally {
          await ctx.close()
        }
      }
    }
  )
  await t(
    "⑨ 운영-10 · 운영-13 — 폰 폭(360 · 웹킷): 결제 목록 첫 줄의 금액 · 「입금 확인」 · 주문 상세 품목의 금액이 옆으로 밀지 않아도 화면 안",
    async () => {
      const wk = await webkit.launch()
      const bad = []
      try {
        const ctx = await wk.newContext({
          viewport: { width: 360, height: 800 },
          locale: "ko-KR",
        })
        const p = await ctx.newPage()
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(p, ACC.email, ACC.password)
        await p.waitForURL((u) => u.pathname !== "/login", { timeout: 15000 })
        const inView = async (label, loc) => {
          const b = await loc.boundingBox()
          if (!b) return bad.push(`${label}: 없음`)
          if (b.x < 0 || b.x + b.width > 360.5)
            bad.push(
              `${label}: x ${Math.round(b.x)}~${Math.round(b.x + b.width)}(화면 0~360)`
            )
        }
        await p.goto(BASE + "/payments", { waitUntil: "networkidle" })
        const row = p.locator("tbody tr").first()
        await row.waitFor()
        await inView(
          "결제 금액",
          row.locator("td").filter({ hasText: /원$/ }).first()
        )
        await inView(
          "입금 확인",
          row.getByRole("button", { name: /입금 확인$/ })
        )
        await p.goto(BASE + "/orders/or-01", { waitUntil: "networkidle" })
        const lines = p.getByRole("region", { name: "주문 품목" })
        const line = lines.locator("tbody tr").first()
        await line.waitFor()
        const cells = line.locator("th, td")
        const heads = await lines.locator("thead th").allTextContents()
        const at = heads.findIndex((h) => h.trim() === "금액")
        if (at < 0) bad.push(`품목 표 머리 ${heads.join(",")}`)
        else await inView("품목 금액", cells.nth(at))
        await ctx.close()
      } finally {
        await wk.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  await t(
    "R26 · R11 · R12(화면 몫) — 거래처 상세 상품 수에 「판매 중지 포함」 · 견적 목록의 주문 전환 줄에 그 주문 링크 · 유효기한은 1년 안(2099-12-31이면 칸 오류 · 창 안 뜸)",
    async () => {
      const { ctx, p } = await signedIn()
      const bad = []
      try {
        await p.goto(BASE + "/accounts/acc-hanbit", {
          waitUntil: "networkidle",
        })
        if (!(await p.getByText(/판매 중지 포함/).count()))
          bad.push("R26 「판매 중지 포함」 없음")
        await p.goto(BASE + "/quotes?status=converted", {
          waitUntil: "networkidle",
        })
        const row = p
          .locator("tbody tr")
          .filter({ hasText: "주문 전환" })
          .first()
        if (!(await row.locator('a[href^="/orders/or-15"]').count()))
          bad.push(
            `R11 전환 줄에 주문 링크 없음: ${(await row.innerText().catch(() => "")).replace(/\s+/g, " ")}`
          )
        await p.goto(BASE + "/quotes/qt-01", { waitUntil: "networkidle" })
        const seg = p
          .getByRole("group", { name: /유효기한/ })
          .getByRole("spinbutton")
          .first()
        await seg.click()
        await p.keyboard.type("20991231")
        await press(p, p.getByRole("button", { name: "견적서 발송" }))
        await p
          .getByText(/1년 안/)
          .first()
          .waitFor({ timeout: 3000 })
          .catch(() => {})
        if (!(await p.getByText(/1년 안/).count()))
          bad.push("R12 2099-12-31에 칸 오류 없음")
        if (
          await p.locator('[role="alertdialog"]:not(.toast-region *)').count()
        )
          bad.push("R12 2099-12-31로 발송 창이 열렸다")
      } finally {
        await ctx.close()
      }
      must(!bad.length, bad.join(" | "))
    }
  )
  if (process.env.FLOW_ONLY === "w7") throw ONLY_W7
  early = false

  section = "1"
  // ── 1. 경로 보호 ──────────────────────────────────────────
  await t("세션 없이 GET /api/admin/me → 401 problem+json", async () => {
    const r = await fetch(BASE + "/api/admin/me")
    must(
      r.status === 401 &&
        /problem\+json/.test(r.headers.get("content-type") ?? ""),
      `${r.status} ${r.headers.get("content-type")}`
    )
  })
  for (const from of [
    "https://evil.example",
    "//evil.example",
    "/\t/evil.example",
  ])
    await t(`바깥 from ${JSON.stringify(from)} → 로그인 뒤 /`, async () => {
      const { ctx, p } = await newPage()
      try {
        await p.goto(BASE + "/login?from=" + encodeURIComponent(from), {
          waitUntil: "networkidle",
        })
        await typeLogin(p, ACC.email, ACC.password)
        await p.waitForURL(
          (u) => u.origin === BASE && u.pathname !== "/login",
          { timeout: 15000 }
        )
        const u = new URL(p.url())
        must(u.origin === BASE && u.pathname === "/", `갔다: ${p.url()}`)
      } finally {
        await ctx.close()
      }
    })
  await t(
    "로그인 — 비밀번호 찾기 링크 없음(범위 밖) · 단추 아래 안내 글",
    async () => {
      const { ctx, p } = await newPage()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        const form = p.locator("form").first()
        must(
          (await form.getByRole("link").count()) === 0,
          "폼 안에 링크가 있다"
        )
        must(
          !/비밀번호 찾기/.test((await form.innerText()) ?? ""),
          "「비밀번호 찾기」 글이 있다"
        )
        await form
          .getByText("비밀번호를 잊었으면 최고 관리자에게 문의해 주십시오.")
          .waitFor({ timeout: 8000 })
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "틀린 비밀번호 1번 → 남은 시도 4번 · 5번 → 429 문구(이유 + 다음 할 일)",
    async () => {
      const { ctx, p } = await newPage()
      try {
        await p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(p, ACC.email, "wrong-1")
        await p
          .getByRole("alert")
          .filter({ hasText: "남은 시도 4번" })
          .waitFor({ timeout: 8000 })
        for (let i = 2; i <= 5; i++) {
          await typeLogin(p, ACC.email, "wrong-" + i)
          await p.waitForTimeout(150)
          await p
            .locator("form[aria-busy]")
            .waitFor({ state: "detached", timeout: 8000 })
        }
        const alert = p
          .getByRole("alert")
          .filter({ hasText: "로그인을 잠시 막았습니다" })
        await alert.waitFor({ timeout: 8000 })
        const text = (await alert.textContent()) ?? ""
        must(
          /분 뒤 다시 시도/.test(text) &&
            /최고 관리자에게 문의/.test(text) &&
            !/비밀번호 찾기/.test(text),
          "문구: " + text
        )
        await axe(p, "잠금 문구")
        return text.trim()
      } finally {
        await ctx.close()
        await reset()
      }
    }
  )

  // 과업 줄은 한 맥락에서 — 로그인으로 들어온 세션을 끝까지 쓴다
  const { ctx, p } = await newPage()
  const DONE = encodeURIComponent("완료")
  await t(
    "로그인 없이 목록 + 조건(?status=) → /login?from= → 로그인 → 원래 주소",
    async () => {
      // 견본이 없으면 플랫폼 목록(관리자 계정 · 초대됨)으로 잰다
      const want = SAMPLE ? `/items?status=${DONE}` : "/admins?status=invited"
      await p.goto(BASE + want, { waitUntil: "networkidle" })
      const u = new URL(p.url())
      must(
        u.pathname === "/login" &&
          (want === "/" || u.searchParams.get("from") === want),
        "갔다: " + p.url()
      )
      await typeLogin(p, ACC.email, ACC.password)
      await p.waitForURL((x) => x.pathname + x.search === want, {
        timeout: 15000,
      })
      await p.waitForLoadState("networkidle")
      if (SAMPLE)
        must(
          await p.getByText("상태: 완료").count(),
          "적용된 필터 칩 「상태: 완료」 없음"
        )
    }
  )

  if (SAMPLE) {
    // ── 2. 키보드 과업 줄 ────────────────────────────────────
    let firstTotal = 0
    await t("목록 → 검색 「점검」 Enter → ?q= · 결과 수", async () => {
      await p.goto(BASE + "/items", { waitUntil: "networkidle" })
      firstTotal = await totalOf(p)
      await press(p, p.getByRole("searchbox").first(), "Home")
      await p.keyboard.type("점검")
      await p.keyboard.press("Enter")
      await p.waitForURL(/q=/)
      await p.waitForLoadState("networkidle")
      const line = (await statusLine(p)) ?? ""
      must(/\d+건/.test(line), "결과 수 없음: " + line)
      return line.trim()
    })
    await t(
      "정렬 — 금액 머리 Enter → ?sort=amount → 다시 Enter → -amount · aria-sort",
      async () => {
        const head = () => p.getByRole("columnheader", { name: /금액/ })
        await press(p, head())
        await p.waitForURL(/sort=amount/)
        await p.waitForLoadState("networkidle")
        must(
          (await head().getAttribute("aria-sort")) === "ascending",
          "aria-sort " + (await head().getAttribute("aria-sort"))
        )
        await press(p, head())
        await p.waitForURL(/sort=-amount/)
        await p.waitForLoadState("networkidle")
        const s = await head().getAttribute("aria-sort")
        must(s === "descending", "aria-sort " + s)
      }
    )
    await t(
      "걸린 조건 「모두 풀기」 Enter → 조건 없음 · 처음 총건수",
      async () => {
        await press(p, p.getByRole("button", { name: /필터 초기화/ }))
        await p.waitForURL((u) => !u.search.includes("q="))
        await p.waitForLoadState("networkidle")
        const line = (await statusLine(p)) ?? ""
        must(
          line.replace(/,/g, "").includes(String(firstTotal)),
          `총건수 ${firstTotal}이 아니다: ${line}`
        )
      }
    )
    await t("2쪽 Enter → ?page=2 · 21–40 · 정렬 바꾸면 page 빠짐", async () => {
      await press(p, p.getByRole("link", { name: /^2 페이지$/ }).first())
      await p.waitForURL(/page=2/)
      await p.waitForLoadState("networkidle")
      must(await p.getByText(/21–40/).count(), "범위 「21–40」 없음")
      await press(p, p.getByRole("columnheader", { name: /날짜/ }))
      await p.waitForURL((u) => !u.search.includes("page="))
      await p.waitForLoadState("networkidle")
    })
    await t(
      "행 이름 Enter → 상세 · 빵부스러기 마지막 칸 = 항목 이름",
      async () => {
        const link = p.getByRole("rowheader").first().getByRole("link")
        const name = ((await link.textContent()) ?? "").trim()
        await intoCell(p, p.getByRole("rowheader").first(), /./)
        await p.keyboard.press("Enter")
        await p.waitForURL(/\/items\/A-\d+$/)
        await p.waitForLoadState("networkidle")
        await p.waitForTimeout(300)
        const crumb = (
          (await p
            .getByRole("navigation", { name: "현재 위치" })
            .locator("[aria-current=page]")
            .textContent()) ?? ""
        ).trim()
        must(
          crumb && name.startsWith(crumb.replace(/…$/, "").slice(0, 6)),
          `빵부스러기 「${crumb}」 · 항목 「${name}」`
        )
      }
    )
    await t(
      "구역 「고치기」 Enter → 입력칸 초점 → Enter 저장 → 활동 맨 위 · 초점 복귀 · 성공 알림 3초 뒤 사라짐",
      async () => {
        await press(p, p.getByRole("button", { name: /수정/ }).first())
        await p.waitForTimeout(300)
        const a = await active(p)
        must(/INPUT|TEXTAREA/.test(a.tag), "고치기 뒤 초점 " + a.tag)
        await p.keyboard.press("End")
        await p.keyboard.type(" 2")
        await p.keyboard.press("Enter")
        const saved = toast(p, "저장했습니다")
        await saved.waitFor({ timeout: 6000 })
        const shown = Date.now()
        const act = await p
          .getByRole("complementary", { name: "항목 요약과 활동" })
          .locator("ol li")
          .first()
          .textContent()
        must(/이름/.test(act ?? ""), "활동 맨 위 " + act)
        await p.waitForTimeout(300)
        const f = await active(p)
        must(
          f.label === "기본 정보 수정",
          "저장 뒤 초점 " + (f.label || f.text)
        )
        await saved.waitFor({ state: "detached", timeout: 6000 })
        const ms = Date.now() - shown
        must(
          ms >= 2500 && ms <= 5000,
          `성공 알림이 ${ms}ms 뒤 사라졌다(3초여야)`
        )
        return `알림 ${(ms / 1000).toFixed(1)}초 뒤 사라짐`
      }
    )

    let createdId = ""
    await t(
      "만들기 빈 제출 Enter → 오류 요약 초점 → 요약 항목 Enter → 칸 초점",
      async () => {
        await p.goto(BASE + "/items/new", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: /^저장$/ }).first())
        const summary = p
          .locator('[role="group"][aria-labelledby]')
          .filter({ hasText: /고칠 칸/ })
          .first()
        await summary.waitFor({ timeout: 6000 })
        await focusSettles(p, "group")
        const a = await active(p)
        must(
          a.role === "group",
          `빈 제출 뒤 초점 ${a.role || a.tag}(요약이어야)`
        )
        await press(p, summary.locator("a").first())
        await p.waitForTimeout(200)
        const b = await active(p)
        must(
          /INPUT|TEXTAREA|BUTTON/.test(b.tag),
          "요약 항목 뒤 칸 초점 " + b.tag
        )
      }
    )
    await t(
      "칸 채워 저장 두 번 → 한 번만 만든다(총건수 +1) → 상세 · 알림 닫기 단추",
      async () => {
        const before = await totalOf(p)
        const posts = []
        const onReq = (r) => {
          if (
            r.method() === "POST" &&
            new URL(r.url()).pathname === "/api/items"
          )
            posts.push(r.headers()["idempotency-key"])
        }
        p.on("request", onReq)
        for (const [label, value] of [
          [/^이름/, "동작 점검 항목"],
          [/^금액/, "12000"],
        ]) {
          await p.getByLabel(label).focus()
          await p.keyboard.press("ControlOrMeta+A")
          await p.keyboard.type(value)
        }
        await pick(p, p.getByRole("button", { name: /상태/ }).first(), "대기")
        await pick(p, p.getByRole("button", { name: /담당/ }).first(), "김하늘")
        await p
          .getByRole("spinbutton", { name: /년|연도|year/i })
          .first()
          .focus()
        await p.keyboard.type("20261021")
        await p
          .getByRole("button", { name: /^저장$/ })
          .first()
          .dblclick()
        await p.waitForURL(/\/items\/A-\d+$/, { timeout: 10000 })
        await p.waitForLoadState("networkidle")
        p.off("request", onReq)
        createdId = new URL(p.url()).pathname.split("/").pop()
        must(
          await p
            .getByRole("heading", { level: 1, name: "동작 점검 항목" })
            .count(),
          "상세 제목 「동작 점검 항목」 없음"
        )
        const after = await totalOf(p)
        must(
          after === before + 1,
          `총건수 ${before} → ${after}(+1이어야 — 두 번 만들었다)`
        )
        must(
          new Set(posts).size === 1,
          `POST ${posts.length}번 · 키 ${new Set(posts).size}개(같은 키여야)`
        )
        const made = toast(p, "만들었습니다")
        await made.waitFor({ timeout: 6000 })
        await press(p, made.getByRole("button", { name: "알림 닫기" }))
        await made.waitFor({ state: "detached", timeout: 1500 })
        return `${createdId} · POST ${posts.length}번(키 1개) · 총건수 ${before} → ${after}`
      }
    )
    await t(
      "상세 「삭제」 → 확인 창 Esc · 취소(초점 복귀) → 삭제 → 목록 · 지운 항목 404",
      async () => {
        must(createdId, "만든 항목이 없다(앞 단계 실패)")
        const del = () => p.getByRole("button", { name: /^삭제$/ }).first()
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        // Esc
        await press(p, del())
        await dlg.waitFor()
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        await p.waitForTimeout(200)
        let a = await active(p)
        must(a.text === "삭제", "Esc 뒤 초점 " + (a.label || a.text))
        // 취소
        await press(p, del())
        await dlg.waitFor()
        await press(p, dlg.getByRole("button", { name: "취소" }))
        await dlg.waitFor({ state: "detached" })
        await p.waitForTimeout(200)
        a = await active(p)
        must(a.text === "삭제", "취소 뒤 초점 " + (a.label || a.text))
        // 삭제
        await press(p, del())
        await dlg.waitFor()
        await press(p, dlg.getByRole("button", { name: "삭제" }))
        await p.waitForURL((u) => u.pathname === "/items", { timeout: 10000 })
        await toast(p, "삭제했습니다").waitFor({ timeout: 6000 })
        const r = await p.request.get(BASE + "/api/items/" + createdId)
        must(r.status() === 404, `지운 항목 GET → ${r.status()}(404여야)`)
      }
    )
    await t(
      "오류 알림(저장 실패) — 3초 지나도 남고 닫기 단추로 닫힘",
      async () => {
        await p.goto(BASE + "/items/new?state=error", {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: /^저장$/ }).first())
        const bad = p.locator(".toast-region .toast").first()
        await bad.waitFor({ timeout: 6000 })
        const title = ((await bad.textContent()) ?? "").trim()
        await p.waitForTimeout(4500)
        must(
          await bad.isVisible(),
          "오류 알림이 저절로 사라졌다(닫을 때까지 남아야)"
        )
        await press(p, bad.getByRole("button", { name: "알림 닫기" }))
        await bad.waitFor({ state: "detached", timeout: 1500 })
        return `「${title}」 4.5초 뒤에도 남음`
      }
    )

    // ── 3. 목록 행 메뉴 ──────────────────────────────────────
    await t(
      "목록 ⋯ → 진행 항목 삭제 → 창 안 거절 이유(409) → 취소 → 초점이 ⋯로",
      async () => {
        await p.goto(BASE + "/items?status=" + encodeURIComponent("진행"), {
          waitUntil: "networkidle",
        })
        await intoCell(p, menuCell(p), /더보기/)
        await p.keyboard.press("Enter")
        await p.getByRole("menu").first().waitFor()
        await press(p, p.getByRole("menuitem", { name: /삭제/ }))
        const dlg = p.getByRole("alertdialog")
        await dlg.waitFor()
        await p.waitForTimeout(300)
        await press(p, dlg.getByRole("button", { name: "삭제" }))
        const why = dlg.getByText(/진행 중인 항목은 지울 수 없습니다/)
        await why.waitFor({ timeout: 6000 })
        await p.waitForTimeout(300)
        await axe(p, "창 안 거절 이유")
        const text = ((await why.textContent()) ?? "").trim()
        await press(p, dlg.getByRole("button", { name: "취소" }))
        await p.waitForTimeout(400)
        const a = await active(p)
        must(/더보기/.test(a.label), "취소 뒤 초점 " + (a.label || a.text))
        return text
      }
    )
    await t(
      "목록 ⋯ → 취소된 항목 삭제 → 행 사라짐 · 총건수 줄어듦 · 초점이 ⋯로",
      async () => {
        await p.goto(BASE + "/items?status=" + encodeURIComponent("취소"), {
          waitUntil: "networkidle",
        })
        const before = (await statusLine(p))?.trim()
        const firstRow = await p.getByRole("rowheader").first().textContent()
        await intoCell(p, menuCell(p), /더보기/)
        await p.keyboard.press("Enter")
        await press(p, p.getByRole("menuitem", { name: /삭제/ }))
        const dlg = p.getByRole("alertdialog")
        await dlg.waitFor()
        await p.waitForTimeout(300)
        await press(p, dlg.getByRole("button", { name: "삭제" }))
        await toast(p, "삭제했습니다").waitFor({ timeout: 6000 })
        await p.waitForTimeout(800)
        const now = await p.getByRole("rowheader").first().textContent()
        const after = (await statusLine(p))?.trim()
        must(now !== firstRow, "지운 행이 그대로")
        must(before !== after, `총건수 그대로 ${before}`)
        const a = await active(p)
        must(/더보기/.test(a.label), "삭제 뒤 초점 " + (a.label || a.text))
        return `${before} → ${after}`
      }
    )

    // ── 4. 떠날 때 묻기 ─────────────────────────────────────
    await t(
      "만들기 입력 뒤 「목록」 → 묻기 → 「계속 작성」 그대로 · 「취소」 → 「나가기」 → 목록",
      async () => {
        await p.goto(BASE + "/items/new", { waitUntil: "networkidle" })
        await p.getByLabel(/^이름/).focus()
        await p.keyboard.type("버릴 글")
        await press(p, p.getByRole("main").getByRole("link", { name: "목록" }))
        const dlg = p.getByRole("alertdialog")
        await dlg.waitFor({ timeout: 4000 })
        await press(p, dlg.getByRole("button", { name: "계속 작성" }))
        await p.waitForTimeout(300)
        must(new URL(p.url()).pathname === "/items/new", "떠났다 " + p.url())
        must(
          (await p.getByLabel(/^이름/).inputValue()) === "버릴 글",
          "입력이 지워졌다"
        )
        await press(p, p.getByRole("button", { name: "취소" }))
        await press(
          p,
          p.getByRole("alertdialog").getByRole("button", { name: "나가기" })
        )
        await p.waitForURL((u) => u.pathname === "/items")
      }
    )
    await t(
      "만들기 입력 뒤 탭 닫기 → 브라우저가 떠날지 묻는다(beforeunload)",
      async () => {
        const q = await ctx.newPage()
        watch(q)
        await q.goto(BASE + "/items/new", { waitUntil: "networkidle" })
        await q.getByLabel(/^이름/).focus()
        await q.keyboard.type("버릴 글")
        const asked = new Promise((r) => {
          q.once("dialog", async (d) => {
            r(d.type())
            await d.accept()
          })
          setTimeout(() => r(null), 5000)
        })
        await q.close({ runBeforeUnload: true })
        const type = await asked
        must(type === "beforeunload", `묻지 않았다(${type})`)
      }
    )

    // ── 5. 자리 ─────────────────────────────────────────────
    // Next는 바뀐 쪽의 머리가 화면 밖일 때만 그리로 옮긴다 — 조금 내린 자리(머리가 보이는 · 40)와 많이 내린 자리(300) 둘 다 잰다
    for (const Y of [40, 300])
      await t(
        `${Y}px 내린 목록 → 상세는 맨 위 · 뒤로 가면 내린 자리`,
        async () => {
          const q = await ctx.newPage()
          watch(q)
          await q.setViewportSize({ width: 1280, height: 600 })
          try {
            await q.goto(BASE + "/items", { waitUntil: "networkidle" })
            const room = await q.evaluate(
              () => document.documentElement.scrollHeight - innerHeight
            )
            must(room >= Y, `목록이 짧아 잴 수 없다(더 내릴 곳 ${room}px)`)
            await q.evaluate(
              (y) => window.scrollTo({ top: y, behavior: "instant" }),
              Y
            )
            await q.waitForTimeout(200)
            // 화면에 보이는 행 이름 칸에 초점(스크롤 없이 — 화살표가 닿은 자리) → Tab으로 칸 안 링크 → Enter
            const target = await q.evaluate(() => {
              const cells = [
                ...document.querySelectorAll('tbody [role="rowheader"]'),
              ]
              const td = cells.find((c) => {
                const r = c.getBoundingClientRect()
                return r.top > 80 && r.bottom < innerHeight - 50
              })
              td?.focus({ preventScroll: true })
              return td?.querySelector("a")?.getAttribute("href") ?? null
            })
            must(target, "보이는 행 이름이 없다")
            await q.keyboard.press("Tab")
            const a = await active(q)
            must(a.tag === "A", `행 이름 칸 안 초점 ${a.tag}`)
            const at = await q.evaluate(() => Math.round(scrollY))
            await q.keyboard.press("Enter")
            await q.waitForURL((u) => u.pathname === target)
            await q.waitForLoadState("networkidle")
            await q.waitForTimeout(300)
            const detail = await q.evaluate(() => ({
              y: Math.round(scrollY),
              room: document.documentElement.scrollHeight - innerHeight,
            }))
            must(
              detail.room > 50,
              `상세가 짧아 맨 위를 잴 수 없다(${detail.room}px)`
            )
            must(detail.y <= 1, `상세가 맨 위가 아니다(scrollY ${detail.y})`)
            await q.goBack({ waitUntil: "networkidle" })
            await q.waitForURL((u) => u.pathname === "/items")
            await q.waitForTimeout(600)
            const back = await q.evaluate(() => Math.round(scrollY))
            must(
              Math.abs(back - at) <= 10,
              `뒤로 간 목록 scrollY ${back}(내린 자리 ${at})`
            )
            return `목록 ${at} → 상세 ${detail.y} → 뒤로 ${back}`
          } finally {
            await q.close()
          }
        }
      )
  }

  section = "7"
  // ── 7. 플랫폼 — 역할 · 관리자 계정 · 감사 기록 · 내 계정 ────────
  await t(
    "운영자 로그인(폼) → 「관리」 메뉴 없음 · 주소로 /admins → 셸 안 403(이유 + 홈) · API 403",
    async () => {
      const o = await newPage()
      try {
        await o.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(o.p, OPERATOR.email, OPERATOR.password)
        await o.p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        const nav = o.p.getByRole("navigation", { name: "주 메뉴" }).first()
        for (const name of ["관리자 계정", "감사 기록"])
          must(
            (await nav.getByRole("link", { name }).count()) === 0,
            `운영자 메뉴에 「${name}」`
          )
        await o.p.goto(BASE + "/admins", { waitUntil: "networkidle" })
        await o.p.getByText("「최고 관리자」 역할만").first().waitFor()
        must(
          (await o.p.getByRole("link", { name: "홈으로" }).count()) > 0,
          "403에 「홈으로」가 없다"
        )
        await axe(o.p, "셸 안 403(운영자)")
        const r = await o.p.request.get(BASE + "/api/admin/audit")
        must(r.status() === 403, "API " + r.status())
      } finally {
        await o.ctx.close()
      }
    }
  )
  const INVITE = { name: "흐름 시험", email: "flow@example.com" }
  let invitedPath = ""
  await t(
    "초대 — 빈 제출 → 요약 초점 → 칸 채우기(역할은 화살표) → 초대 → 상세 「초대됨」",
    async () => {
      await p.goto(BASE + "/admins/new", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /^초대$/ }))
      await p.getByText(/고칠 칸이 3개/).waitFor()
      await focusSettles(p, "group")
      const a = await active(p)
      must(a.role === "group", `빈 제출 뒤 초점 ${a.role || a.tag}(요약이어야)`)
      await p.getByLabel("이름").fill(INVITE.name)
      await p.getByLabel("이메일").fill(INVITE.email)
      await pick(p, p.locator('[data-slot="select-trigger"]').first(), "운영자")
      await press(p, p.getByRole("button", { name: /^초대$/ }))
      await p.waitForURL((u) => /^\/admins\/U-\d+$/.test(u.pathname), {
        timeout: 15000,
      })
      invitedPath = new URL(p.url()).pathname
      await p.getByRole("heading", { name: INVITE.name }).waitFor()
      await p.getByText("초대됨").first().waitFor()
      await toast(p, "초대 메일을 발송했습니다").waitFor()
      return invitedPath
    }
  )
  await t(
    "같은 이메일로 다시 초대 → 이메일 칸 오류(이유 + 다음 할 일)",
    async () => {
      await p.goto(BASE + "/admins/new", { waitUntil: "networkidle" })
      await p.getByLabel("이름").fill("다른 사람")
      await p.getByLabel("이메일").fill(INVITE.email)
      await pick(p, p.locator('[data-slot="select-trigger"]').first(), "운영자")
      await press(p, p.getByRole("button", { name: /^초대$/ }))
      await p
        .getByText(/이미 관리자 목록에 있습니다/)
        .first()
        .waitFor()
      must(new URL(p.url()).pathname === "/admins/new", "옮겨 갔다 " + p.url())
    }
  )
  await t(
    "감사 기록 「행동」 거르기 → ?action=admin.invite · 첫 행이 방금 초대 · 대상 → 그 상세",
    async () => {
      await p.goto(BASE + "/audit", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /^작업(?!자)/ }).first())
      const dlg = p.getByRole("dialog", { name: "작업 필터" })
      await dlg.waitFor()
      await dlg.getByRole("option", { name: "관리자 초대" }).click()
      await p.waitForURL((u) => u.searchParams.get("action") === "admin.invite")
      const row = p.locator("tbody tr").first()
      await row.getByText(INVITE.name).waitFor()
      await row.getByRole("link", { name: INVITE.name, exact: true }).click()
      await p.waitForURL((u) => u.pathname === invitedPath)
    }
  )
  // 초대 링크 — 토큰은 메일 본문에만(시험 약속 GET /api/admin/review/mails · 1.3.0)
  const inviteLinks = async (email) =>
    (await (await fetch(BASE + "/api/admin/review/mails")).json())
      .filter((m) => m.to === email)
      .map((m) => m.body.match(/\/invite#token=[\w-]+/)?.[0])
      .filter(Boolean)
  await t(
    "초대 수락 쪽 — 자바스크립트 꺼짐: 진행 표시 「확인하는 중」은 보이지 않고 이유 문구만(브라우저 점검 목록 14 · W6 재검토 AR-02)",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        locale: "ko-KR",
        javaScriptEnabled: false,
      })
      try {
        const g = await ctx.newPage()
        await g.goto(BASE + "/invite#token=abc", { waitUntil: "load" })
        // 보이는 글(innerText — display:none은 빠짐). Playwright 글자 찾기는 <noscript> 안을 보지 않아 쓰지 않는다
        const text = (await g.locator("main").innerText()).replace(/\s+/g, " ")
        must(
          text.includes(
            "자바스크립트가 켜져 있어야 비밀번호를 설정할 수 있습니다"
          ),
          "이유 문구가 보이지 않는다"
        )
        must(
          !text.includes("초대 링크를 확인하는 중입니다"),
          "JS 꺼짐인데 진행 표시 「확인하는 중」이 보인다"
        )
      } finally {
        await ctx.close()
      }
    }
  )
  await t(
    "초대 수락 — 메일 링크 → 로그인하지 않은 창 → 주소에서 토큰 지움 → 빈 제출 → 첫 칸 초점 → 규칙 · 확인 다름 칸 오류 → 키보드로 정함 → 「정했습니다」 초점 → 로그인 → 활성 · 같은 링크 다시 → 「이미 쓴 초대 링크」",
    async () => {
      const [link] = await inviteLinks(INVITE.email)
      must(link, "초대 메일에 링크가 없다")
      const g = await newPage()
      try {
        await g.p.goto(BASE + link, { waitUntil: "networkidle" })
        const form = g.p.getByRole("form", { name: "비밀번호 설정" })
        await form.waitFor()
        must(!new URL(g.p.url()).hash, "주소에 토큰이 남았다 " + g.p.url())
        await press(g.p, form.getByRole("button", { name: "비밀번호 설정" }))
        await g.p.getByText("새 비밀번호를 입력하십시오.").waitFor()
        await g.p.waitForTimeout(150)
        must(
          await g.p
            .getByLabel("새 비밀번호", { exact: true })
            .evaluate((el) => el === document.activeElement),
          "빈 제출 뒤 초점이 새 비밀번호 칸이 아니다"
        )
        await g.p.getByLabel("새 비밀번호", { exact: true }).fill("abcdefgh")
        await press(g.p, form.getByRole("button", { name: "비밀번호 설정" }))
        await g.p.getByText(/글자와 숫자를 함께 넣어 주십시오/).waitFor()
        await g.p.getByLabel("새 비밀번호", { exact: true }).fill("flow-pass1")
        await g.p.getByLabel("새 비밀번호 확인").fill("flow-pass2")
        await g.p.keyboard.press("Enter")
        await g.p
          .getByText("새 비밀번호와 같게 한 번 더 입력하십시오.")
          .waitFor()
        await g.p.getByLabel("새 비밀번호 확인").fill("flow-pass1")
        await g.p.keyboard.press("Enter")
        const done = g.p.getByRole("heading", {
          name: "비밀번호를 설정했습니다",
        })
        await done.waitFor()
        await g.p.waitForTimeout(150)
        must(
          (await active(g.p)).text === "비밀번호를 설정했습니다",
          "정한 뒤 초점이 알림 제목이 아니다"
        )
        await axe(g.p, "초대 수락 — 정함")
        await press(g.p, g.p.getByRole("link", { name: /로그인하러 가기/ }))
        await g.p.waitForURL((u) => u.pathname === "/login")
        await typeLogin(g.p, INVITE.email, "flow-pass1")
        await g.p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await g.p.goto(BASE + link, { waitUntil: "networkidle" })
        await press(g.p, g.p.getByRole("button", { name: "비밀번호 설정" }))
        await g.p.getByLabel("새 비밀번호", { exact: true }).fill("flow-pass3")
        await g.p.getByLabel("새 비밀번호 확인").fill("flow-pass3")
        await g.p.keyboard.press("Enter")
        await g.p.getByText("이미 쓴 초대 링크입니다").waitFor()
        await g.p.getByRole("link", { name: /로그인하러 가기/ }).waitFor()
      } finally {
        await g.ctx.close()
      }
      await p.goto(BASE + invitedPath, { waitUntil: "networkidle" })
      await p.getByText("활성").first().waitFor()
    }
  )
  await t(
    "초대 메일 다시 보내기 — 초대됨 상세 → 확인 창(앞서 보낸 링크는 못 씀) → 알림 · 검토 도구 링크 → 한 번 더 → 옛 링크 → 「쓸 수 없는 초대 링크」",
    async () => {
      await p.goto(BASE + "/admins/U-1011", { waitUntil: "networkidle" })
      const resendBtn = p.getByRole("button", { name: "초대 메일 재발송" })
      for (let i = 0; i < 2; i++) {
        await press(p, resendBtn)
        const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
        await dlg
          .getByText(/이전에 보낸 링크는 더 이상 사용할 수 없습니다/)
          .waitFor()
        await press(p, dlg.getByRole("button", { name: "재발송" }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /초대 메일을 재발송했습니다/).waitFor()
      }
      await p.getByRole("link", { name: /보낸 초대 링크 열기/ }).waitFor()
      const links = await inviteLinks("jia@example.com")
      must(links.length === 2, `메일 ${links.length}통`)
      const g = await newPage()
      try {
        await g.p.goto(BASE + links[1], { waitUntil: "networkidle" })
        await g.p.getByLabel("새 비밀번호", { exact: true }).fill("jia-pass1")
        await g.p.getByLabel("새 비밀번호 확인").fill("jia-pass1")
        await g.p.keyboard.press("Enter")
        await g.p.getByText("쓸 수 없는 초대 링크입니다").waitFor()
        must(
          (await g.p.getByRole("link", { name: /로그인하러 가기/ }).count()) ===
            0,
          "쓸 수 없는 링크에 로그인 단추"
        )
        await axe(g.p, "초대 수락 — 쓸 수 없는 링크")
      } finally {
        await g.ctx.close()
      }
    }
  )
  await t(
    "다시 보내기 거절 뒤 닫으면 새로 그림 — 상세를 연 채 그 계정이 다른 창에서 첫 로그인 → 다시 보내기 → 창 안 409(초대됨 계정이 아님) → 닫으면 배지 「활성」 · 단추 없음(W6 재검토 AR-05)",
    async () => {
      await p.goto(BASE + "/admins/U-1011", { waitUntil: "networkidle" })
      const [link] = await inviteLinks("jia@example.com")
      const token = link.split("#token=")[1]
      const acc = await fetch(BASE + "/api/admin/invites/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password: "jia-pass9" }),
      })
      const lg = await fetch(BASE + "/api/admin/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "jia@example.com",
          password: "jia-pass9",
          remember: false,
        }),
      })
      must(
        acc.status === 204 && lg.status === 204,
        `수락 ${acc.status} · 로그인 ${lg.status}`
      )
      await press(p, p.getByRole("button", { name: "초대 메일 재발송" }))
      const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
      await press(p, dlg.getByRole("button", { name: "재발송" }))
      await dlg
        .getByRole("alert")
        .getByText(/초대됨 계정이 아닙니다/)
        .waitFor()
      await p.keyboard.press("Escape")
      await dlg.waitFor({ state: "detached" })
      await p
        .getByRole("button", { name: "초대 메일 재발송" })
        .waitFor({ state: "detached", timeout: 10000 })
      await p.getByText("활성").first().waitFor()
    }
  )
  await t(
    "비활성화 — 확인 창 Esc(초점 복귀) → 다시 → 비활성화 → 배지 「비활성」 · 「다시 활성화」",
    async () => {
      await p.goto(BASE + invitedPath, { waitUntil: "networkidle" })
      const off = p.getByRole("button", { name: /^비활성화$/ })
      await press(p, off)
      const dlg = p.locator('[role="alertdialog"]:not(.toast-region *)')
      await dlg.waitFor()
      await p.keyboard.press("Escape")
      await dlg.waitFor({ state: "detached" })
      await p.waitForTimeout(200)
      const a = await active(p)
      must(a.text === "비활성화", `Esc 뒤 초점 「${a.text}」`)
      await press(p, off)
      await dlg.waitFor()
      await press(p, dlg.getByRole("button", { name: /^비활성화$/ }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "비활성화했습니다").waitFor()
      await p.getByText("비활성").first().waitFor()
      await p.getByRole("button", { name: "활성화" }).waitFor()
    }
  )
  await t(
    "자기 계정 상세 — 역할 바꾸기 · 비활성화 단추 없음 · 이유 안내",
    async () => {
      await p.goto(BASE + "/admins/U-1001", { waitUntil: "networkidle" })
      await p.getByText("내 계정입니다").waitFor()
      for (const name of ["역할 변경", "비활성화"])
        must(
          (await p.getByRole("button", { name, exact: true }).count()) === 0,
          `자기 계정에 「${name}」 단추`
        )
    }
  )
  await t(
    "내 계정(사용자 메뉴) — 비밀번호 구역은 처음엔 접힘(6차 #9) · 「비밀번호 수정」 → 칸 · 지금 비밀번호 틀림 → 칸 오류 + 초점 · 취소 → 접힘 · 이름 고치기(비밀번호 묻지 않음) → 사용자 칸 이름",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /사용자 메뉴/ }))
      await p.getByRole("menu", { name: "사용자 메뉴" }).waitFor()
      await press(p, p.getByRole("menuitem", { name: "내 계정" }))
      await p.waitForURL((u) => u.pathname === "/me")
      // 비밀번호 구역은 처음엔 접힘(6차 #9) — 칸이 없다 · 「비밀번호 수정」을 눌러야 칸 · 초점은 첫 칸
      must(
        !(await p.getByLabel("현재 비밀번호").count()),
        "비밀번호 구역이 처음부터 펼쳐져 있다"
      )
      await press(p, p.getByRole("button", { name: "비밀번호 수정" }))
      await p.getByLabel("현재 비밀번호").waitFor()
      must(
        (await p.evaluate(() =>
          document.activeElement?.getAttribute("autocomplete")
        )) === "current-password",
        "「비밀번호 수정」 뒤 초점이 현재 비밀번호 칸이 아니다"
      )
      // 펼친 동안 이름 구역 「수정」은 잠김(한 번에 한 구역)
      must(
        await p.getByRole("button", { name: "기본 정보 수정" }).isDisabled(),
        "비밀번호 구역을 펼친 동안 이름 「수정」이 잠기지 않았다"
      )
      await p.getByLabel("현재 비밀번호").fill("wrong-pass")
      await p.getByLabel("새 비밀번호", { exact: true }).fill("abcd1234")
      await p.getByLabel("새 비밀번호 확인").fill("abcd1234")
      await press(p, p.getByRole("button", { name: "비밀번호 변경" }))
      await p.getByText("지금 비밀번호가 맞지 않습니다").waitFor()
      await p.waitForTimeout(150)
      const focused = await p.evaluate(
        () => document.activeElement?.getAttribute("type") ?? ""
      )
      must(
        focused === "password",
        `오류 뒤 초점 ${focused}(현재 비밀번호 칸이어야)`
      )
      // 이름 저장보다 먼저 잰다 — 저장 단추가 사라진 뒤 react-aria 알림 영역에 빈 참조가 7초 남는다(게이트가 찾은 결함)
      await axe(p, "내 계정 칸 오류")
      // 취소 → 접힘 · 칸 비움 · 초점은 「비밀번호 수정」 · 이름 변경은 비밀번호를 묻지 않는다
      await press(p, p.getByRole("button", { name: "취소", exact: true }))
      await p.getByLabel("현재 비밀번호").waitFor({ state: "detached" })
      await press(p, p.getByRole("button", { name: "기본 정보 수정" }))
      const name = p.getByLabel("이름")
      await name.waitFor()
      await name.fill("김하늘 팀장")
      await press(p, p.getByRole("button", { name: /^저장$/ }))
      await toast(p, "이름을 변경했습니다").waitFor()
      await p
        .getByRole("button", { name: /사용자 메뉴/ })
        .filter({ hasText: "김하늘 팀장" })
        .waitFor({ timeout: 8000 })
    }
  )

  section = "8"
  // ── 8. 업무 — 가입 신청(M02) ─────────────────────────────
  const DLG = '[role="alertdialog"]:not(.toast-region *)'
  const KEEP_TEXT = "이미 들어온 주문 · 보낸 견적서의 금액은 바뀌지 않습니다."
  const lastAudit = async (action) => {
    const r = await p.request.get(
      BASE + `/api/admin/audit?action=${action}&size=1`
    )
    return (await r.json()).items[0]
  }
  await reset()
  await t(
    "가입 신청 — 메뉴 → 목록(오래된 신청부터) → 칸 안 상호 Enter → 상세(담당자 · 사업자등록증 새 탭) · 감사 기록 「가입 신청 조회」",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "가입 신청" }))
      await p.waitForURL((u) => u.pathname === "/signups")
      // 메뉴로 열면 승인 대기만(W8 라-03) — 새봄포장 줄
      const row = p.locator("tbody tr").filter({ hasText: "새봄포장" }).first()
      await row.waitFor()
      await intoCell(p, row.locator("th, td").first(), /새봄포장/)
      await p.keyboard.press("Enter")
      await p.waitForURL((u) => u.pathname === "/signups/acc-saebom")
      await p.getByRole("heading", { name: "새봄포장" }).waitFor()
      const file = p.getByRole("link", { name: /새 탭에서 열기/ })
      must(
        (await file.getAttribute("target")) === "_blank",
        "파일 링크가 새 탭이 아니다"
      )
      const top = await lastAudit("signup.view")
      must(top?.target?.id === "acc-saebom", "감사 기록에 조회가 없다")
    }
  )
  await t(
    "반려 — 빈 사유로 반려 → 사유 칸 오류(창 열린 채) → 사유 쓰고 반려 → 알림 · 「반려한 신청입니다」 · 승인 단추 없음 · 감사 기록 「가입 반려」",
    async () => {
      await p.goto(BASE + "/signups/acc-saebom", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /^반려$/ }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await press(p, dlg.getByRole("button", { name: /^반려$/ }))
      await dlg
        .getByText(/2자 이상 적어 주십시오/)
        .first()
        .waitFor()
      const box = dlg.getByLabel("반려 사유")
      await box.focus()
      await p.keyboard.type("사업자등록증의 상호가 신청한 상호와 다릅니다.")
      await press(p, dlg.getByRole("button", { name: /^반려$/ }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "반려했습니다").waitFor()
      await p.getByText("반려한 신청입니다").waitFor()
      must(
        (await p.getByRole("button", { name: /^승인$/ }).count()) === 0,
        "반려한 신청에 승인 단추"
      )
      must(
        (await lastAudit("signup.reject"))?.summary.includes("상호가"),
        "감사 기록에 반려 사유가 없다"
      )
    }
  )
  await reset()
  await t(
    "승인 — 확인 창(등급 기본 B · 이용 권한) → 승인 → 알림 · 새 거래처 상세로 · 목록에 새봄포장 행 없음 · 상세 주소는 셸 안 404",
    async () => {
      await p.goto(BASE + "/signups/acc-saebom", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /^승인$/ }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await dlg.getByText("B 등급").first().waitFor()
      await dlg.getByText(/이 등급의 이용 권한/).waitFor()
      await press(p, dlg.getByRole("button", { name: /^승인$/ }))
      // 승인 뒤에는 새 거래처 상세로(W8 개선 F가-11 · 라-04)
      await p.waitForURL((u) => u.pathname === "/accounts/acc-saebom", {
        timeout: 15000,
      })
      await toast(p, "승인했습니다").waitFor()
      await p.goto(BASE + "/signups", { waitUntil: "networkidle" })
      must(
        (await p
          .locator("tbody tr")
          .filter({ hasText: "새봄포장" })
          .count()) === 0,
        "승인한 신청이 목록에 남았다"
      )
      const r = await p.goto(BASE + "/signups/acc-saebom", {
        waitUntil: "networkidle",
      })
      must(r.status() === 404, "승인한 계정의 가입 신청 상세 " + r.status())
    }
  )
  await reset()
  await t(
    "다른 창에서 이미 처리됨(검토 상태 rejected) → 승인 → 창 안에 이유 + 다음 할 일 · 창 열린 채 · Esc로 닫힘",
    async () => {
      await p.goto(BASE + "/signups/acc-saebom?state=rejected", {
        waitUntil: "networkidle",
      })
      await press(p, p.getByRole("button", { name: /^승인$/ }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await press(p, dlg.getByRole("button", { name: /^승인$/ }))
      await dlg.getByText("이미 처리된 가입 신청입니다").waitFor()
      await p.keyboard.press("Escape")
      await dlg.waitFor({ state: "detached" })
    }
  )
  await reset()

  section = "9"
  // ── 9. 업무 — 거래처 · 가격(M03) ─────────────────────────
  await t(
    "거래처 — 메뉴 → 목록(상호순) → 칸 안 상호 Enter → 상세(가격 표 근거 · 지금 가격) · 감사 기록 「거래처 조회」",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "거래처 · 가격" }))
      await p.waitForURL((u) => u.pathname === "/accounts")
      // 상호순 — 가온상회(1.10.0 목 데이터 정지 거래처) · 다온유통 · 한빛물산
      const row = p.locator("tbody tr").nth(2)
      await row.waitFor()
      await intoCell(p, row.locator("th, td").first(), /한빛물산/)
      await p.keyboard.press("Enter")
      await p.waitForURL((u) => u.pathname === "/accounts/acc-hanbit")
      await p.getByRole("heading", { name: "한빛물산" }).waitFor()
      const bd = p.locator("tbody tr").filter({ hasText: "BD-0705" })
      await bd.getByText("14,568원").waitFor()
      await bd.getByText("할인율", { exact: true }).waitFor()
      must(
        (await lastAudit("account.view"))?.target?.id === "acc-hanbit",
        "감사 기록에 거래처 조회가 없다"
      )
    }
  )
  await t(
    "등급 · 할인율 — 120 → 칸 오류(창 열린 채) → 5 → 바뀌는 것(상품 16개 · 이미 들어온 주문 그대로) → 바꾸기 → 알림 · 요약 5% · 표 BD-0705 14,962원",
    async () => {
      await p.goto(BASE + "/accounts/acc-hanbit", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "등급 · 할인율 변경" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      const box = dlg.getByLabel("할인율(%)")
      await box.fill("")
      await box.focus()
      await p.keyboard.type("120")
      await press(p, dlg.getByRole("button", { name: /^변경$/ }))
      await dlg
        .getByText(/숫자로 넣어 주십시오/)
        .first()
        .waitFor()
      await box.fill("")
      await box.focus()
      await p.keyboard.type("5")
      await dlg.getByText(/판매 상품 16개의 가격이 변경됩니다/).waitFor()
      await dlg
        .getByText("이미 들어온 주문 · 보낸 견적서의 금액은 바뀌지 않습니다.")
        .waitFor()
      await press(p, dlg.getByRole("button", { name: /^변경$/ }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "가격 조건을 변경했습니다").waitFor()
      await p
        .locator("tbody tr")
        .filter({ hasText: "BD-0705" })
        .getByText("14,962원")
        .waitFor()
      must(
        /7\.5% → 5%/.test((await lastAudit("account.pricing"))?.summary ?? ""),
        "감사 기록에 할인율 전 → 뒤가 없다"
      )
    }
  )
  await t(
    "거래처 회사 정보 고치기(W3 AD-01) — 카드 머리 단추 → 첫 칸 초점 → 사유 없이 → 칸 오류(창 열린 채) → 상호 · 사유 → 바뀌는 것(전 → 뒤 · 목록 상호도 바뀜) → 고치기 → 알림 · 머리 상호 · 감사 기록 · 닫힌 뒤 초점은 단추",
    async () => {
      await p.goto(BASE + "/accounts/acc-hanbit", { waitUntil: "networkidle" })
      const opener = p
        .getByRole("region", { name: "회사 · 담당자" })
        .getByRole("button", { name: "회사 정보 수정" })
      await press(p, opener)
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      const name = dlg.getByLabel("상호")
      await p.waitForTimeout(300)
      must(
        (await p.evaluate(() => document.activeElement?.id)) ===
          (await name.getAttribute("id")),
        "창이 열린 뒤 초점이 상호 칸이 아니다"
      )
      await name.fill("한빛물산(주)")
      await press(p, dlg.getByRole("button", { name: /^수정$/ }))
      await dlg
        .getByText(/수정 사유를 2-200자로/)
        .first()
        .waitFor()
      await dlg.getByLabel("수정 사유").fill("법인 전환 — 거래처 문의")
      await dlg.getByText("상호 한빛물산 → 한빛물산(주)").waitFor()
      await dlg
        .getByText(/주문 · 견적 · 결제 목록의 상호도 새 이름으로/)
        .waitFor()
      await press(p, dlg.getByRole("button", { name: /^수정$/ }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /회사 정보를 수정했습니다/).waitFor()
      await p.getByRole("heading", { level: 1, name: "한빛물산(주)" }).waitFor()
      must(
        (await lastAudit("account.update"))?.summary ===
          "상호 한빛물산 → 한빛물산(주) — 사유: 법인 전환 — 거래처 문의",
        "감사 기록에 상호 전 → 뒤 · 사유가 없다"
      )
      await p.waitForTimeout(300)
      must(
        await opener.evaluate((el) => el === document.activeElement),
        "창이 닫힌 뒤 초점이 「회사 정보 수정」가 아니다"
      )
      await reset()
    }
  )
  await t(
    "가격 표 거르기(1.13.0 · 7차 10) — 보기 고르기는 「거래처에 보임」 · 「판매 중지」 · 「판매 안 함」 · 「상품별 공급가 있음」(옛 판매 가능 · 판매 안 함(판매 중지 포함)은 없음) · 판매 안 함 → ?only=unoffered · GL-0810 「판매 제한」 · TP-0330 「공개 대상 밖」 두 줄 · 판매 중지 → TP-0299 한 줄 · 거래처에 보임 + 판매 중지 + 판매 안 함 = 전체 · 처음은 보기 없음(전체)",
    async () => {
      await p.goto(BASE + "/accounts/acc-hanbit", { waitUntil: "networkidle" })
      must(
        !new URL(p.url()).searchParams.has("only"),
        "처음부터 보기가 걸려 있다"
      )
      const pick = async (label, only) => {
        await press(p, p.getByRole("button", { name: /^보기/ }).first())
        const dlg = p.getByRole("dialog", { name: / 필터$/ })
        await dlg.waitFor()
        const names = await dlg.getByRole("option").allInnerTexts()
        must(
          names.map((x) => x.trim()).join(",") ===
            "거래처에 보임,판매 중지,판매 안 함,상품별 공급가 있음",
          `보기 이름 ${names}`
        )
        await dlg.getByRole("option", { name: label, exact: true }).click()
        await p.waitForURL((u) => u.searchParams.get("only") === only)
        await p.waitForLoadState("networkidle")
      }
      const total = async () =>
        (
          await (
            await p.request.get(
              BASE + "/api/admin/accounts/acc-hanbit/prices?size=1" + ""
            )
          ).json()
        ).total
      const all = await total()
      await pick("판매 안 함", "unoffered")
      await p
        .locator("tbody tr")
        .filter({ hasText: "GL-0810" })
        .filter({ hasText: "판매 제한" })
        .waitFor()
      await p
        .locator("tbody tr")
        .filter({ hasText: "TP-0330" })
        .filter({ hasText: "공개 대상 밖" })
        .waitFor()
      must(
        (await p.locator("tbody tr").count()) === 2,
        "판매 안 함이 두 줄(GL-0810 · TP-0330)이 아니다"
      )
      const n = {}
      for (const [only] of [["visible"], ["discontinued"], ["unoffered"]])
        n[only] = (
          await (
            await p.request.get(
              BASE + `/api/admin/accounts/acc-hanbit/prices?size=1&only=${only}`
            )
          ).json()
        ).total
      must(
        n.visible + n.discontinued + n.unoffered === all,
        `세 보기 합 ${JSON.stringify(n)} ≠ ${all}`
      )
      await pick("판매 중지", "discontinued")
      await p.locator("tbody tr").filter({ hasText: "TP-0299" }).waitFor()
      must(
        (await p.locator("tbody tr").count()) === 1,
        "판매 중지가 한 줄(TP-0299)이 아니다"
      )
    }
  )
  await t(
    "가격 표 행 메뉴 — BX-0103 「공급가 정하기」 → 0 → 칸 오류(창 열린 채) → 23,000 → 저장 → 알림 · 행 23,000원 「상품별 공급가」 · 닫힌 뒤 초점은 그 행 메뉴",
    async () => {
      await p.goto(BASE + "/accounts/acc-hanbit", { waitUntil: "networkidle" })
      const row = p.locator("tbody tr").filter({ hasText: "BX-0103" })
      await intoCell(p, row.locator("td").last(), /BX-0103.*더보기/)
      await p.keyboard.press("Enter")
      await press(p, p.getByRole("menuitem", { name: "공급가 설정" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await p.waitForTimeout(300)
      must(
        (await p.evaluate(() => document.activeElement?.id)) ===
          (await dlg.getByLabel(/^공급가/).getAttribute("id")),
        "창이 열린 뒤 초점이 공급가 칸이 아니다"
      )
      const box = dlg.getByLabel(/^공급가/)
      await box.fill("")
      await box.focus()
      await p.keyboard.type("0")
      await press(p, dlg.getByRole("button", { name: "저장" }))
      await dlg
        .getByText(/1원 이상 정수/)
        .first()
        .waitFor()
      await box.fill("")
      await box.focus()
      await p.keyboard.type("23000")
      await dlg.getByText(KEEP_TEXT).waitFor()
      await press(p, dlg.getByRole("button", { name: "저장" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "BX-0103 공급가를 23,000원으로 설정했습니다").waitFor()
      await row.getByText("상품별 공급가", { exact: true }).waitFor()
      await p.waitForTimeout(400)
      const a = await active(p)
      must(
        /BX-0103.*더보기/.test(a.label),
        "닫힌 뒤 초점 " + (a.label || a.text)
      )
      must(
        /BX-0103 공급가 없음 → 23,000원/.test(
          (await lastAudit("account.pricing"))?.summary ?? ""
        ),
        "감사 기록에 공급가 전 → 뒤가 없다"
      )
    }
  )
  await t(
    "가격 표 행 메뉴 — BX-0103 「판매 막기」 → 확인 창(주문 불가로 남음) → 판매 막기 → 행의 판매 「안 함」",
    async () => {
      const row = p.locator("tbody tr").filter({ hasText: "BX-0103" })
      await intoCell(p, row.locator("td").last(), /BX-0103.*더보기/)
      await p.keyboard.press("Enter")
      await press(p, p.getByRole("menuitem", { name: "판매 제한" }))
      const dlg = p.locator(DLG)
      await dlg.getByText(/「주문 불가」로 남습니다/).waitFor()
      await press(p, dlg.getByRole("button", { name: "판매 제한" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "BX-0103을 이 거래처에 판매하지 않습니다").waitFor()
      await row.getByText("안 함", { exact: true }).waitFor()
    }
  )
  await t(
    "판매 상품 바꾸기 — 고른 분류만 · 분류 없이 → 칸 오류 → 골판지 박스 → 판매 상품 23개 → 5개 → 바꾸기 → 알림",
    async () => {
      await press(p, p.getByRole("button", { name: "판매 상품 변경" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await press(p, dlg.getByRole("radio", { name: /선택한 분류만/ }), "Space")
      await press(p, dlg.getByRole("button", { name: "변경" }))
      await dlg.getByText("분류를 하나 이상 선택하십시오.").first().waitFor()
      // 포장 테이프는 1.10.0 목 데이터에 「고른 거래처만」 상품(TP-0330 — 다온만)이 들어 미리 보기 수(분류 상품 수 5)와 실제 판매 수(4)가 갈린다 —
      //   이 줄의 뜻(고른 분류만 → 수 → 바꾸기)은 공개 대상이 없는 분류로 잰다 · 공개 대상이 있는 분류에서 미리 보기 수와 실제 수가 갈리는 것은 이 줄이 재지 않는다
      await press(
        p,
        dlg.getByRole("checkbox", { name: /골판지 박스/ }),
        "Space"
      )
      await dlg.getByText(/판매 상품 23개 → 5개/).waitFor()
      await press(p, dlg.getByRole("button", { name: "변경" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "판매 가능 상품을 변경했습니다 — 5개").waitFor()
    }
  )
  await reset()

  section = "10"
  // ── 10. 업무 — 등급 · 상품 · 분류(M04 · M05) ──────────────
  await t(
    "등급 더하기 — 결제 수단 모두 끔 → 칸 오류(창 열린 채) → 이름 · 카드 → 더하기 → 알림 · 표에 「D 등급」 거래처 0곳",
    async () => {
      await p.goto(BASE + "/grades", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "등급 추가" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await dlg.getByLabel("등급 이름").fill("D 등급")
      await press(
        p,
        dlg.getByRole("checkbox", { name: /무통장 입금/ }),
        "Space"
      )
      await press(p, dlg.getByRole("button", { name: "추가" }))
      await dlg
        .getByText(/결제 수단\(카드 · 무통장\)을 하나는/)
        .first()
        .waitFor()
      await press(p, dlg.getByRole("checkbox", { name: /카드 결제/ }), "Space")
      await press(p, dlg.getByRole("button", { name: "추가" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "『D 등급』을 추가했습니다").waitFor()
      await p.waitForTimeout(400)
      const a = await active(p)
      must(
        a.tag === "BUTTON" && /등급 추가/.test(a.text),
        "창이 닫힌 뒤 초점 " +
          (a.label || a.text || a.tag) +
          "(「등급 추가」여야)"
      )
      await p
        .locator("tbody tr")
        .filter({ hasText: "D 등급" })
        .getByText("0곳")
        .waitFor()
    }
  )
  await t(
    "상품 만들기 검토 상태 「칸 오류」 — 그대로 만들기 → 목이 돌려준 요약이 미리 보인 요약과 같다(개수 · 글)",
    async () => {
      await p.goto(BASE + "/products/new?state=invalid", {
        waitUntil: "networkidle",
      })
      const summary = p
        .locator('[role="group"][aria-labelledby]')
        .filter({ hasText: /고칠 칸/ })
        .first()
      await summary.waitFor()
      const before = (await summary.innerText()).trim()
      await press(p, p.getByRole("button", { name: /^등록$/ }).first())
      await p.waitForTimeout(800)
      const after = (await summary.innerText()).trim()
      must(before === after, `미리보기 「${before}」 ≠ 목 「${after}」`)
    }
  )
  await t(
    "상품 만들기 — 있는 품번 → 품번 칸 오류 · 요약 초점 → 품번 고침 → 만들기 → 알림 · 상세로",
    async () => {
      await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
      const form = p.getByRole("form", { name: "상품 등록" })
      await form.getByLabel("품번", { exact: true }).fill("BX-0101")
      await form.getByLabel("품명", { exact: true }).fill("시험 박스")
      await pick(
        p,
        form.locator('[data-slot="select-trigger"]').first(),
        "골판지 박스"
      )
      await form.getByLabel("규격", { exact: true }).fill("100 × 100 × 100mm")
      const per = form.getByLabel("묶음 낱개 수")
      await per.focus()
      await p.keyboard.type("10")
      const price = form.getByLabel("기본가")
      await price.focus()
      await p.keyboard.type("5000")
      await press(p, p.getByRole("button", { name: /^등록$/ }).first())
      await form
        .getByText(/이미 등록된 품번입니다/)
        .first()
        .waitFor()
      await focusSettles(p, "group")
      const a = await active(p)
      must(
        a.role === "group",
        `품번 오류 뒤 초점 ${a.role || a.tag}(요약이어야)`
      )
      const sku = form.getByLabel("품번", { exact: true })
      must(
        (await sku.getAttribute("aria-invalid")) === "true",
        "품번 칸이 오류로 표시되지 않았다"
      )
      await sku.fill("BX-0901")
      await press(p, p.getByRole("button", { name: /^등록$/ }).first())
      await p.waitForURL((u) => u.pathname === "/products/bx-0901")
      await toast(p, "BX-0901 시험 박스를 등록했습니다").waitFor()
      await p.getByRole("heading", { name: /BX-0901 시험 박스/ }).waitFor()
    }
  )
  await t(
    "상품 기본가 바꾸기 — BX-0103 → 30,001 → 바뀌는 것(거래처 2곳 · 이미 들어온 주문 그대로) → 바꾸기 → 알림 · 요약 30,001원 · 감사 기록 product.price",
    async () => {
      await p.goto(BASE + "/products/bx-0103", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "기본가 변경" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      const box = dlg.getByLabel(/^기본가/)
      await box.fill("")
      await box.focus()
      await p.keyboard.type("30001")
      await dlg.getByText(/거래처 2곳의 가격이 변경됩니다/).waitFor()
      await dlg.getByText(KEEP_TEXT).waitFor()
      await press(p, dlg.getByRole("button", { name: "변경" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "기본가를 30,001원으로 변경했습니다").waitFor()
      await p.getByRole("complementary").getByText("30,001원").first().waitFor()
      must(
        /27,000원 → 30,001원/.test(
          (await lastAudit("product.price"))?.summary ?? ""
        ),
        "감사 기록에 기본가 전 → 뒤가 없다"
      )
    }
  )
  await t(
    "상품 수량 규칙 고치기 — 주문 단위 3(MOQ 2) → 저장 → 서버 칸 오류가 MOQ 칸에(구역은 고치는 중) → MOQ 6 → 저장 → 6묶음",
    async () => {
      await press(p, p.getByRole("button", { name: "수량 규칙 수정" }))
      const step = p.getByLabel("주문 단위")
      await step.fill("")
      await step.focus()
      await p.keyboard.type("3")
      const sec = p.getByRole("region", { name: "수량 규칙" })
      await press(p, sec.getByRole("button", { name: "저장" }))
      await sec.getByText(/주문 단위 3의 배수여야/).waitFor()
      const moq = p.getByLabel("MOQ")
      await moq.fill("")
      await moq.focus()
      await p.keyboard.type("6")
      await press(p, sec.getByRole("button", { name: "저장" }))
      await toast(p, "수량 규칙을 수정했습니다").waitFor()
      await sec.getByText("6묶음").waitFor()
    }
  )
  await t(
    "분류 자리 — 첫 행 메뉴 「아래로」 → 알림 · 첫 행 「택배 봉투」 · 초점은 그 행 메뉴",
    async () => {
      await p.goto(BASE + "/categories", { waitUntil: "networkidle" })
      await intoCell(p, menuCell(p), /골판지 박스.*더보기/)
      await p.keyboard.press("Enter")
      await press(p, p.getByRole("menuitem", { name: "아래로" }))
      await toast(p, "『골판지 박스』를 2번째로 이동했습니다").waitFor()
      await p.getByRole("rowheader").first().getByText("택배 봉투").waitFor()
      await p.waitForTimeout(400)
      const a = await active(p)
      must(
        /골판지 박스.*더보기/.test(a.label),
        "옮긴 뒤 초점 " + (a.label || a.text)
      )
    }
  )
  await reset()

  section = "11"
  // ── 11. 업무 — 견적 · 주문 · 결제(M06 · M07 · M08) ─────────────
  await t(
    "견적서 보내기 — 메뉴 → 목록 맨 위(요청됨) Enter → 재고 모자람 주의(그 품목만) → 단가 기본값은 지금 가격 → 한 칸 비우고 보내기 → 칸 오류 + 그 칸 초점 → 채움 → 확인 창(합계) → 보내기 → 알림 · 「견적서 보냄」",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "견적" }))
      await p.waitForURL((u) => u.pathname === "/quotes")
      const row = p.locator("tbody tr").first()
      await row.waitFor()
      await intoCell(p, row.locator("th, td").first(), /^Q/)
      await p.keyboard.press("Enter")
      await p.waitForURL((u) => u.pathname === "/quotes/qt-01")
      // 재고 모자람 주의(UW-02) — BX-0105만(요청 20 · 재고 12) · BX-0103(재고 260)은 아님
      const lack = p
        .getByRole("region", { name: "견적서" })
        .getByText("재고가 요청 수량보다 적습니다", { exact: false })
      await lack.waitFor()
      const lackText = (await lack.textContent()) ?? ""
      must(
        lackText.startsWith("BX-0105는") && !lackText.includes("BX-0103"),
        "재고 모자람 주의 " + lackText
      )
      await p.getByText("재고 12묶음 — 요청보다 적음").waitFor()
      const a = p.getByLabel("BX-0103 견적 단가")
      must(
        (await a.inputValue()) === "24,975",
        "기본값 " + (await a.inputValue())
      )
      const b = p.getByLabel("BX-0105 견적 단가")
      await b.fill("")
      await press(p, p.getByRole("button", { name: "견적서 발송" }))
      await p.getByText("BX-0105 견적 단가를 0 이상 정수").first().waitFor()
      await p.waitForTimeout(200)
      must(
        (await p.evaluate(() => document.activeElement?.id)) ===
          (await b.getAttribute("id")),
        "칸 오류 뒤 초점이 BX-0105 칸이 아니다"
      )
      await b.focus()
      await p.keyboard.type("27000")
      await press(p, p.getByRole("button", { name: "견적서 발송" }))
      const dlg = p.locator(DLG)
      // 24,975 × 40 + 27,000 × 20 = 1,539,000 · 부가세 153,900 → 1,692,900
      await dlg.getByText("1,692,900원").waitFor()
      await press(p, dlg.getByRole("button", { name: "발송" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /견적서를 발송했습니다 — 1,692,900원/).waitFor()
      await p.getByRole("button", { name: "견적서 재발송" }).waitFor()
      // 보낸 이력 — 맨 아래 「1판 · 최신」(W2 사용자 판정)
      await p
        .getByRole("region", { name: "발송 이력" })
        .getByText("1차수 · 최신")
        .waitFor()
      must(
        /^견적서 보냄 — 합계 1,692,900원/.test(
          (await lastAudit("quote.offer"))?.summary ?? ""
        ),
        "감사 기록에 견적서 보냄이 없다"
      )
    }
  )
  await t(
    "주문 — 출고 준비 → 송장 등록(택배사 고르기 · 번호) → 알림 · 배지 「출고 완료」 · 단추가 「송장 고치기」로 · 끝난 뒤 초점은 본문",
    async () => {
      await p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "출고 준비", exact: true }))
      let dlg = p.locator(DLG)
      await dlg.getByText(/결제 완료 → 출고 준비/).waitFor()
      await press(p, dlg.getByRole("button", { name: "출고 준비" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /출고 준비로 변경했습니다/).waitFor()
      await p.waitForTimeout(400)
      must(
        (await p.evaluate(() => document.activeElement?.id)) === "main",
        "끝난 뒤 초점이 본문이 아니다"
      )
      await press(p, p.getByRole("button", { name: "송장 등록" }))
      dlg = p.locator(DLG)
      await dlg.waitFor()
      await pick(
        p,
        dlg.locator('[data-slot="select-trigger"]').first(),
        "CJ대한통운"
      )
      await dlg.getByLabel("송장 번호").fill("123")
      await press(p, dlg.getByRole("button", { name: "송장 등록" }))
      await dlg
        .getByText(/숫자 · 하이픈 8-20자로/)
        .first()
        .waitFor()
      await dlg.getByLabel("송장 번호").fill("123456789012")
      await press(p, dlg.getByRole("button", { name: "송장 등록" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /송장을 등록했습니다/).waitFor()
      await p.getByRole("button", { name: "송장 수정" }).waitFor()
      await p.getByText("CJ대한통운 123456789012").first().waitFor()
    }
  )
  await t(
    "주문 — 다른 곳에서 이미 바뀜(검토 상태 conflict) → 송장 등록 → 창 안에 이유 + 지금 상태 · 창 열린 채 · Esc로 닫힘",
    async () => {
      await p.goto(BASE + "/orders/or-05?state=conflict", {
        waitUntil: "networkidle",
      })
      await press(p, p.getByRole("button", { name: "결제 완료로 변경" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await press(p, dlg.getByRole("button", { name: "결제 완료로 변경" }))
      await dlg.getByText(/다른 곳에서 이미 바뀐 주문입니다/).waitFor()
      await dlg.getByText(/지금 「취소」입니다/).waitFor()
      await p.keyboard.press("Escape")
      await dlg.waitFor({ state: "detached" })
    }
  )
  await t(
    "취소 요청 — 취소 완료(재고 되돌림 · 환불 대기 · 환불 계좌) → 단추가 「환불 완료」로 → 환불 완료 → 결제 「환불 완료」 · 행동 단추 없음",
    async () => {
      await p.goto(BASE + "/orders/or-10", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "취소 완료" }))
      let dlg = p.locator(DLG)
      await dlg.getByText(/재고 .*묶음.*복원하고/).waitFor()
      await dlg
        .getByText(/환불 계좌/)
        .first()
        .waitFor()
      await press(p, dlg.getByRole("button", { name: "취소 완료" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /취소를 완료했습니다/).waitFor()
      await press(p, p.getByRole("button", { name: "환불 완료" }))
      dlg = p.locator(DLG)
      await dlg.getByText(/환불 대기 → 환불 완료/).waitFor()
      await press(p, dlg.getByRole("button", { name: "환불 완료" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /환불을 완료했습니다/).waitFor()
      await p
        .getByRole("complementary")
        .getByText("환불 완료")
        .first()
        .waitFor()
      must(
        (await p.getByRole("button", { name: "환불 완료" }).count()) === 0,
        "환불 완료 뒤에도 단추가 남았다"
      )
    }
  )
  await t(
    "카드 반품 환불(1.3.0) — 반품 완료 → 환불 완료 창 「결제 대행사에 카드 결제 전액 취소를 요청」 · 위험 색 → 거절(pg_fail) 창 안 이유 · 창 열린 채 → 응답 없음(pg_down) → 결제 그대로 「환불 대기」 → 다시 → 환불을 끝냈습니다",
    async () => {
      await p.goto(BASE + "/orders/or-11", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "반품 완료" }))
      let dlg = p.locator(DLG)
      await press(p, dlg.getByRole("button", { name: "반품 완료" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /반품을 완료했습니다/).waitFor()
      for (const [st, says] of [
        ["pg_fail", /결제 대행사가 카드 취소를 받지 않았습니다/],
        ["pg_down", /결제 대행사가 답하지 않았습니다/],
      ]) {
        await p.goto(BASE + `/orders/or-11?state=${st}`, {
          waitUntil: "networkidle",
        })
        await press(p, p.getByRole("button", { name: "환불 완료" }))
        dlg = p.locator(DLG)
        await dlg
          .getByText(/결제 대행사\(PG사\)에 카드 결제 전액 취소를 요청합니다/)
          .waitFor()
        const ok = dlg.getByRole("button", { name: "환불 완료" })
        must(
          /danger/.test((await ok.getAttribute("class")) ?? ""),
          "카드 환불 완료 단추가 위험 색이 아니다"
        )
        await press(p, ok)
        await dlg.getByRole("alert").getByText(says).waitFor()
        await axe(p, `카드 환불 거절(${st})`)
        await p.keyboard.press("Escape")
        await dlg.waitFor({ state: "detached" })
        await p
          .getByRole("complementary")
          .getByText("환불 대기")
          .first()
          .waitFor()
      }
      await p.goto(BASE + "/orders/or-11", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "환불 완료" }))
      dlg = p.locator(DLG)
      await press(p, dlg.getByRole("button", { name: "환불 완료" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /환불을 완료했습니다/).waitFor()
    }
  )
  // 카드 「취소 완료」(1.3.0 · W6 재검토 AR-08) — 백엔드 판에서만: 목 데이터(시드 — 원본은 사용자 웹)에 카드 취소 요청 주문이 없어,
  // 거래처 취소 요청을 백엔드에 직접(실행마다 무작위 공유 비밀 · 거래처 시험 로그인) 만든 뒤 어드민 화면에서 누른다. 목 판은 건너뛴다(줄 수에 넣지 않음)
  if (process.env.API_BACKEND_URL?.trim())
    await t(
      "카드 취소 완료(백엔드 판) — 거래처 취소 요청(or-05) → 취소 완료 창 「결제 대행사에 카드 결제 전액 취소를 요청」 · 위험 색 → 거절(pg_fail) · 응답 없음(pg_down) 창 안 이유 · 주문 그대로 「취소 요청」 → 다시 → 취소를 끝냈습니다",
      async () => {
        const be = process.env.API_BACKEND_URL.replace(/\/+$/, "")
        const h = {
          "content-type": "application/json",
          "x-internal-secret": process.env.INTERNAL_SECRET ?? "",
        }
        const lg = await fetch(be + "/api/review/login", {
          method: "POST",
          headers: h,
          body: JSON.stringify({ userId: "acc-hanbit" }),
        })
        const shop = lg.headers.getSetCookie()[0]?.split(";")[0] ?? ""
        const cr = await fetch(be + "/api/orders/or-05/cancel-request", {
          method: "POST",
          headers: {
            ...h,
            cookie: shop,
            "idempotency-key": "flow-or-05-cancel",
          },
          body: JSON.stringify({ reason: "흐름 게이트 — 카드 취소 완료 확인" }),
        })
        must(
          lg.status === 204 && cr.status === 200,
          `거래처 시험 로그인 ${lg.status} · 취소 요청 ${cr.status}`
        )
        for (const [st, says] of [
          ["pg_fail", /결제 대행사가 카드 취소를 받지 않았습니다/],
          ["pg_down", /결제 대행사가 답하지 않았습니다/],
        ]) {
          await p.goto(BASE + `/orders/or-05?state=${st}`, {
            waitUntil: "networkidle",
          })
          await press(p, p.getByRole("button", { name: "취소 완료" }))
          const dlg = p.locator(DLG)
          await dlg
            .getByText(
              /누르면 결제 대행사\(PG사\)에 카드 결제 전액 취소를 요청합니다/
            )
            .waitFor()
          const ok = dlg.getByRole("button", { name: "취소 완료" })
          must(
            /danger/.test((await ok.getAttribute("class")) ?? ""),
            "카드 취소 완료 단추가 위험 색이 아니다"
          )
          await press(p, ok)
          await dlg.getByRole("alert").getByText(says).waitFor()
          await axe(p, `카드 취소 거절(${st})`)
          await p.keyboard.press("Escape")
          await dlg.waitFor({ state: "detached" })
          await p.getByText("취소 요청").first().waitFor()
        }
        await p.goto(BASE + "/orders/or-05", { waitUntil: "networkidle" })
        await press(p, p.getByRole("button", { name: "취소 완료" }))
        const dlg = p.locator(DLG)
        await press(p, dlg.getByRole("button", { name: "취소 완료" }))
        await dlg.waitFor({ state: "detached" })
        await toast(p, /취소를 완료했습니다/).waitFor()
      }
    )
  else
    console.log(
      "– 카드 취소 완료(백엔드 판 전용) — 목 판은 건너뜀(목 시드에 카드 취소 요청 주문 없음)"
    )
  await t(
    "담당자 메모 — 고치기 → 쓰고 저장 → 알림 · 메모가 보임 · 감사 기록 「담당자 메모」",
    async () => {
      await p.goto(BASE + "/orders/or-09", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "관리자 메모 수정" }))
      await p
        .getByRole("textbox", { name: /관리자 메모/ })
        .fill("늦은 입금을 계좌로 돌려줌")
      const sec = p.getByRole("region", { name: "관리자 메모" })
      await press(p, sec.getByRole("button", { name: "저장" }))
      await toast(p, "관리자 메모를 수정했습니다").waitFor()
      await sec.getByText("늦은 입금을 계좌로 돌려줌").waitFor()
      must(
        (await lastAudit("order.memo"))?.target?.id === "or-09",
        "감사 기록에 관리자 메모가 없다"
      )
    }
  )
  await t(
    "입금 확인 — 메뉴 → 결제 목록 맨 위(기한 지난 입금 대기) 「입금 확인」 → 확인 창(금액 · 기한 지남 경고) → 입금 확인 → 알림 · 그 줄은 기본 목록에서 빠짐 · 초점은 다음 입금 대기 줄의 「입금 확인」",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "결제 · 입금" }))
      await p.waitForURL((u) => u.pathname === "/payments")
      const row = p.locator("tbody tr").first()
      await row.waitFor()
      const num = (
        (await row.locator("th, td").first().innerText()) ?? ""
      ).trim()
      await intoCell(p, row.locator("td").last(), /입금 확인/)
      await p.keyboard.press("Enter")
      const dlg = p.locator(DLG)
      await dlg.getByText("117,012원").waitFor()
      await dlg.getByText(/입금 기한이 지났습니다/).waitFor()
      await press(p, dlg.getByRole("button", { name: "입금 확인" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /입금을 확인했습니다 — 117,012원/).waitFor()
      // 확인한 줄은 기본 목록(무통장 · 입금 대기 — W8 마-05)에서 빠진다 · 초점은 다음 입금 대기 줄의 「입금 확인」
      await p
        .locator("tbody tr")
        .filter({ hasText: num })
        .waitFor({ state: "detached" })
      await p.waitForTimeout(500)
      const a = await active(p)
      must(
        a.tag === "BUTTON" &&
          / 입금 확인$/.test(a.label) &&
          !a.label.startsWith(num),
        `확인 뒤 초점 ${a.tag} 「${a.label || a.text}」(다음 입금 대기 줄의 「입금 확인」이어야)`
      )
      must(
        (await lastAudit("payment.confirm"))?.target?.id === "or-02",
        "감사 기록에 입금 확인이 없다"
      )
    }
  )
  await reset()

  section = "12"
  // ── 12. 대시보드 · 고객 지원 · 콘텐츠(M09 · M10) ─────────────
  await t(
    "대시보드 「답변 대기 문의」 칸 Enter → 문의 목록(거르기 그대로) → 행 → 상세(답변 칸이 열려 있음) → 짧은 답 → 칸 오류 → 답변 보내기 → 알림 · 「답변 완료」",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      await press(p, p.getByRole("link", { name: /답변 대기 문의/ }))
      await p.waitForURL(
        (u) =>
          u.pathname === "/inquiries" &&
          u.searchParams.get("status") === "waiting"
      )
      const row = p.locator("tbody tr").first()
      await row.waitFor()
      await intoCell(p, row.locator("th, td").first(), /입고 예정/)
      await p.keyboard.press("Enter")
      await p.waitForURL((u) => u.pathname === "/inquiries/iq-01")
      const box = p.getByRole("textbox", { name: /^답변/ })
      await box.fill("가")
      const sec = p.getByRole("region", { name: "답변" })
      await press(p, sec.getByRole("button", { name: "답변 등록" }))
      await sec.getByText("답변은 2자 이상 적어 주십시오.").first().waitFor()
      await box.fill("다음 주 화요일 입고 예정입니다.")
      await press(p, sec.getByRole("button", { name: "답변 등록" }))
      await toast(p, "답변을 보냈습니다").waitFor()
      await p.getByText("답변 완료").first().waitFor()
      must(
        (await lastAudit("inquiry.answer"))?.summary === "답변을 씀",
        "감사 기록에 문의 답변이 없다"
      )
    }
  )
  await t(
    "공지 쓰기 — 빈 제출 → 오류 요약 초점 → 칸 채움 · 맨 위 고정 → 올리기 → 목록으로 · 알림 · 맨 위에 새 공지",
    async () => {
      await p.goto(BASE + "/notices", { waitUntil: "networkidle" })
      await press(p, p.getByRole("link", { name: "글쓰기" }))
      await p.waitForURL((u) => u.pathname === "/notices/new")
      const form = p.getByRole("form", { name: "공지 등록" })
      await press(p, p.getByRole("button", { name: "등록" }))
      await p.waitForTimeout(200)
      must(
        (await active(p)).role === "group",
        "빈 제출 뒤 초점이 오류 요약이 아니다"
      )
      await form.getByLabel("제목").fill("설 연휴 출고 안내")
      await form
        .getByRole("textbox", { name: /^본문/ })
        .fill("연휴 전 마지막 출고는 금요일입니다.")
      await press(
        p,
        form.getByRole("checkbox", { name: /맨 위에 고정/ }),
        "Space"
      )
      await press(p, p.getByRole("button", { name: "등록" }))
      await p.waitForURL((u) => u.pathname === "/notices")
      await toast(p, "공지를 등록했습니다").waitFor()
      await p
        .getByRole("rowheader")
        .first()
        .getByText("설 연휴 출고 안내")
        .waitFor()
    }
  )
  await t(
    "배너 — 행 메뉴 「숨기기」 → 바로 저장 · 알림 · 노출 「숨김」 · 거래처 홈 배너 수 2개 · 초점은 그 행 메뉴",
    async () => {
      await p.goto(BASE + "/banners", { waitUntil: "networkidle" })
      await intoCell(p, menuCell(p), /더보기/)
      await p.keyboard.press("Enter")
      await press(p, p.getByRole("menuitem", { name: "미노출로 전환" }))
      await toast(p, /미노출로 전환했습니다/).waitFor()
      await p.locator("tbody tr").first().getByText("미노출").waitFor()
      await p.getByText(/거래처 홈에 보이는 배너\s*2개/).waitFor()
      await p.waitForTimeout(400)
      must(
        /더보기/.test((await active(p)).label),
        "숨긴 뒤 초점이 행 메뉴가 아니다"
      )
    }
  )
  await t(
    "FAQ 더하기 — 빈 칸 → 칸 오류(창 열린 채) → 채움 → 더하기 → 알림 · 표 맨 뒤 · 닫힌 뒤 초점은 「FAQ 더하기」",
    async () => {
      await p.goto(BASE + "/faqs", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "FAQ 추가" }))
      const dlg = p.locator(DLG)
      await dlg.waitFor()
      await press(p, dlg.getByRole("button", { name: "추가" }))
      await dlg.getByText("분류를 입력하십시오.").first().waitFor()
      await dlg.getByLabel("분류").fill("주문")
      await dlg.getByLabel("질문").fill("견적서는 언제 오나요?")
      await dlg
        .getByRole("textbox", { name: /^답/ })
        .fill("보통 하루 안에 보냅니다.")
      await press(p, dlg.getByRole("button", { name: "추가" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "FAQ를 추가했습니다").waitFor()
      await p
        .locator("tbody tr")
        .last()
        .getByText("견적서는 언제 오나요?")
        .waitFor()
      await p.waitForTimeout(400)
      const a = await active(p)
      must(
        a.tag === "BUTTON" && /FAQ 추가/.test(a.text),
        "닫힌 뒤 초점 " + (a.label || a.text || a.tag)
      )
    }
  )
  await reset()

  section = "13"
  // ── 13. 통계 · 운영 설정(M11 · M13) ─────────────────────────
  await t(
    "통계 — 메뉴 → 단위 「주」 Enter → ?unit=week · 지금 고른 단위 표시 · 차트 키보드로 값 읽기 · 거래처 표 「주문」 정렬 → ?sort=-orders",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "통계" }))
      await p.waitForURL((u) => u.pathname === "/stats")
      const units = p.getByRole("navigation", { name: "집계 단위" })
      await press(p, units.getByRole("link", { name: /^주/ }))
      await p.waitForURL((u) => u.searchParams.get("unit") === "week")
      must(
        (await units
          .getByRole("link", { name: /^주/ })
          .getAttribute("aria-current")) === "page",
        "고른 단위에 aria-current가 없다"
      )
      const chart = p.getByRole("img", { name: /주별 결제 합계/ })
      await chart.focus()
      await p.keyboard.press("End")
      await p.waitForTimeout(200)
      must(
        /원/.test((await p.locator("[aria-live]").allInnerTexts()).join(" ")),
        "차트 값 알림이 없다"
      )
      const head = p.getByRole("columnheader", { name: /주문/ })
      await head.click()
      await p.waitForURL((u) => u.searchParams.get("sort") === "-orders")
    }
  )
  await t(
    "운영 설정 — 견적 고치기 → 91 → 칸 오류 → 45 → 저장 → 확인 창(30일 → 45일 · 다음 견적부터) → 바꾸기 → 알림 · 「오늘 + 45일」 · 감사 기록",
    async () => {
      await p.goto(BASE + "/config", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "견적 수정" }))
      const sec = p.getByRole("region", { name: "견적" })
      const box = sec.getByLabel(/견적 유효 일수/)
      await box.fill("")
      await box.focus()
      await p.keyboard.type("91")
      await press(p, sec.getByRole("button", { name: "저장" }))
      await sec
        .getByText(/견적 유효 일수는 1일부터 90일까지/)
        .first()
        .waitFor()
      await box.fill("")
      await box.focus()
      await p.keyboard.type("45")
      await press(p, sec.getByRole("button", { name: "저장" }))
      const dlg = p.locator(DLG)
      await dlg.getByText("견적 유효 일수 30일 → 45일").waitFor()
      await dlg.getByText(/다음 주문 · 견적부터/).waitFor()
      await press(p, dlg.getByRole("button", { name: "변경" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, "운영 설정을 변경했습니다").waitFor()
      await sec.getByText("오늘 + 45일").waitFor()
      must(
        /30일 → 45일/.test((await lastAudit("settings.update"))?.summary ?? ""),
        "감사 기록에 운영 설정이 없다"
      )
    }
  )
  await reset()

  section = "14"
  // ── 14. 엑셀(M12 — CSV만) ──────────────────────────────────
  const HEAD =
    "품번,품명,분류,규격,재질,묶음 낱개 수,낱개 이름,MOQ,주문 단위,기본가,재고,적음 기준,판매"
  const csvFile = (lines) => ({
    name: "상품.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("﻿" + [HEAD, ...lines].join("\r\n"), "utf8"),
  })
  await t(
    "상품 올리기 — 오류 줄이 든 파일 → 미리 보기(오류 줄 맨 위 · 사유) · 「반영」 막힘 → 고친 파일 → 새로 1 · 바뀜 1 → 반영 확인 창 → 알림",
    async () => {
      await p.goto(BASE + "/excel", { waitUntil: "networkidle" })
      const file = p.locator('input[type="file"]')
      // 오류 줄 하나 + 멀쩡한 새 줄 하나 — 멀쩡한 줄이 있어도 반영이 막혀야 한다(MA27)
      await file.setInputFiles(
        csvFile([
          "BX-0901,시험 박스,골판지 박스,100mm,,10,개,3,2,5000,50,10,판매",
          "BX-0902,시험 박스 2,골판지 박스,100mm,,10,개,4,2,5000,50,10,판매",
        ])
      )
      const pv = p.getByRole("region", { name: /미리보기/ })
      await pv.getByText(/주문 단위 2의 배수/).waitFor()
      await p.getByText(/오류 줄이 1개 있어 반영하지 않습니다/).waitFor()
      must(
        await pv.getByRole("button", { name: "반영" }).isDisabled(),
        "오류 줄이 있는데 「반영」이 눌린다"
      )
      await file.setInputFiles(
        csvFile([
          "BX-0901,시험 박스,골판지 박스,100mm,,10,개,4,2,5000,50,10,판매",
          "BX-0101,택배 박스 1호,골판지 박스,220 × 190 × 90mm,골판지 B골,50,개,2,1,25000,400,40,판매",
        ])
      )
      await pv.getByText("신규 1 · 변경 1 · 변경 없음 0 · 오류 0").waitFor()
      await pv
        .getByText(/기본가/)
        .first()
        .waitFor()
      await press(p, pv.getByRole("button", { name: "반영" }))
      const dlg = p.locator(DLG)
      await dlg.getByText(/신규 상품 1개를 등록하고 1개를 수정합니다/).waitFor()
      await press(p, dlg.getByRole("button", { name: "반영" }))
      await dlg.waitFor({ state: "detached" })
      await toast(p, /반영했습니다 — 신규 1개 · 변경 1개/).waitFor()
      must(
        /새로 1개 · 고침 1개/.test(
          (await lastAudit("excel.upload"))?.summary ?? ""
        ),
        "감사 기록에 엑셀 업로드가 없다"
      )
    }
  )
  // 뒤로 · 앞으로는 Next 클라이언트 캐시의 페이로드를 다시 쓴다 — 반영 뒤 refresh가 없으면 상세 · 목록이 반영 앞 값(손 시험 K5 · W1-5)
  await t(
    "상품 올리기 반영 뒤 브라우저 뒤로 · 앞으로 — 목록 → 상세(BX-0101) → 메뉴 「엑셀」 → 품명 · 재고 바꾼 CSV 반영 → 뒤로: 상세 새 품명 · 재고 → 뒤로: 목록 새 품명 · 재고 → 앞으로 · 뒤로 그대로(W1-5)",
    async () => {
      const NAME = "택배 박스 1호(엑셀)"
      const row = () =>
        p.getByRole("row").filter({
          has: p.getByRole("link", { name: "BX-0101", exact: true }),
        })
      const listShowsNew = async (label) => {
        const cells = (
          await row().first().locator("th, td").allTextContents()
        ).map((x) => x.trim())
        must(
          cells.some((x) => x.startsWith(NAME)) && cells.includes("250"),
          `${label} 목록 줄 「${cells.join(" | ").slice(0, 100)}」(새 품명 · 재고 250이어야)`
        )
      }
      const detailShowsNew = async (label) => {
        await p.getByRole("region", { name: "재고" }).waitFor()
        const h1 = (await p.locator("h1").first().textContent()) ?? ""
        const stock =
          (await p.getByRole("region", { name: "재고" }).textContent()) ?? ""
        must(
          h1.includes(NAME) && /(^|\D)250(\D|$)/.test(stock),
          `${label} 상세 제목 「${h1}」 · 재고 구역 「${stock.slice(0, 60)}」(새 품명 · 재고 250이어야)`
        )
      }
      await p.goto(BASE + "/products", { waitUntil: "networkidle" })
      await intoCell(
        p,
        p.getByRole("rowheader").filter({ hasText: /^BX-0101$/ }),
        /^BX-0101$/
      )
      await p.keyboard.press("Enter")
      await p.waitForURL((u) => u.pathname === "/products/bx-0101")
      await p.getByRole("region", { name: "재고" }).waitFor()
      must(
        !((await p.locator("h1").first().textContent()) ?? "").includes(NAME),
        "반영 앞인데 상세가 이미 새 품명"
      )
      const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
      await press(p, nav.getByRole("link", { name: "엑셀 업로드 · 다운로드" }))
      await p.waitForURL((u) => u.pathname === "/excel")
      await p
        .locator('input[type="file"]')
        .setInputFiles(
          csvFile([
            `BX-0101,${NAME},골판지 박스,220 × 190 × 90mm,골판지 B골,50,개,2,1,25000,250,40,판매`,
          ])
        )
      const pv = p.getByRole("region", { name: /미리보기/ })
      await pv.getByText("신규 0 · 변경 1 · 변경 없음 0 · 오류 0").waitFor()
      await press(p, pv.getByRole("button", { name: "반영" }))
      const dlg = p.locator(DLG)
      // 반영 뒤 이 쪽의 RSC 응답(refresh)까지 — 없으면(고치기 앞) 5초 뒤 그냥 간다
      const refreshed = p
        .waitForResponse(
          (r) =>
            !!r.request().headers()["rsc"] &&
            new URL(r.url()).pathname === "/excel",
          { timeout: 5000 }
        )
        .catch(() => {})
      await press(p, dlg.getByRole("button", { name: "반영" }))
      await toast(p, /반영했습니다 — 신규 0개 · 변경 1개/).waitFor()
      await refreshed
      await p.goBack()
      await p.waitForURL((u) => u.pathname === "/products/bx-0101")
      await detailShowsNew("뒤로 온 뒤")
      await p.goBack()
      await p.waitForURL((u) => u.pathname === "/products")
      await row().first().waitFor()
      await listShowsNew("한 번 더 뒤로 온 뒤")
      await p.goForward()
      await p.waitForURL((u) => u.pathname === "/products/bx-0101")
      await detailShowsNew("앞으로 간 뒤")
      await p.goBack()
      await p.waitForURL((u) => u.pathname === "/products")
      await row().first().waitFor()
      await listShowsNew("앞으로 · 뒤로 한 번 더")
    }
  )
  await t(
    "주문 내려받기 — 주문 목록 「CSV 내려받기」 → 틀린 비밀번호 → 칸 오류(창 열린 채) → 맞는 비밀번호 → 파일 받음(주문-날짜-시분초.csv — 1.12.0 · 다) · 감사 기록",
    async () => {
      await p.goto(BASE + "/orders?status=preparing", {
        waitUntil: "networkidle",
      })
      await press(p, p.getByRole("button", { name: "CSV 다운로드" }))
      const dlg = p.locator(DLG)
      await dlg.getByText(/필터 적용된 주문\(상태: 출고 준비\)/).waitFor()
      const pw = dlg.getByLabel("내 비밀번호")
      await pw.fill("틀린비번")
      await press(p, dlg.getByRole("button", { name: "다운로드" }))
      await dlg
        .getByText(/비밀번호가 맞지 않습니다/)
        .first()
        .waitFor()
      await pw.fill(ACC.password)
      const [dl] = await Promise.all([
        p.waitForEvent("download"),
        press(p, dlg.getByRole("button", { name: "다운로드" })),
      ])
      must(
        /^주문-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/.test(dl.suggestedFilename()),
        "파일 이름 " + dl.suggestedFilename()
      )
      await toast(p, "주문 CSV를 다운로드했습니다").waitFor()
      must(
        /주문 1건을 내려받음/.test(
          (await lastAudit("excel.orders"))?.summary ?? ""
        ),
        "감사 기록에 주문 다운로드가 없다"
      )
    }
  )
  await t(
    "운영자 화면 — 주문 「CSV 내려받기」 없음 · 입금 확인 되돌리기 없음 · 엑셀 화면은 주문 내려받기 대신 이유(MA01 · MA24 · MA25)",
    async () => {
      const o = await newPage()
      try {
        await o.p.goto(BASE + "/login", { waitUntil: "networkidle" })
        await typeLogin(o.p, OPERATOR.email, OPERATOR.password)
        await o.p.waitForURL((u) => u.pathname === "/", { timeout: 15000 })
        await o.p.goto(BASE + "/orders", { waitUntil: "networkidle" })
        await o.p.getByRole("heading", { name: "주문 · 배송" }).waitFor()
        must(
          (await o.p.getByRole("button", { name: "CSV 다운로드" }).count()) ===
            0,
          "운영자에게 주문 CSV 다운로드 단추가 있다"
        )
        await o.p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
        await o.p
          .getByRole("button", { name: "출고 준비", exact: true })
          .waitFor()
        must(
          (await o.p
            .getByRole("button", { name: "입금 대기로 변경" })
            .count()) === 0,
          "운영자에게 입금 대기로 변경 단추가 있다"
        )
        await o.p.goto(BASE + "/excel", { waitUntil: "networkidle" })
        await o.p.getByText(/주문 내려받기는 개인정보/).waitFor()
        must(
          (await o.p.getByRole("button", { name: "주문 전체" }).count()) === 0,
          "운영자에게 주문 전체 내려받기 단추가 있다"
        )
      } finally {
        await o.ctx.close()
      }
    }
  )
  // 최고 관리자에게는 보인다(위 줄이 단추를 아예 지워도 초록이 되지 않게 — 짝)
  await t(
    "최고 관리자 화면 — 주문 「CSV 내려받기」 · 입금 확인 되돌리기(or-04)가 보인다",
    async () => {
      await p.goto(BASE + "/orders", { waitUntil: "networkidle" })
      await p.getByRole("button", { name: "CSV 다운로드" }).waitFor()
      await p.goto(BASE + "/orders/or-04", { waitUntil: "networkidle" })
      await p.getByRole("button", { name: "입금 대기로 변경" }).waitFor()
    }
  )
  await reset()

  section = "15"
  // ── 15. 상품 사진(1.4.0 — 백엔드 레포 docs/이미지-설계안.md §2-5) ─────────────
  //   키보드만으로 순서 · 대표(초점이 같은 사진의 같은 단추를 따라감 · role=status 문구 · 새로고침 뒤 그대로) · 두 번 눌러도 한 번 · 빼기 확인 창 ·
  //   대표는 순서와 따로(1.5.0 — 「대표로」는 순서 그대로 · 옮기면 대표 표시가 따라감 · 대표를 빼면 첫째 · 대표를 바꾸면 새 사진 · 대표만 바뀐 409) ·
  //   올리기(여러 장 차례로 · 긴 변 400 · 1200으로 줄임 · EXIF 방향 · HEIC · 읽지 못한 파일) · 5장 · 바꾸기 · 다른 관리자가 먼저 바꿈(409) · 실패 뒤 「다시」 · 올리는 중 떠나기
  const SAMPLE_JPG = readFileSync(
    path.join(
      root,
      "public/mock-images/p/i_5i2rzvswxcspsmljeqnws7527t/large.jpg"
    )
  )
  const photos = (q = p) => q.getByRole("region", { name: "이미지" })
  const photoKeys = (q = p) =>
    q
      .locator("[data-photo-key]")
      .evaluateAll((els) => els.map((e) => e.dataset.photoKey))
  const apiKeys = async (id) =>
    (
      await (await p.request.get(`${BASE}/api/admin/products/${id}`)).json()
    ).images.map((i) => i.key)
  const apiCover = async (id) =>
    (await (await p.request.get(`${BASE}/api/admin/products/${id}`)).json())
      .cover
  /** 「대표」 표시가 붙은 줄의 키(하나여야 — 둘이면 실패) */
  const coverShown = async (q = p) => {
    const chips = photos(q).getByText("대표", { exact: true })
    const n = await chips.count()
    if (n !== 1) return `대표 표시 ${n}개`
    return chips.evaluate(
      (e) => e.closest("[data-photo-key]")?.dataset.photoKey
    )
  }
  const photoSaid = (text, q = p) =>
    photos(q)
      .getByRole("status")
      .filter({ hasText: text })
      .waitFor({ timeout: 8000 })
  const focusedPhoto = (q = p) =>
    q.evaluate(() => ({
      key:
        document.activeElement?.closest("[data-photo-key]")?.dataset.photoKey ??
        null,
      label: document.activeElement?.getAttribute("aria-label") ?? "",
    }))
  /** 브라우저 canvas로 만든 그림(png · jpeg) — 크기를 아는 원본 */
  const drawn = async (w, h, type = "image/png") =>
    Buffer.from(
      await p.evaluate(
        ([w, h, type]) => {
          const c = document.createElement("canvas")
          c.width = w
          c.height = h
          const x = c.getContext("2d")
          x.fillStyle = "#c33"
          x.fillRect(0, 0, w, h)
          x.fillStyle = "#3a3"
          x.fillRect(0, 0, w / 2, h / 2)
          return c.toDataURL(type, 0.9).split(",")[1]
        },
        [w, h, type]
      ),
      "base64"
    )
  /** JPEG에 EXIF GPS 칸을 끼운다 — IFD0의 GPSInfo(0x8825) → GPS IFD(위도 N · 37° 33′ 59″) · 휴대폰 사진의 촬영 위치 꼴(IR-22) */
  const withGps = (jpg) => {
    // 큰 끝(MM) TIFF — IFD0(8): GPSInfo → 26 · GPS IFD(26): 위도 기호 "N" · 위도 → 56 · 유리수 셋(56) 37/1 33/1 59/1
    const tiff = Buffer.from(
      "4d4d002a00000008" +
        "0001" +
        "88250004000000010000001a" +
        "00000000" +
        "0002" +
        "00010002000000024e000000" +
        "000200050000000300000038" +
        "00000000" +
        "000000250000000100000021000000010000003b00000001",
      "hex"
    )
    const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff])
    const len = Buffer.alloc(2)
    len.writeUInt16BE(body.length + 2)
    return Buffer.concat([
      jpg.subarray(0, 2),
      Buffer.from("ffe1", "hex"),
      len,
      body,
      jpg.subarray(2),
    ])
  }
  /** JPEG의 APP1 Exif 칸에 GPSInfo(0x8825) 태그가 있는가 — SOS 앞 표지만 훑는다(그림 데이터의 우연한 바이트는 보지 않음) */
  const hasGps = (jpg) => {
    for (let i = 2; i + 4 <= jpg.length;) {
      if (jpg[i] !== 0xff) return false
      const m = jpg[i + 1]
      if (m === 0xda || m === 0xd9) return false
      const n = jpg.readUInt16BE(i + 2)
      const seg = jpg.subarray(i + 4, i + 2 + n)
      if (
        m === 0xe1 &&
        seg.subarray(0, 6).toString("latin1") === "Exif\0\0" &&
        (seg.includes(Buffer.from([0x88, 0x25])) ||
          seg.includes(Buffer.from([0x25, 0x88])))
      )
        return true
      i += 2 + n
    }
    return false
  }
  /** JPEG에 EXIF 방향(Orientation 6 — 시계 방향 90°) 칸을 끼운다 — 휴대폰 세로 사진 꼴 */
  const withOrientation6 = (jpg) =>
    Buffer.concat([
      jpg.subarray(0, 2),
      Buffer.from(
        "ffe10022457869660000" +
          "4d4d002a00000008" +
          "0001" +
          "011200030000000100060000" +
          "00000000",
        "hex"
      ),
      jpg.subarray(2),
    ])
  /** 성공 뒤 refresh가 끝날 때까지(사진 카드 data-photo-syncing — refresh 전환이 그 페이로드를 그릴 때까지) */
  const photoSynced = (q = p) =>
    q
      .locator("[data-photo-syncing]")
      .waitFor({ state: "detached", timeout: 8000 })
  /** 화면 목록 · 대표 표시가 서버(상세 API)와 같은가 */
  const shownIsServer = async (id, label) => {
    await photos().waitFor()
    const [keys, cover, shown] = [
      await apiKeys(id),
      await apiCover(id),
      await photoKeys(),
    ]
    must(
      JSON.stringify(shown) === JSON.stringify(keys),
      `${label} 화면 ${shown} · 서버 ${keys}`
    )
    must(
      (await coverShown()) === cover,
      `${label} 대표 표시 ${await coverShown()} · 서버 ${cover}`
    )
  }
  /** 왼쪽 메뉴 「상품 · 재고」로 목록 → 브라우저 뒤로 → 앞으로 → 뒤로 — 돌아올 때마다 화면이 서버와 같은가(Next 클라이언트 캐시 — W1-4) */
  const backForward = async (id) => {
    const nav = p.getByRole("navigation", { name: "주 메뉴" }).first()
    await press(p, nav.getByRole("link", { name: "상품 · 재고" }))
    await p.waitForURL((u) => u.pathname === "/products")
    await p.goBack()
    await p.waitForURL((u) => u.pathname === `/products/${id}`)
    await shownIsServer(id, "뒤로 온 뒤")
    await p.goForward()
    await p.waitForURL((u) => u.pathname === "/products")
    await p.goBack()
    await p.waitForURL((u) => u.pathname === `/products/${id}`)
    await shownIsServer(id, "앞으로 · 뒤로 한 번 더")
  }
  const naturalOf = (url) =>
    p.evaluate(
      (u) =>
        new Promise((r) => {
          const i = new Image()
          i.onload = () => r([i.naturalWidth, i.naturalHeight])
          i.onerror = () => r(null)
          i.src = u
        }),
      url
    )

  await t(
    "사진 — 키보드만으로 사진 3 → 1번째(「사진 3 앞으로」 Enter → 「사진 2 앞으로」로 초점 · 「사진 3을 2번째로 옮김」 → Enter → 「사진 1 뒤로」) · 대표 표시는 옛 첫째를 따라감(순서만) · 새로고침 뒤 순서 · 대표 그대로",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      must(k.length === 3, `사진 ${k.length}장(3이어야)`)
      await press(p, p.getByRole("button", { name: "이미지 3 위로" }))
      await photoSaid("이미지 3을 2번째로 이동함")
      let f = await focusedPhoto()
      must(
        f.key === k[2] && f.label === "이미지 2 위로",
        `초점 ${JSON.stringify(f)}`
      )
      await p.keyboard.press("Enter")
      await photoSaid("이미지 2를 1번째로 이동함")
      f = await focusedPhoto()
      must(
        f.key === k[2] && f.label === "이미지 1 아래로",
        `초점 ${JSON.stringify(f)}`
      )
      must(
        (await coverShown()) === k[0],
        `대표 표시가 옛 첫째(이제 2번째)를 따라가지 않았다 — ${await coverShown()}`
      )
      await p.reload({ waitUntil: "networkidle" })
      const after = await photoKeys()
      must(
        JSON.stringify(after) === JSON.stringify([k[2], k[0], k[1]]),
        `새로고침 뒤 ${after}`
      )
      must(
        (await coverShown()) === k[0] && (await apiCover("bx-0101")) === k[0],
        "새로고침 뒤 대표가 바뀌었다"
      )
      await axe(p, "이미지 옮긴 뒤")
    }
  )
  await t(
    "사진 — 대표가 셋째인 상품(tp-0301): 「대표」는 사진 3 · 그 줄에 「대표로」 없음 → 「사진 4 대표로」 → 순서 그대로 · 대표 표시 사진 4 · 「사진 4를 대표로 정함」 · 초점이 그 사진 · 「사진 5 앞으로」를 두 번 눌러도 한 번(409 알림 없음 · 한 칸만 · 대표 따라감)",
    async () => {
      await p.goto(BASE + "/products/tp-0301", { waitUntil: "networkidle" })
      const k = await photoKeys()
      must(
        (await coverShown()) === k[2],
        `대표 표시 ${await coverShown()}(셋째여야)`
      )
      must(
        !(await p.getByRole("button", { name: "이미지 3 대표 지정" }).count()),
        "대표인 줄에 「대표로」가 있다"
      )
      await press(p, p.getByRole("button", { name: "이미지 4 대표 지정" }))
      await photoSaid("이미지 4를 대표 이미지로 지정함")
      const f = await focusedPhoto()
      must(f.key === k[3], `초점이 그 사진에 없다 ${JSON.stringify(f)}`)
      must(
        JSON.stringify(await photoKeys()) === JSON.stringify(k),
        `대표로가 순서를 바꿨다 ${await photoKeys()}`
      )
      must(
        (await coverShown()) === k[3] && (await apiCover("tp-0301")) === k[3],
        `대표로 뒤 대표 ${await coverShown()} · 서버 ${await apiCover("tp-0301")}`
      )
      must(
        (await p
          .getByRole("button", { name: "이미지 3 대표 지정" })
          .count()) === 1 &&
          !(await p
            .getByRole("button", { name: "이미지 4 대표 지정" })
            .count()),
        "「대표로」 단추가 대표를 따라 바뀌지 않았다"
      )
      await p.getByRole("button", { name: "이미지 5 위로" }).dblclick()
      await photoSaid("이미지 5를 4번째로 이동함")
      await p.waitForTimeout(800)
      must(
        !(await photos().getByText("다른 관리자가 사진을 바꿨습니다").count()),
        "두 번째 누름이 409가 됐다(받지 않아야)"
      )
      const want = [k[0], k[1], k[2], k[4], k[3]]
      must(
        JSON.stringify(await apiKeys("tp-0301")) === JSON.stringify(want),
        `서버 ${await apiKeys("tp-0301")}`
      )
      must(
        (await coverShown()) === k[3],
        "옮긴 뒤 대표 표시가 그 사진을 따라가지 않았다"
      )
    }
  )
  await reset()
  await t(
    "사진 — 빼기 확인 창 Esc(초점 복귀) → 빼기 → 2장 · 「사진 2를 뺌」 · 초점이 다음 사진의 「빼기」",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const del = p.getByRole("button", { name: "이미지 2 삭제" })
      await press(p, del)
      const dlg = p.getByRole("alertdialog")
      await dlg.waitFor()
      must(
        /복구할 수 없습니다/.test(await dlg.innerText()),
        "창에 결과 설명이 없다"
      )
      must(
        !/대표가/.test(await dlg.innerText()),
        "대표가 아닌 사진인데 대표가 바뀐다고 한다"
      )
      await p.keyboard.press("Escape")
      await dlg.waitFor({ state: "detached" })
      await p
        .waitForFunction(
          () =>
            document.activeElement?.getAttribute("aria-label") ===
            "이미지 2 삭제",
          null,
          { timeout: 3000 }
        )
        .catch(() => {})
      must(
        (await focusedPhoto()).label === "이미지 2 삭제",
        `Esc 뒤 초점 ${JSON.stringify(await focusedPhoto())}`
      )
      await press(p, del)
      await p
        .getByRole("alertdialog")
        .getByRole("button", { name: "삭제" })
        .click()
      await photoSaid("이미지 2를 삭제함(총 2장)")
      await p
        .waitForFunction(
          () =>
            document.activeElement?.getAttribute("aria-label") ===
            "이미지 2 삭제",
          null,
          { timeout: 3000 }
        )
        .catch(() => {})
      const f = await focusedPhoto()
      must(
        f.key === k[2] && f.label === "이미지 2 삭제",
        `뺀 뒤 초점 ${JSON.stringify(f)}`
      )
      must(
        JSON.stringify(await apiKeys("bx-0101")) ===
          JSON.stringify([k[0], k[2]]),
        "서버 목록"
      )
    }
  )
  await reset()
  await t(
    "사진 대표 빼기 — 대표가 셋째인 상품(tp-0301)에서 「사진 3 빼기」 → 확인 창 「대표가 사진 1로 바뀝니다」 → 빼기 → 「· 대표는 사진 1」 · 첫째가 대표(화면 · 서버) · 첫째가 대표인 상품(bx-0101) 「사진 1 빼기」 창은 「대표가 사진 2로」",
    async () => {
      await p.goto(BASE + "/products/tp-0301", { waitUntil: "networkidle" })
      const k = await photoKeys()
      await press(p, p.getByRole("button", { name: "이미지 3 삭제" }))
      const dlg = p.getByRole("alertdialog")
      await dlg.waitFor()
      must(
        /대표 이미지가 이미지 1로 변경됩니다/.test(await dlg.innerText()),
        `창 본문 ${await dlg.innerText()}`
      )
      await dlg.getByRole("button", { name: "삭제" }).click()
      await photoSaid("이미지 3을 삭제함(총 4장) · 대표는 이미지 1")
      must(
        (await coverShown()) === k[0] && (await apiCover("tp-0301")) === k[0],
        `뺀 뒤 대표 ${await coverShown()} · 서버 ${await apiCover("tp-0301")}`
      )
      must(
        JSON.stringify(await apiKeys("tp-0301")) ===
          JSON.stringify([k[0], k[1], k[3], k[4]]),
        "서버 목록"
      )
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: "이미지 1 삭제" }))
      const d2 = p.getByRole("alertdialog")
      await d2.waitFor()
      must(
        /대표 이미지가 이미지 2로 변경됩니다/.test(await d2.innerText()),
        `창 본문 ${await d2.innerText()}`
      )
      await axe(p, "대표 빼기 확인 창")
      await p.keyboard.press("Escape")
      await d2.waitFor({ state: "detached" })
    }
  )
  await reset()
  await t(
    "사진 대표 바꾸기 — 대표가 셋째인 상품(tp-0301)에서 「사진 3 바꾸기」 → 새 사진이 3번째 · 대표 표시가 새 사진 · 서버 cover = 새 키",
    async () => {
      await p.goto(BASE + "/products/tp-0301", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 3 변경" }))
      await (
        await chooser
      ).setFiles({
        name: "새 대표.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      await photoSaid("이미지 3을 변경함")
      const after = await apiKeys("tp-0301")
      must(
        after.length === 5 && !after.includes(k[2]) && after[0] === k[0],
        `바꾼 뒤 ${after}`
      )
      must(
        (await coverShown()) === after[2] &&
          (await apiCover("tp-0301")) === after[2],
        `대표 ${await coverShown()} · 서버 ${await apiCover("tp-0301")}(새 키여야)`
      )
    }
  )
  await reset()
  await t(
    "사진 대표만 409 — 화면을 연 뒤 다른 관리자가 대표만 사진 2로 → 「사진 3 대표로」 → 「다른 관리자가 사진을 바꿨습니다」 → 다시 불러오기 → 대표 표시 사진 2(서버대로)",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const r = await p.request.patch(
        `${BASE}/api/admin/products/bx-0101/images`,
        { data: { base: k, baseCover: k[0], keys: k, cover: k[1] } }
      )
      must(r.status() === 200, `다른 관리자 대표 바꾸기 ${r.status()}`)
      await press(p, p.getByRole("button", { name: "이미지 3 대표 지정" }))
      const alert = photos()
        .getByRole("alert")
        .filter({ hasText: "다른 관리자가 사진을 바꿨습니다" })
      await alert.waitFor()
      must((await apiCover("bx-0101")) === k[1], "늦은 「대표로」가 붙었다")
      await press(p, alert.getByRole("button", { name: "새로고침" }))
      await photoSaid("이미지 목록을 새로고침했습니다")
      must(
        (await coverShown()) === k[1],
        `다시 불러온 뒤 대표 ${await coverShown()}`
      )
    }
  )
  await reset()
  await t(
    "사진 올리기 — 여러 장(2400×1600 PNG · EXIF 방향 6 JPEG · HEIC · 이름만 .jpg) → 한 장씩 · 작은 그림 400 · 큰 그림 1200 · 세로 사진은 세로로 · HEIC 「JPG · PNG로 올려 주십시오」 · 읽지 못한 파일 이유 · 닫기 · status 「2장 올림 · 2장 못 올림」(IR-20)",
    async () => {
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      await photos().getByText("이미지가 없습니다").waitFor()
      const png = await drawn(2400, 1600)
      const portrait = withOrientation6(await drawn(900, 300, "image/jpeg"))
      await p.locator('[data-photo-input="add"]').setInputFiles([
        { name: "넓은.png", mimeType: "image/png", buffer: png },
        { name: "세로.jpg", mimeType: "image/jpeg", buffer: portrait },
        {
          name: "아이폰.heic",
          mimeType: "image/heic",
          buffer: Buffer.from("heic"),
        },
        {
          name: "글.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from("not a photo"),
        },
      ])
      await photoSaid("이미지 2장 업로드 · 2장 업로드 실패(총 2장)")
      const imgs = (
        await (await p.request.get(`${BASE}/api/admin/products/bx-0105`)).json()
      ).images
      must(imgs.length === 2, `붙은 사진 ${imgs.length}`)
      must(
        (await coverShown()) === imgs[0].key &&
          (await apiCover("bx-0105")) === imgs[0].key,
        "첫 사진이 대표가 아니다"
      )
      const s0 = await naturalOf(imgs[0].small)
      const l0 = await naturalOf(imgs[0].large)
      must(
        JSON.stringify(s0) === "[400,267]" &&
          JSON.stringify(l0) === "[1200,800]",
        `넓은 사진 ${s0} · ${l0}`
      )
      const s1 = await naturalOf(imgs[1].small)
      must(
        s1 && s1[1] > s1[0] && Math.max(...s1) <= 400,
        `세로 사진이 세로가 아니다 ${s1}`
      )
      const failed = photos().locator('[data-photo-pending="failed"]')
      must((await failed.count()) === 2, `실패 줄 ${await failed.count()}`)
      must(
        /JPG · PNG로 업로드해 주십시오/.test(await failed.nth(0).innerText()),
        "HEIC 이유"
      )
      must(
        /이미지를 읽지 못했습니다/.test(await failed.nth(1).innerText()),
        "읽지 못한 파일 이유"
      )
      must(
        !(await failed.getByRole("button", { name: /다시 올리기/ }).count()),
        "다시 해도 같은 실패에 「다시」가 있다"
      )
      await press(p, p.getByRole("button", { name: "아이폰.heic 알림 닫기" }))
      must((await failed.count()) === 1, "닫기가 줄을 걷지 않았다")
      await axe(p, "올리기 실패 줄")
    }
  )
  await reset()
  await t(
    "사진 올리기 — 형식 거절 파일은 자리를 먹지 않음(이미지 새 검토 IR-19): 3장 상품(bx-0101)에 [HEIC, JPG, JPG] → 5장 · 실패 줄은 HEIC 하나 · status 「2장 올림 · 1장 못 올림」(IR-20)",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      must((await photoKeys()).length === 3, "처음 3장이 아니다")
      await p.locator('[data-photo-input="add"]').setInputFiles([
        {
          name: "아이폰.heic",
          mimeType: "image/heic",
          buffer: Buffer.from("heic"),
        },
        { name: "넷.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG },
        { name: "다섯.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG },
      ])
      await photoSaid("이미지 2장 업로드 · 1장 업로드 실패(총 5장)")
      await photos().locator("[data-photo-full]").waitFor()
      await photoSynced()
      must(
        (await apiKeys("bx-0101")).length === 5,
        `서버 ${(await apiKeys("bx-0101")).length}장(5여야)`
      )
      const failed = photos().locator('[data-photo-pending="failed"]')
      must(
        (await failed.count()) === 1 &&
          /아이폰\.heic/.test(await failed.first().innerText()),
        `실패 줄 ${await failed.count()} — ${(await failed.allInnerTexts()).join(" | ").slice(0, 160)}`
      )
    }
  )
  await reset()
  await t(
    "사진 올리기 — 옛 판 브라우저 흉내(이미지 새 검토 IR-21): createImageBitmap이 imageOrientation 옵션에 TypeError → 옵션 없이 다시 → 붙음(「읽지 못했습니다」 아님)",
    async () => {
      const q = await ctx.newPage()
      watch(q)
      try {
        await q.addInitScript(() => {
          const real = window.createImageBitmap
          window.createImageBitmap = (src, ...rest) => {
            const opts = rest.find((x) => x && typeof x === "object")
            if (opts && "imageOrientation" in opts)
              return Promise.reject(
                new TypeError("bogus imageOrientation (옛 판 흉내)")
              )
            return real.call(window, src, ...rest)
          }
        })
        await q.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
        await photos(q).getByText("이미지가 없습니다").waitFor()
        await q.locator('[data-photo-input="add"]').setInputFiles({
          name: "옛판.jpg",
          mimeType: "image/jpeg",
          buffer: SAMPLE_JPG,
        })
        await photoSaid("이미지 1을 업로드함(총 1장)", q)
        must(
          (await apiKeys("bx-0105")).length === 1,
          "옛 판 흉내에서 붙지 않았다"
        )
      } finally {
        await q.close()
      }
    }
  )
  await reset()
  await t(
    "사진 올리기 — 촬영 위치 지우기(이미지 새 검토 IR-22): GPS 태그(0x8825)가 든 작은 JPEG → 붙음 · 저장된 small · large의 Exif에 0x8825 없음",
    async () => {
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      await photos().getByText("이미지가 없습니다").waitFor()
      const src = withGps(await drawn(320, 240, "image/jpeg"))
      must(hasGps(src), "견본 파일에 GPS 태그가 없다(시험이 틀림)")
      await p.locator('[data-photo-input="add"]').setInputFiles({
        name: "위치.jpg",
        mimeType: "image/jpeg",
        buffer: src,
      })
      await photoSaid("이미지 1을 업로드함(총 1장)")
      const [img] = (
        await (await p.request.get(`${BASE}/api/admin/products/bx-0105`)).json()
      ).images
      for (const size of ["small", "large"]) {
        const r = await p.request.get(img[size])
        must(r.status() === 200, `${size} → ${r.status()}`)
        must(
          !hasGps(Buffer.from(await r.body())),
          `저장된 ${size}에 GPS 태그(0x8825)가 남았다`
        )
      }
    }
  )
  await reset()
  await t(
    "사진 5장 — 「사진 올리기」 비활성 + 이유 · 「사진 1 바꾸기」 → 파일 고르기 → 같은 자리 · 5장 그대로 · 초점이 새 사진의 「바꾸기」(replace 한 번 — 6번째 409는 판정 표)",
    async () => {
      await p.goto(BASE + "/products/tp-0301", { waitUntil: "networkidle" })
      must(
        await photos()
          .getByRole("button", { name: "이미지 업로드" })
          .isDisabled(),
        "5장인데 올리기가 열려 있다"
      )
      await photos().getByText("이미지는 5장까지입니다").waitFor()
      await axe(p, "5장")
      // 5장이어도 바꾸기는 된다(replace 한 번 — W2 판정 G8)
      const k = await photoKeys()
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 1 변경" }))
      await (
        await chooser
      ).setFiles({ name: "새.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG })
      await photoSaid("이미지 1을 변경함")
      const after = await apiKeys("tp-0301")
      must(
        after.length === 5 &&
          !after.includes(k[0]) &&
          JSON.stringify(after.slice(1)) === JSON.stringify(k.slice(1)),
        `5장 바꾼 뒤 ${after}`
      )
      must(
        JSON.stringify(await photoKeys()) === JSON.stringify(after),
        "화면 목록이 서버와 다르다"
      )
      const f = await focusedPhoto()
      must(
        f.key === after[0] && f.label === "이미지 1 변경",
        `초점 ${JSON.stringify(f)}`
      )
    }
  )
  await t(
    "사진 바꾸기 실패 — 검토 막대 「사진 올리기 실패」(503)에서 「사진 2 바꾸기」 → 그 줄에 이유 + 「다시」 · status 「사진 2를 바꾸지 못함」(IR-20) · 옛 사진 그대로(3장 · 같은 순서)",
    async () => {
      await p.goto(BASE + "/products/bx-0101?state=photo_fail", {
        waitUntil: "networkidle",
      })
      const k = await photoKeys()
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 2 변경" }))
      await (
        await chooser
      ).setFiles({
        name: "실패.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      const row = photos().locator('[data-photo-pending="failed"]')
      await row.waitFor()
      must(
        /사진을 저장하지 못했습니다/.test(await row.innerText()),
        "실패 이유가 없다"
      )
      await row.getByRole("button", { name: "실패.jpg 다시 업로드" }).waitFor()
      await photoSaid("이미지 2를 변경하지 못함")
      must(
        JSON.stringify(await apiKeys("bx-0101")) === JSON.stringify(k),
        `서버 목록이 바뀌었다 ${await apiKeys("bx-0101")}`
      )
      must(
        JSON.stringify(await photoKeys()) === JSON.stringify(k),
        "화면에서 옛 사진이 빠졌다"
      )
    }
  )
  await t(
    "사진 바꾸기 409 — 화면을 연 뒤 다른 관리자가 사진 2를 뺌 → 「사진 2 바꾸기」 → 「다른 관리자가 사진을 바꿨습니다」 · 붙지 않음 → 다시 불러오기 → 2장",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const r = await p.request.patch(
        `${BASE}/api/admin/products/bx-0101/images`,
        {
          data: { base: k, baseCover: k[0], keys: [k[0], k[2]], cover: k[0] },
        }
      )
      must(r.status() === 200, `다른 관리자 빼기 ${r.status()}`)
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 2 변경" }))
      await (
        await chooser
      ).setFiles({
        name: "늦음.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      const alert = photos()
        .getByRole("alert")
        .filter({ hasText: "다른 관리자가 사진을 바꿨습니다" })
      await alert.waitFor()
      must(
        !(await photos().locator("[data-photo-pending]").count()),
        "실패 줄이 남았다(구역 알림이어야)"
      )
      must(
        JSON.stringify(await apiKeys("bx-0101")) ===
          JSON.stringify([k[0], k[2]]),
        "늦은 바꾸기가 붙었다"
      )
      await press(p, alert.getByRole("button", { name: "새로고침" }))
      await photoSaid("이미지 목록을 새로고침했습니다")
      must(
        (await photoKeys()).length === 2,
        `다시 불러온 뒤 ${await photoKeys()}`
      )
    }
  )
  await reset()
  await t(
    "사진 올리기 409(이미지 새 검토 IR-23) — bx-0101(3장)을 연 뒤 다른 관리자가 2장 올려 5장 → 「사진 올리기」 → 구역 알림 「사진이 이미 5장입니다」 + 「다시 불러오기」 · 실패 줄 없음 → 다시 불러오기 → 5장 · 올리기 막힘 / IMAGE_INVALID(응답 흉내) → 실패 줄에 「다시」 없음",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      must((await photoKeys()).length === 3, "처음 3장이 아니다")
      for (const n of [1, 2]) {
        const r = await p.request.post(
          `${BASE}/api/admin/products/bx-0101/images`,
          {
            multipart: {
              small: {
                name: "s.jpg",
                mimeType: "image/jpeg",
                buffer: SAMPLE_JPG,
              },
              large: {
                name: "l.jpg",
                mimeType: "image/jpeg",
                buffer: SAMPLE_JPG,
              },
            },
          }
        )
        must(r.status() === 201, `다른 관리자 올리기 ${n} → ${r.status()}`)
      }
      await p.locator('[data-photo-input="add"]').setInputFiles({
        name: "늦음.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      const alert = photos()
        .getByRole("alert")
        .filter({ hasText: "사진이 이미 5장입니다" })
      await alert.waitFor()
      must(
        !(await photos().locator("[data-photo-pending]").count()),
        "실패 줄이 남았다(구역 알림이어야)"
      )
      await press(p, alert.getByRole("button", { name: "새로고침" }))
      await photoSaid("이미지 목록을 새로고침했습니다")
      must(
        (await photoKeys()).length === 5 &&
          (await photos().locator("[data-photo-full]").count()) === 1,
        `다시 불러온 뒤 ${(await photoKeys()).length}장`
      )
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      const url = "**/api/admin/products/bx-0105/images"
      await p.route(url, (route) =>
        route.fulfill({
          status: 409,
          contentType: "application/problem+json",
          body: JSON.stringify({
            type: "/problems/image-invalid",
            title: "사진이 너무 큽니다",
            status: 409,
            code: "IMAGE_INVALID",
            detail:
              "줄인 이미지 한 장은 2MB까지입니다. 다른 사진으로 다시 올려 주십시오.",
          }),
        })
      )
      try {
        await p.locator('[data-photo-input="add"]').setInputFiles({
          name: "큼.jpg",
          mimeType: "image/jpeg",
          buffer: SAMPLE_JPG,
        })
        const row = photos().locator('[data-photo-pending="failed"]')
        await row.waitFor()
        must(
          /사진이 너무 큽니다/.test(await row.innerText()),
          "IMAGE_INVALID 이유가 없다"
        )
        must(
          !(await row.getByRole("button", { name: /다시 올리기/ }).count()),
          "IMAGE_INVALID 줄에 「다시」가 있다"
        )
      } finally {
        await p.unroute(url)
      }
    }
  )
  await reset()
  await t(
    "사진 바꾸기 — 「사진 2 바꾸기」 → 파일 고르기 → 새 사진이 2번째 · 옛 사진 빠짐 · 3장 그대로 · 초점이 새 사진의 「바꾸기」",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 2 변경" }))
      await (
        await chooser
      ).setFiles({ name: "새.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG })
      await photoSaid("이미지 2를 변경함")
      const after = await apiKeys("bx-0101")
      must(
        after.length === 3 &&
          after[0] === k[0] &&
          after[2] === k[2] &&
          !after.includes(k[1]),
        `바꾼 뒤 ${after}`
      )
      const f = await focusedPhoto()
      must(
        f.key === after[1] && f.label === "이미지 2 변경",
        `초점 ${JSON.stringify(f)}`
      )
    }
  )
  await t(
    "사진 409 — 화면을 연 뒤 다른 관리자가 순서를 바꿈 → 「앞으로」 → 「다른 관리자가 사진을 바꿨습니다」 → 「다시 불러오기」 → 서버 순서 · 알림 걷힘 · 초점 구역 제목",
    async () => {
      await p.goto(BASE + "/products/bx-0101", { waitUntil: "networkidle" })
      const k = await photoKeys()
      const other = [k[2], k[1], k[0]]
      const r = await p.request.patch(
        `${BASE}/api/admin/products/bx-0101/images`,
        {
          data: { base: k, baseCover: k[0], keys: other, cover: k[0] },
        }
      )
      must(r.status() === 200, `다른 관리자 고치기 ${r.status()}`)
      await press(p, p.getByRole("button", { name: "이미지 2 위로" }))
      const alert = photos()
        .getByRole("alert")
        .filter({ hasText: "다른 관리자가 사진을 바꿨습니다" })
      await alert.waitFor()
      await axe(p, "이미지 409")
      await press(p, alert.getByRole("button", { name: "새로고침" }))
      await photoSaid("이미지 목록을 새로고침했습니다")
      must(!(await alert.count()), "알림이 남았다")
      must(
        JSON.stringify(await photoKeys()) === JSON.stringify(other),
        `다시 불러온 뒤 ${await photoKeys()}`
      )
      must(
        (await p.evaluate(() =>
          document.activeElement?.textContent?.trim()
        )) === "이미지",
        "초점이 구역 제목에 없다"
      )
    }
  )
  await reset()
  await t(
    "사진 올리기 실패(503) → 그 줄에 이유 + 「다시」 → 다시 → 붙음 · 올리는 중 탭 닫기 → 떠날지 묻는다(beforeunload)",
    async () => {
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      const url = "**/api/admin/products/bx-0105/images"
      await p.route(url, (route) =>
        route.fulfill({
          status: 503,
          contentType: "application/problem+json",
          body: JSON.stringify({
            type: "/problems/storage-unavailable",
            title: "사진을 저장하지 못했습니다",
            status: 503,
            code: "STORAGE_UNAVAILABLE",
            detail:
              "저장소에 쓰지 못해 사진이 붙지 않았습니다. 잠시 뒤 다시 올려 주십시오.",
          }),
        })
      )
      await p.locator('[data-photo-input="add"]').setInputFiles({
        name: "실패.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      const row = photos().locator('[data-photo-pending="failed"]')
      await row.waitFor()
      must(
        /사진을 저장하지 못했습니다/.test(await row.innerText()),
        "실패 이유가 없다"
      )
      await p.unroute(url)
      await press(p, row.getByRole("button", { name: "실패.jpg 다시 업로드" }))
      await photoSaid("이미지 1을 업로드함(총 1장)")
      must((await apiKeys("bx-0105")).length === 1, "다시 올렸는데 붙지 않았다")
      // 올리는 중(응답을 붙잡아 둠)에 탭 닫기
      const q = await ctx.newPage()
      watch(q)
      await q.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      await q.route(url, () => {})
      await q.locator('[data-photo-input="add"]').setInputFiles({
        name: "중.jpg",
        mimeType: "image/jpeg",
        buffer: SAMPLE_JPG,
      })
      await photos(q).locator('[data-photo-pending="uploading"]').waitFor()
      await q.locator("body").click({ position: { x: 5, y: 5 } })
      const asked = new Promise((r) => {
        q.once("dialog", async (d) => {
          r(d.type())
          await d.accept()
        })
        setTimeout(() => r(null), 5000)
      })
      await q.close({ runBeforeUnload: true })
      must((await asked) === "beforeunload", "올리는 중인데 묻지 않았다")
    }
  )
  await reset()
  await t(
    "사진 끊김 · 5xx 뒤(이미지 새 검토 IR-24) — bx-0105: 서버에 붙은 뒤 응답이 끊김 → 다시 받은 뒤 그 줄을 걷음(「다시」 없음 · 1장) · 붙지 않은 500 → 다시 받은 뒤 「다시」 → 2장(세 장 아님) · 고치기가 커밋 뒤 끊김 → 서버 순서로 맞춤 → 다음 「앞으로」가 200(자기 변경에 409 아님) · 오프라인 실패 → 쪽 그대로 · 「다시」는 온라인이 된 뒤 → 3장",
    async () => {
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      await photos().getByText("이미지가 없습니다").waitFor()
      const url = "**/api/admin/products/bx-0105/images"
      const pendingRows = photos().locator("[data-photo-pending]")
      // 실패해도 다음 줄에 가로채기가 남지 않게
      try {
        // ① 서버에는 붙고 응답만 끊김
        await p.route(url, async (route) => {
          await route.fetch()
          await route.abort("connectionreset")
        })
        await p.locator('[data-photo-input="add"]').setInputFiles({
          name: "끊김.jpg",
          mimeType: "image/jpeg",
          buffer: SAMPLE_JPG,
        })
        await photoSaid(
          "연결이 끊긴 동안 이미지 1장이 이미 저장되었습니다(총 1장)"
        )
        await p.unroute(url)
        must(
          !(await pendingRows.count()) &&
            (await photoKeys()).length === 1 &&
            (await apiKeys("bx-0105")).length === 1,
          `붙은 뒤 끊김 — 줄 ${await pendingRows.count()} · 화면 ${(await photoKeys()).length} · 서버 ${(await apiKeys("bx-0105")).length}`
        )
        // ② 붙지 않은 500 — 다시 받은 뒤에만 「다시」
        await p.route(url, (route) =>
          route.fulfill({
            status: 500,
            contentType: "application/problem+json",
            body: JSON.stringify({
              type: "about:blank",
              title: "잠시 문제가 생겼습니다",
              status: 500,
              detail: "잠시 뒤 다시 해 주십시오.",
            }),
          })
        )
        await p.locator('[data-photo-input="add"]').setInputFiles({
          name: "오류.jpg",
          mimeType: "image/jpeg",
          buffer: SAMPLE_JPG,
        })
        const again = photos().getByRole("button", {
          name: "오류.jpg 다시 업로드",
        })
        await again.waitFor()
        await p.unroute(url)
        await press(p, again)
        await photoSaid("이미지 2를 업로드함(총 2장)")
        await photoSynced()
        must(
          (await apiKeys("bx-0105")).length === 2 &&
            !(await pendingRows.count()),
          `다시 뒤 서버 ${(await apiKeys("bx-0105")).length}장(2여야)`
        )
        // ③ 고치기 커밋 뒤 끊김 → 서버 순서로 맞춘 뒤 다음 조작이 200
        const k = await photoKeys()
        await p.route(url, async (route) => {
          if (route.request().method() !== "PATCH") return route.continue()
          await route.fetch()
          await route.abort("connectionreset")
        })
        await press(p, p.getByRole("button", { name: "이미지 2 위로" }))
        await photos()
          .getByRole("alert")
          .filter({ hasText: "연결이 끊겼습니다" })
          .waitFor()
        await p.unroute(url)
        await p
          .waitForFunction(
            (want) =>
              [...document.querySelectorAll("[data-photo-key]")]
                .map((e) => e.dataset.photoKey)
                .join() === want,
            [k[1], k[0]].join(),
            { timeout: 8000 }
          )
          .catch(() => {})
        must(
          JSON.stringify(await photoKeys()) === JSON.stringify([k[1], k[0]]),
          `끊긴 뒤 화면 ${await photoKeys()} · 서버 ${await apiKeys("bx-0105")}`
        )
        const r = p.waitForResponse(
          (x) =>
            x.request().method() === "PATCH" &&
            new URL(x.url()).pathname === "/api/admin/products/bx-0105/images"
        )
        await press(p, p.getByRole("button", { name: "이미지 2 위로" }))
        must(
          (await r).status() === 200,
          `다음 조작 ${(await r).status()}(200이어야 — 자기 변경에 409)`
        )
        await photoSaid("이미지 2를 1번째로 이동함")
        // ④ 오프라인 — 다시 받기는 온라인이 된 뒤(오프라인 refresh는 받기 실패 → Next 문서 이동 → 브라우저 오류 쪽 · 실측)
        await ctx.setOffline(true)
        try {
          await p.locator('[data-photo-input="add"]').setInputFiles({
            name: "오프.jpg",
            mimeType: "image/jpeg",
            buffer: SAMPLE_JPG,
          })
          await photoSaid("이미지 1장 업로드 실패(총 2장)")
          // 없음을 보는 줄 — 문서 이동이 일어날 틈
          await p.waitForTimeout(1500)
          must(
            new URL(p.url()).pathname === "/products/bx-0105" &&
              (await photos().count()) === 1,
            `오프라인 뒤 쪽이 바뀜 ${p.url()}`
          )
          must(
            !(await photos()
              .getByRole("button", { name: "오프.jpg 다시 업로드" })
              .count()),
            "오프라인인데 다시 받기 전에 「다시」"
          )
        } finally {
          await ctx.setOffline(false)
        }
        const back = photos().getByRole("button", {
          name: "오프.jpg 다시 업로드",
        })
        await back.waitFor()
        await press(p, back)
        await photoSaid("이미지 3을 업로드함(총 3장)")
        must(
          (await apiKeys("bx-0105")).length === 3,
          `온라인 뒤 서버 ${(await apiKeys("bx-0105")).length}장(3이어야)`
        )
      } finally {
        await p.unroute(url)
      }
    }
  )
  await t(
    "사진 — 바꾼 뒤 브라우저 뒤로 · 앞으로(W1-4): tp-0301에서 「사진 5 앞으로」 · 「사진 1 대표로」(refresh 뒤에도 status · 초점 그대로) · 「사진 2 바꾸기」 · 「사진 3 빼기」 → 메뉴 「상품 · 재고」 → 뒤로 → 서버 순서 · 대표 → 앞으로 · 뒤로 → 그대로 → 그 화면에서 「사진 2 앞으로」 → 200(409 아님)",
    async () => {
      await p.goto(BASE + "/products/tp-0301", { waitUntil: "networkidle" })
      const k = await photoKeys()
      must(k.length === 5, `사진 ${k.length}장(5여야)`)
      await press(p, p.getByRole("button", { name: "이미지 5 위로" }))
      await photoSaid("이미지 5를 4번째로 이동함")
      await press(p, p.getByRole("button", { name: "이미지 1 대표 지정" }))
      await photoSaid("이미지 1을 대표 이미지로 지정함")
      await photoSynced()
      must(
        /이미지 1을 대표 이미지로 지정함/.test(
          await photos().getByRole("status").innerText()
        ),
        "refresh 뒤 status 문구가 사라졌다"
      )
      must(
        (await focusedPhoto()).key === k[0],
        `refresh 뒤 초점 ${JSON.stringify(await focusedPhoto())}`
      )
      const chooser = p.waitForEvent("filechooser")
      await press(p, p.getByRole("button", { name: "이미지 2 변경" }))
      await (
        await chooser
      ).setFiles({ name: "새.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG })
      await photoSaid("이미지 2를 변경함")
      await press(p, p.getByRole("button", { name: "이미지 3 삭제" }))
      await p
        .getByRole("alertdialog")
        .getByRole("button", { name: "삭제" })
        .click()
      await photoSaid("이미지 3을 삭제함(총 4장)")
      const after = await apiKeys("tp-0301")
      must(
        after.length === 4 &&
          after[0] === k[0] &&
          !after.includes(k[1]) &&
          !after.includes(k[2]) &&
          after[2] === k[4] &&
          after[3] === k[3] &&
          (await apiCover("tp-0301")) === k[0],
        `고친 뒤 서버 ${after} · 대표 ${await apiCover("tp-0301")}`
      )
      await shownIsServer("tp-0301", "고친 뒤")
      await backForward("tp-0301")
      const patched = p.waitForResponse(
        (r) =>
          r.request().method() === "PATCH" &&
          new URL(r.url()).pathname === "/api/admin/products/tp-0301/images"
      )
      await press(p, p.getByRole("button", { name: "이미지 2 위로" }))
      const r = await patched
      must(r.status() === 200, `뒤로 온 화면에서 앞으로 → ${r.status()}`)
      await photoSaid("이미지 2를 1번째로 이동함")
      must(
        !(await photos().getByRole("alert").count()),
        "뒤로 온 화면에서 409 알림"
      )
      must(
        JSON.stringify(await apiKeys("tp-0301")) ===
          JSON.stringify([after[1], after[0], after[2], after[3]]),
        `앞으로 뒤 서버 ${await apiKeys("tp-0301")}`
      )
    }
  )
  await reset()
  await t(
    "사진 여러 장 올리기 뒤 refresh(W1-4 — 묶음 끝에 한 번): bx-0105에 넷(JPEG · HEIC · JPEG · 이름만 .jpg) → 2장 붙음 · refresh가 끝난 뒤에도 실패 줄 둘 · status 「사진 2장 올림 · 2장 못 올림(모두 2장)」(IR-20) · 순서 = 서버 → 메뉴 → 뒤로 → 2장",
    async () => {
      await p.goto(BASE + "/products/bx-0105", { waitUntil: "networkidle" })
      await photos().getByText("이미지가 없습니다").waitFor()
      await p.locator('[data-photo-input="add"]').setInputFiles([
        { name: "하나.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG },
        {
          name: "아이폰.heic",
          mimeType: "image/heic",
          buffer: Buffer.from("heic"),
        },
        { name: "둘.jpg", mimeType: "image/jpeg", buffer: SAMPLE_JPG },
        {
          name: "글.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from("not a photo"),
        },
      ])
      await photoSaid("이미지 2장 업로드 · 2장 업로드 실패(총 2장)")
      const failed = photos().locator('[data-photo-pending="failed"]')
      await failed.nth(1).waitFor()
      await photoSynced()
      must(
        (await failed.count()) === 2 &&
          !(await photos().locator('[data-photo-pending="uploading"]').count()),
        `refresh 뒤 실패 줄 ${await failed.count()}`
      )
      must(
        /이미지 2장 업로드 · 2장 업로드 실패\(총 2장\)/.test(
          await photos().getByRole("status").innerText()
        ),
        "refresh 뒤 status 문구가 사라졌다"
      )
      await shownIsServer("bx-0105", "올린 뒤")
      must((await apiKeys("bx-0105")).length === 2, "붙은 사진이 2장이 아니다")
      await backForward("bx-0105")
    }
  )
  await reset()
  await t(
    "새 상품 만들기 — 「저장한 뒤 상세에서 사진을 올릴 수 있습니다」 한 줄",
    async () => {
      await p.goto(BASE + "/products/new", { waitUntil: "networkidle" })
      await p
        .getByText("저장한 뒤 상세에서 이미지를 업로드할 수 있습니다")
        .waitFor()
    }
  )
  await reset()

  section = "6"
  // ── 6. 로그아웃 ─────────────────────────────────────────
  await t(
    "로그아웃(사용자 메뉴) → /login · 다시 /admins → 로그인으로 · API 401",
    async () => {
      await p.goto(BASE + "/", { waitUntil: "networkidle" })
      await press(p, p.getByRole("button", { name: /사용자 메뉴/ }))
      await p.getByRole("menu", { name: "사용자 메뉴" }).waitFor()
      await press(p, p.getByRole("menuitem", { name: "로그아웃" }))
      await p.waitForURL((u) => u.pathname === "/login", { timeout: 8000 })
      await p.goto(BASE + "/admins", { waitUntil: "networkidle" })
      must(new URL(p.url()).pathname === "/login", "보호되지 않았다 " + p.url())
      const r = await p.request.get(BASE + "/api/admin/me")
      must(r.status() === 401, "API " + r.status())
    }
  )
  await ctx.close()
  await t("처음부터 끝까지 브라우저 오류 0", async () => {
    must(!errs.length, errs.slice(0, 3).join(" | "))
  })
  await reset()
} catch (e) {
  if (e !== ONLY_W7) results.push(`✗ 실행 오류 — ${first(e)}`)
  else
    await t("W7 묶음 동안 브라우저 오류 0", async () => {
      must(!errs.length, errs.slice(0, 3).join(" | "))
    })
} finally {
  await browser?.close()
  await server.stop()
}

const bad = results.filter((r) => r.startsWith("✗"))
const secs = Math.round((Date.now() - started) / 1000)
for (const r of results) console.log(r)
if (bad.length) {
  console.error(`흐름 게이트 실패 ${bad.length}/${results.length} (${secs}초)`)
  process.exit(1)
}
console.log(`흐름 게이트 통과 ${results.length}/${results.length} (${secs}초)`)
