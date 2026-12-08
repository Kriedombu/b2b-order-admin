// 접근성 게이트 — axe-core로 WCAG 2.2 AA 규칙(wcag2a · 2aa · 21a · 21aa · 22aa) 위반을 센다(사용자 웹 scripts/check-a11y.mjs 꼴).
//   판 축: GATE_SCHEME=dark 이면 브라우저를 OS 다크로 연다(화면 모드 기본 = 시스템 설정 → 다크 판). 장마다 <html data-theme>이 그 판인지도 본다
//   1. 화면 × 검토 상태(scripts/lib/paths.mjs) × 360 · 1280 — 셸 화면은 시험 로그인한 채로, 로그인 쪽은 세션 없이.
//      응답이 기대값(200 · 404 예시)이 아니거나 불러오며 브라우저 오류(pageerror · console.error)가 나도 위반으로 센다(죽은 화면은 axe를 통과한다)
//   2. 열린 상태 — 눌러야 보이는 것: 서랍(360) · 사용자 메뉴 · 행 메뉴 · 거르기 팝오버 · 고르기 목록 · 확인 창 · 오류 알림 · 접힌 사이드바(쿠키) ·
//      상품 사진(올리는 중 · 실패 · 409 · 빼기 확인 창 — 올리기는 브라우저가 붙잡거나 503으로 답해 목을 바꾸지 않는다)
// 경로 × 폭을 A11Y_CONCURRENCY(기본 4)개씩 함께 연다 — 보기만 하므로 서로 걸리지 않는다(목을 바꾸는 명령은 누르지 않는다). 결과는 순서대로 적는다
// 사용: `pnpm check:a11y` — 개발 서버를 빈 포트에 띄우고 끝에 끈다(scripts/lib/server.mjs). 판정은 종료 코드(0 통과 · 1 실패)
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { chromium } from "playwright"

import { isDevNoise } from "./lib/dev-noise.mjs"
import { newContext, sessionCookie } from "./lib/login.mjs"
import { screens, targets } from "./lib/paths.mjs"
import { PHOTO_STATES } from "./lib/photo-states.mjs"
import { startServer } from "./lib/server.mjs"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
const SCHEME = process.env.GATE_SCHEME === "dark" ? "dark" : "light"
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const WIDTHS = [360, 1280]
const CONCURRENCY = Number(process.env.A11Y_CONCURRENCY ?? 4)
const first = (e) => String(e?.message ?? e).split("\n")[0]

const has = (p) => screens().some((s) => s.path === p)
const DIALOG = '[role="alertdialog"]:not(.toast-region *)'

/** 열린 상태 — [이름, 화면, 폭, 여는 동작(page) · 기다릴 것, 맥락 옵션] */
const OPEN = [
  has("/me") && {
    name: "화면 모드 메뉴",
    path: "/me",
    width: 1280,
    run: async (p) => {
      await p.locator('[data-slot="theme-menu"]').click()
      await p.getByRole("menu", { name: "화면 모드" }).waitFor()
    },
  },
  has("/") && {
    name: "서랍",
    path: "/",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "메뉴 열기" }).click()
      await p.getByRole("dialog", { name: "메뉴" }).waitFor()
    },
  },
  has("/") && {
    name: "사용자 메뉴",
    path: "/",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: /사용자 메뉴/ }).click()
      await p.getByRole("menu", { name: "사용자 메뉴" }).waitFor()
    },
  },
  has("/accounts/acc-hanbit") && {
    name: "더보기",
    path: "/accounts/acc-hanbit",
    width: 1280,
    run: async (p) => {
      await p
        .getByRole("button", { name: /더보기/ })
        .first()
        .click()
      await p.getByRole("menu").first().waitFor()
    },
  },
  has("/orders") && {
    name: "거르기 팝오버",
    path: "/orders",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: /^상태/ }).first().click()
      await p.getByRole("dialog", { name: "상태 필터" }).waitFor()
    },
  },
  has("/products/new") && {
    name: "고르기 목록",
    path: "/products/new",
    width: 1280,
    run: async (p) => {
      await p.locator('[data-slot="select-trigger"]').first().click()
      await p.getByRole("listbox").first().waitFor()
    },
  },
  has("/items/A-1001") && {
    name: "삭제 확인 창",
    path: "/items/A-1001",
    width: 1280,
    run: async (p) => {
      await p
        .getByRole("button", { name: /^삭제$/ })
        .first()
        .click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/admins/U-1002") && {
    name: "역할 변경 메뉴",
    path: "/admins/U-1002",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "역할 변경" }).click()
      await p.getByRole("menu", { name: "역할 변경" }).waitFor()
    },
  },
  has("/admins/U-1002") && {
    name: "비활성화 확인 창",
    path: "/admins/U-1002",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: /^비활성화$/ }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  // 초대 메일 다시 보내기(1.3.0) — 견본의 초대됨 계정(U-1005)
  has("/admins/U-1002") && {
    name: "초대 메일 재발송 확인 창",
    path: "/admins/U-1005",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "초대 메일 재발송" }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/accounts/acc-hanbit") && {
    name: "등급 · 할인율 변경 창(칸 오류)",
    path: "/accounts/acc-hanbit",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "등급 · 할인율 변경" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByLabel("할인율(%)").fill("120")
      await d.getByRole("button", { name: /^변경$/ }).click()
      await d
        .getByText(/숫자로 넣어 주십시오/)
        .first()
        .waitFor()
    },
  },
  has("/accounts/acc-hanbit") && {
    name: "회사 정보 수정 창(칸 오류 · 바뀌는 것)",
    path: "/accounts/acc-hanbit",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "회사 정보 수정" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByLabel("상호").fill("한빛물산(주)")
      await d.getByLabel("대표자").fill("")
      await d.getByRole("button", { name: /^수정$/ }).click()
      await d
        .getByText(/수정 사유를 2-200자로/)
        .first()
        .waitFor()
    },
  },
  has("/accounts/acc-hanbit") && {
    name: "공급가 설정 창(칸 오류)",
    path: "/accounts/acc-hanbit",
    width: 360,
    run: async (p) => {
      await p
        .locator("tbody tr")
        .filter({ hasText: "BX-0103" })
        .getByRole("button", { name: /더보기/ })
        .click()
      await p.getByRole("menuitem", { name: "공급가 설정" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByLabel(/^공급가/).fill("0")
      await d.getByRole("button", { name: "저장" }).click()
      await d
        .getByText(/1원 이상 정수/)
        .first()
        .waitFor()
    },
  },
  has("/accounts/acc-hanbit") && {
    name: "판매 상품 변경 창(선택한 분류만 · 칸 오류)",
    path: "/accounts/acc-hanbit",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "판매 상품 변경" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByText("선택한 분류만", { exact: true }).click()
      await d.getByRole("button", { name: "변경" }).click()
      await d.getByText("분류를 하나 이상 선택하십시오.").first().waitFor()
    },
  },
  has("/grades") && {
    name: "등급 추가 창(칸 오류)",
    path: "/grades",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "등급 추가" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByText("무통장 입금", { exact: true }).click()
      await d.getByRole("button", { name: "추가" }).click()
      await d
        .getByText(/결제 수단/)
        .first()
        .waitFor()
    },
  },
  has("/products/bx-0101") && {
    name: "기본가 변경 창",
    path: "/products/bx-0101",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "기본가 변경" }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/products/bx-0101") && {
    name: "상품 구역 고치는 중(기본 정보)",
    path: "/products/bx-0101",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "기본 정보 수정" }).click()
      await p.getByLabel("품명").waitFor()
    },
  },
  has("/products/new") && {
    name: "상품 등록 저장 실패(오류 알림)",
    path: "/products/new?state=error",
    width: 1280,
    run: async (p) => {
      await p
        .getByRole("button", { name: /^등록$/ })
        .first()
        .click()
      await p.locator(".toast-region .toast").first().waitFor()
    },
  },
  has("/categories") && {
    name: "분류 추가 창(칸 오류)",
    path: "/categories",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "분류 추가" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByRole("button", { name: "추가" }).click()
      await d.getByText("아이콘을 선택해 주십시오.").first().waitFor()
    },
  },
  has("/quotes/qt-01") && {
    name: "견적서 칸 오류(단가 비움)",
    path: "/quotes/qt-01",
    width: 360,
    run: async (p) => {
      await p.getByLabel("BX-0105 견적 단가").fill("")
      await p.getByRole("button", { name: "견적서 발송" }).click()
      await p
        .getByText(/BX-0105 견적 단가를 0 이상/)
        .first()
        .waitFor()
    },
  },
  has("/quotes/qt-01") && {
    name: "견적서 발송 확인 창",
    path: "/quotes/qt-01",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "견적서 발송" }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/orders/or-05") && {
    name: "송장 등록 창(칸 오류)",
    path: "/orders/or-05",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "송장 등록" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByRole("button", { name: "송장 등록" }).click()
      await d.getByText("택배사를 선택해 주십시오.").first().waitFor()
    },
  },
  has("/orders/or-05") && {
    name: "주문 거절(다른 곳에서 바뀜)",
    path: "/orders/or-05?state=conflict",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "결제 완료로 변경" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByRole("button", { name: "결제 완료로 변경" }).click()
      await d.getByText(/다른 곳에서 이미 바뀐/).waitFor()
    },
  },
  // 카드 반품 환불(1.3.0) — 반품 완료 → 환불 완료 → 결제 대행사 거절(검토 상태 pg_fail) · 창 안 이유
  has("/orders/or-05") && {
    name: "카드 환불 거절 창(결제 대행사)",
    path: "/orders/or-11?state=pg_fail",
    width: 360,
    run: async (p) => {
      // 반품 완료는 API로(알림이 떠 있는 채 재지 않게) — 같은 맥락의 세션 쿠키로
      await p.request.post(
        new URL("/api/admin/orders/or-11/status", p.url()).href,
        {
          data: { to: "returned" },
          headers: { "idempotency-key": "a11y-or-11-returned" },
        }
      )
      await p.reload({ waitUntil: "networkidle" })
      const d = p.locator(DIALOG).first()
      await p.getByRole("button", { name: "환불 완료" }).click()
      await d.getByRole("button", { name: "환불 완료" }).click()
      await d.getByText(/결제 대행사가 카드 취소를 받지 않았습니다/).waitFor()
    },
  },
  has("/orders/or-10") && {
    name: "관리자 메모 고치는 중",
    path: "/orders/or-10",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "관리자 메모 수정" }).click()
      await p.getByRole("textbox", { name: /관리자 메모/ }).waitFor()
    },
  },
  has("/payments") && {
    name: "입금 확인 창(기한 지남)",
    path: "/payments",
    width: 360,
    run: async (p) => {
      await p
        .getByRole("button", { name: / 입금 확인$/ })
        .first()
        .click()
      await p
        .locator(DIALOG)
        .first()
        .getByText(/입금 기한이 지났습니다/)
        .waitFor()
    },
  },
  has("/inquiries/iq-01") && {
    name: "문의 답변 칸 오류",
    path: "/inquiries/iq-01",
    width: 360,
    run: async (p) => {
      await p.getByRole("textbox", { name: /^답변/ }).fill("가")
      await p.getByRole("button", { name: "답변 등록" }).click()
      await p.getByText("답변은 2자 이상 적어 주십시오.").first().waitFor()
    },
  },
  has("/notices/nt-01") && {
    name: "공지 삭제 확인 창",
    path: "/notices/nt-01",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "삭제" }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/banners") && {
    name: "배너 추가 창(링크 칸 오류)",
    path: "/banners",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "배너 추가" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByLabel("링크").fill("https://example.com")
      await d.getByRole("button", { name: "추가" }).click()
      await d
        .getByText(/같은 사이트 주소로 넣어/)
        .first()
        .waitFor()
    },
  },
  has("/faqs") && {
    name: "FAQ 추가 창(칸 오류)",
    path: "/faqs",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: "FAQ 추가" }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByRole("button", { name: "추가" }).click()
      await d.getByText("분류를 입력하십시오.").first().waitFor()
    },
  },
  has("/config") && {
    name: "운영 설정 확인 창(전 → 뒤)",
    path: "/config",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: "반품 수정" }).click()
      const box = p.getByLabel(/반품 기한/)
      await box.fill("10")
      await p
        .getByRole("region", { name: "반품" })
        .getByRole("button", { name: "저장" })
        .click()
      await p
        .locator(DIALOG)
        .first()
        .getByText(/반품 기한 7일 → 10일/)
        .waitFor()
    },
  },
  has("/excel") && {
    name: "엑셀 미리보기(오류 줄 · 반영 막힘)",
    path: "/excel",
    width: 360,
    run: async (p) => {
      const head =
        "품번,품명,분류,규격,재질,묶음 낱개 수,낱개 이름,MOQ,주문 단위,기본가,재고,적음 기준,판매"
      await p.locator('input[type="file"]').setInputFiles({
        name: "상품.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          [
            head,
            "BX-0901,시험,골판지 박스,100mm,,10,개,3,2,5000,50,10,판매",
            "BX-0101,택배 박스 1호,골판지 박스,220 × 190 × 90mm,골판지 B골,50,개,2,1,25000,400,40,판매",
          ].join("\r\n"),
          "utf8"
        ),
      })
      await p.getByText(/오류 줄이 1개 있어 반영하지 않습니다/).waitFor()
    },
  },
  has("/signups/acc-saebom") && {
    name: "가입 승인 확인 창(등급)",
    path: "/signups/acc-saebom",
    width: 360,
    run: async (p) => {
      await p.getByRole("button", { name: /^승인$/ }).click()
      await p.locator(DIALOG).first().waitFor()
    },
  },
  has("/signups/acc-saebom") && {
    name: "가입 반려 확인 창(사유 칸 오류)",
    path: "/signups/acc-saebom",
    width: 1280,
    run: async (p) => {
      await p.getByRole("button", { name: /^반려$/ }).click()
      const d = p.locator(DIALOG).first()
      await d.waitFor()
      await d.getByRole("button", { name: /^반려$/ }).click()
      await d
        .getByText(/자 이상 적어 주십시오/)
        .first()
        .waitFor()
    },
  },
  has("/audit") && {
    name: "작업 필터 팝오버",
    path: "/audit",
    width: 1280,
    run: async (p) => {
      await p
        .getByRole("button", { name: /^작업(?!자)/ })
        .first()
        .click()
      await p.getByRole("dialog", { name: "작업 필터" }).waitFor()
    },
  },
  has("/items/new") && {
    name: "오류 알림(저장 실패)",
    path: "/items/new?state=error",
    width: 1280,
    run: async (p) => {
      await p
        .getByRole("button", { name: /^저장$/ })
        .first()
        .click()
      await p.locator(".toast-region .toast").first().waitFor()
    },
  },
  has("/admins") && {
    name: "접힌 사이드바",
    path: "/admins",
    width: 1280,
    rail: true,
    run: async (p) => {
      await p.getByRole("button", { name: "메뉴 펼치기" }).waitFor()
    },
  },
  // 상품 사진 구역(1.4.0) — 올리는 중 · 실패 · 409 · 빼기 확인 창 · 대표 빼기 확인 창(빈 · 5장은 화면 목록 — scripts/lib/photo-states.mjs)
  ...PHOTO_STATES.filter(
    (x) => !["empty", "full"].includes(x.id) && has(x.path.split("?")[0])
  ).map((x, i) => ({
    name: `사진 ${x.label}`,
    path: x.path,
    width: i % 2 ? 1280 : 360,
    run: x.run,
  })),
].filter(Boolean)

/** 한 장 — { count, lines } */
async function measure(browser, base, task) {
  const at = `${task.url} @ ${task.width}px${task.open ? ` · ${task.open.name}` : ""}`
  const lines = []
  let count = 0
  const ctx = await newContext(browser, base, {
    guest: task.guest,
    as: task.as,
    colorScheme: SCHEME,
    viewport: { width: task.width, height: 900 },
  })
  try {
    if (task.open?.rail)
      await ctx.addCookies([{ name: "adminnav", value: "rail", url: base }])
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(60000)
    const errors = []
    page.on("pageerror", (e) => !isDevNoise(e.message) && errors.push(first(e)))
    page.on("console", (m) => {
      if (m.type() !== "error") return
      // 404 예시는 자기 응답을 「Failed to load resource」로 적는다 · 열린 상태 「저장 실패」는 목이 흉내 낸 500이다
      if (
        /Failed to load resource/.test(m.text()) &&
        (task.expect !== 200 || task.open)
      )
        return
      errors.push(m.text().split("\n")[0])
    })
    const res = await page.goto(base + task.url, { waitUntil: "load" })
    const status = res?.status() ?? 0
    if (status !== task.expect) {
      count++
      lines.push(`✗ ${at} — 응답 ${status}(기대 ${task.expect})`)
    }
    const landed = new URL(page.url()).pathname
    if (landed !== task.url.split("?")[0]) {
      count++
      lines.push(`✗ ${at} — ${landed}로 옮겨 갔다`)
    }
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(task.url.includes("state=") ? 700 : 400)
    if (task.open) {
      await task.open.run(page)
      await page.mouse.move(0, 0) // 누른 단추 위 hover 색은 재지 않는다
      await page.waitForTimeout(600) // 열리는 움직임이 끝난 자리
    }
    // 재기 직전에 — 불러온 직후는 수화 전이라 첫 화면 스크립트 값만 보인다(게이트 울림 C6)
    const theme = await page.evaluate(
      () => document.documentElement.dataset.theme
    )
    if (theme !== SCHEME) {
      count++
      lines.push(`✗ ${at} — <html data-theme> ${theme}(기대 ${SCHEME})`)
    }
    await page.addScriptTag({ content: axeSource })
    const result = await page.evaluate(
      (tags) =>
        window.axe.run(document, { runOnly: { type: "tag", values: tags } }),
      TAGS
    )
    for (const e of errors) {
      count++
      lines.push(`✗ ${at} — 브라우저 오류: ${e}`)
    }
    for (const v of result.violations) {
      count += v.nodes.length
      lines.push(`✗ ${at} — ${v.id} (${v.impact}) ${v.help}`)
      for (const n of v.nodes.slice(0, 3))
        lines.push(
          `    ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`
        )
    }
  } catch (e) {
    count++
    lines.push(`✗ ${at} — 실행 오류: ${first(e)}`)
  } finally {
    await ctx.close()
  }
  return { count, lines }
}

const tasks = [
  ...targets().flatMap((t) => WIDTHS.map((width) => ({ ...t, width }))),
  ...OPEN.map((o) => ({
    url: o.path,
    path: o.path.split("?")[0],
    expect: 200,
    width: o.width,
    open: o,
  })),
]
let violations = 0
const started = Date.now()
const server = await startServer("a11y")
let browser
try {
  // 데우기 — 화면마다 한 번(개발 서버가 먼저 컴파일하게)
  const cookie = await sessionCookie(server.base)
  for (const s of screens())
    await fetch(server.base + s.path, {
      headers: s.guest ? {} : { cookie },
    }).catch(() => {})
  browser = await chromium.launch()
  const results = new Array(tasks.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.max(1, CONCURRENCY) }, async () => {
      while (next < tasks.length) {
        const i = next++
        results[i] = await measure(browser, server.base, tasks[i])
      }
    })
  )
  for (const r of results) {
    violations += r.count
    for (const line of r.lines) console.error(line)
  }
} catch (e) {
  violations++
  console.error(`✗ 실행 오류: ${first(e)}`)
} finally {
  await browser?.close()
  await server.stop()
}
const secs = Math.round((Date.now() - started) / 1000)
if (violations) {
  console.error(`접근성 게이트 실패 — 위반 ${violations}건 (${secs}초)`)
  process.exit(1)
}
console.log(
  `접근성 게이트 통과 (${secs}초) — 화면 × 상태 ${targets().length} × ${WIDTHS.join("/")}px + 열린 상태 ${OPEN.length}(${OPEN.map((o) => o.name).join(" · ")}) · ${SCHEME === "dark" ? "다크" : "라이트"} 판 = ${tasks.length}장 (axe ${TAGS.join(" · ")} · 동시 ${CONCURRENCY})`
)
