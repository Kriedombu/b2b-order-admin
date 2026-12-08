// 상태 캡처 + 연기 시험 — 화면 × 검토 상태 × 360 · 1280을 찍는다(사용자 웹 scripts/capture-states.mjs 꼴 — 프리셋 축은 뺐다: 어드민은 표현 한 벌)
//   CAPTURE_SCHEME=dark 이면 OS 다크로 연다(화면 모드 기본 = 시스템 설정 → 다크 판) — 다른 폴더(CAPTURE_OUT)에 찍는다(`pnpm capture:dark` → .captures/dark/)
// 사용: `pnpm capture` → CAPTURE_OUT(기본 .captures/ — git 무시)/<화면>[_<상태>]-<폭>.jpg · ONLY=items 이면 이름에 그 글자가 든 장만
//   화면 × 상태는 scripts/lib/paths.mjs(상태 이름은 lib/admin.ts REVIEW_SCREENS) — 셸 화면은 시험 로그인한 채로, 로그인 쪽은 세션 없이.
//   더해 열린 상태 몇 장(서랍 360 · 사용자 메뉴 · 화면 모드 메뉴 · 고르기 목록 · 오류 알림 · 차트 툴팁 · 삭제 확인 창 1280 · 상품 사진 올리는 중 · 실패 · 409 · 빼기 확인 창) — 대화 상자는 보이는 화면만(전체 쪽으로 찍으면 포털이 맨 위에 떠 아래가 비어 보인다)
//   찍기 전에 지난 실행의 장(<OUT>/*.jpg — 이 스크립트가 쓰는 것만)을 지우고, 끝에 폴더의 장 수 = 찍은 장 수를 본다(ONLY면 지우지도 세지도 않는다)
//   장마다 목을 처음 상태로(POST /api/admin/review/reset) — 앞 장의 명령이 다음 장에 남지 않게
// 연기 시험: 장마다 응답이 기대값(200 · 404 예시) · 도착 주소가 그대로 · 브라우저 오류 0 · (여는 장은) 대화 상자가 열림 · 찍기 성공. 하나라도 실패면 exit 1
// 서버는 scripts/lib/server.mjs가 빈 포트에 띄우고 끝에 끈다
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import path from "node:path"
import { chromium } from "playwright"

import { isDevNoise } from "./lib/dev-noise.mjs"
import { newContext, sessionCookie } from "./lib/login.mjs"
import { screens, targets } from "./lib/paths.mjs"
import { PHOTO_STATES } from "./lib/photo-states.mjs"
import { root, startServer } from "./lib/server.mjs"

const OUT = path.resolve(root, process.env.CAPTURE_OUT ?? ".captures")
const ONLY = process.env.ONLY
const SCHEME = process.env.CAPTURE_SCHEME === "dark" ? "dark" : "light"
const WIDTHS = [360, 1280]
const first = (e) => String(e?.message ?? e).split("\n")[0]
const has = (p) => screens().some((s) => s.path === p)

/** 장 목록 — { name, url, path, expect, guest, width, open? } */
function shots() {
  const list = targets().flatMap((t) =>
    WIDTHS.map((width) => ({ ...t, width }))
  )
  const extra = [
    has("/me") && {
      name: "theme-menu",
      url: "/me",
      width: 1280,
      open: (p) => p.locator('[data-slot="theme-menu"]').click(),
      dialog: '[role="menu"]',
    },
    has("/products/new") && {
      name: "products_new_select-list",
      url: "/products/new",
      width: 1280,
      open: (p) => p.locator('[data-slot="select-trigger"]').first().click(),
      dialog: '[role="listbox"]',
    },
    // 오류 알림 — 목이 흉내 낸 500이라 「Failed to load resource」를 오류로 세지 않는다
    has("/products/new") && {
      name: "products_new_toast-error",
      url: "/products/new?state=error",
      width: 1280,
      failOk: true,
      open: (p) =>
        p
          .getByRole("button", { name: /^등록$/ })
          .first()
          .click(),
      dialog: ".toast-region .toast",
    },
    // 차트 툴팁(띄운 판 · 그림자 — 차트는 통계 화면뿐) — 올린 채로 찍는다
    has("/stats") && {
      name: "stats_chart-tooltip",
      url: "/stats",
      width: 1280,
      hover: true,
      open: (p) => p.locator('svg[role="img"]').first().hover(),
      dialog: ".min-w-32.bg-overlay",
    },
    has("/") && {
      name: "menu-drawer",
      url: "/",
      width: 360,
      open: (p) => p.getByRole("button", { name: "메뉴 열기" }).click(),
      dialog: '[role="dialog"]',
    },
    has("/") && {
      name: "user-menu",
      url: "/",
      width: 1280,
      open: (p) => p.getByRole("button", { name: /사용자 메뉴/ }).click(),
      dialog: '[role="menu"]',
    },
    has("/admins/U-1002") && {
      name: "admins_U-1002_confirm-disable",
      url: "/admins/U-1002",
      width: 1280,
      open: (p) => p.getByRole("button", { name: /^비활성화$/ }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    // 초대 메일 다시 보내기(1.3.0) — 견본의 초대됨 계정
    has("/admins/U-1002") && {
      name: "admins_U-1005_confirm-resend",
      url: "/admins/U-1005",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "초대 메일 재발송" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/accounts/acc-hanbit") && {
      name: "accounts_acc-hanbit_confirm-pricing",
      url: "/accounts/acc-hanbit",
      width: 1280,
      open: (p) =>
        p.getByRole("button", { name: "등급 · 할인율 변경" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/accounts/acc-hanbit") && {
      name: "accounts_acc-hanbit_confirm-company",
      url: "/accounts/acc-hanbit",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "회사 정보 수정" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/accounts/acc-hanbit") && {
      name: "accounts_acc-hanbit_confirm-contract-price",
      url: "/accounts/acc-hanbit",
      width: 1280,
      open: async (p) => {
        await p
          .locator("tbody tr")
          .filter({ hasText: "BX-0103" })
          .getByRole("button", { name: /더보기/ })
          .click()
        await p.getByRole("menuitem", { name: "공급가 설정" }).click()
      },
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/accounts/acc-hanbit") && {
      name: "accounts_acc-hanbit_confirm-offer",
      url: "/accounts/acc-hanbit",
      width: 360,
      open: (p) => p.getByRole("button", { name: "판매 상품 변경" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/grades") && {
      name: "grades_confirm-new",
      url: "/grades",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "등급 추가" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/products/bx-0101") && {
      name: "products_bx-0101_confirm-list-price",
      url: "/products/bx-0101",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "기본가 변경" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/categories") && {
      name: "categories_confirm-new",
      url: "/categories",
      width: 360,
      open: (p) => p.getByRole("button", { name: "분류 추가" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/quotes/qt-01") && {
      name: "quotes_qt-01_confirm-offer",
      url: "/quotes/qt-01",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "견적서 발송" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/orders/or-05") && {
      name: "orders_or-05_confirm-ship",
      url: "/orders/or-05",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "송장 등록" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/orders/or-10") && {
      name: "orders_or-10_confirm-cancel",
      url: "/orders/or-10",
      width: 360,
      open: (p) => p.getByRole("button", { name: "취소 완료" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    // 카드 반품 환불(1.3.0) — 반품 완료(API) 뒤 환불 완료 → 결제 대행사 거절(검토 상태 pg_fail) · 창 안 이유
    has("/orders/or-05") && {
      name: "orders_or-11_confirm-refund_pg-fail",
      failOk: true,
      url: "/orders/or-11?state=pg_fail",
      width: 1280,
      open: async (p) => {
        await p.request.post(
          new URL("/api/admin/orders/or-11/status", p.url()).href,
          {
            data: { to: "returned" },
            headers: { "idempotency-key": "capture-or-11-returned" },
          }
        )
        await p.reload({ waitUntil: "networkidle" })
        await p.getByRole("button", { name: "환불 완료" }).click()
        const d = p.locator('[role="alertdialog"]:not(.toast-region *)').first()
        await d.getByRole("button", { name: "환불 완료" }).click()
        await d.getByText(/결제 대행사가 카드 취소를 받지 않았습니다/).waitFor()
      },
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/payments") && {
      name: "payments_confirm-transfer",
      url: "/payments",
      width: 1280,
      open: (p) =>
        p
          .getByRole("button", { name: / 입금 확인$/ })
          .first()
          .click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/banners") && {
      name: "banners_confirm-new",
      url: "/banners",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "배너 추가" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/faqs") && {
      name: "faqs_confirm-new",
      url: "/faqs",
      width: 360,
      open: (p) => p.getByRole("button", { name: "FAQ 추가" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/notices/nt-01") && {
      name: "notices_nt-01_confirm-delete",
      url: "/notices/nt-01",
      width: 1280,
      open: (p) => p.getByRole("button", { name: "삭제" }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/signups/acc-saebom") && {
      name: "signups_acc-saebom_confirm-approve",
      url: "/signups/acc-saebom",
      width: 1280,
      open: (p) => p.getByRole("button", { name: /^승인$/ }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/signups/acc-saebom") && {
      name: "signups_acc-saebom_confirm-reject",
      url: "/signups/acc-saebom",
      width: 360,
      open: (p) => p.getByRole("button", { name: /^반려$/ }).click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    has("/items/A-1001") && {
      name: "items_A-1001_confirm-delete",
      url: "/items/A-1001",
      width: 1280,
      open: (p) =>
        p
          .getByRole("button", { name: /^삭제$/ })
          .first()
          .click(),
      dialog: '[role="alertdialog"]:not(.toast-region *)',
    },
    // 상품 사진(1.4.0) — 올리는 중 · 실패 · 409 · 빼기 확인 창 · 대표 빼기 확인 창 × 360 · 1280(빈 · 5장은 화면 목록 · scripts/lib/photo-states.mjs)
    ...PHOTO_STATES.filter(
      (x) => !["empty", "full"].includes(x.id) && has(x.path.split("?")[0])
    ).flatMap((x) =>
      WIDTHS.map((width) => ({
        name: `products_photo-${x.id}`,
        url: x.path,
        width,
        open: x.run,
        dialog: x.dialog
          ? '[role="alertdialog"]:not(.toast-region *)'
          : '[role="region"] h3',
        failOk: x.id === "failed" || x.id === "conflict",
      }))
    ),
  ]
    .filter(Boolean)
    .map((x) => ({ ...x, path: x.url.split("?")[0], expect: 200 }))
  return [...list, ...extra].filter((s) => !ONLY || s.name.includes(ONLY))
}

const jpgs = () =>
  existsSync(OUT)
    ? readdirSync(OUT)
        .filter((f) => f.endsWith(".jpg"))
        .map((f) => path.join(OUT, f))
    : []

const failures = []
let count = 0
const started = Date.now()
const cleared = ONLY ? [] : jpgs()
for (const f of cleared) rmSync(f)
mkdirSync(OUT, { recursive: true })
const server = await startServer("capture")
const BASE = server.base
const reset = () =>
  fetch(`${BASE}/api/admin/review/reset`, { method: "POST" })
    .then((r) => r.status)
    .catch(() => 0)
let browser
try {
  if ((await reset()) !== 204)
    throw new Error("목 리셋이 204가 아니다 — 검토 모드(개발 서버)인가")
  const cookie = await sessionCookie(BASE)
  for (const s of screens())
    await fetch(BASE + s.path, { headers: s.guest ? {} : { cookie } }).catch(
      () => {}
    )
  browser = await chromium.launch()
  for (const s of shots()) {
    const at = `${s.name}-${s.width}`
    await reset()
    const ctx = await newContext(browser, BASE, {
      guest: s.guest,
      as: s.as,
      colorScheme: SCHEME,
      viewport: { width: s.width, height: s.width < 768 ? 800 : 900 },
    })
    try {
      const page = await ctx.newPage()
      page.setDefaultTimeout(15000)
      page.setDefaultNavigationTimeout(60000)
      const errors = []
      page.on(
        "pageerror",
        (e) => !isDevNoise(e.message) && errors.push(first(e))
      )
      page.on("console", (m) => {
        if (m.type() !== "error") return
        // 404 화면 · 일부러 거절을 받는 열린 상태(failOk — 409 · 502 같은 기대한 거절 응답)의 자기 응답은 뺀다
        if (
          (s.expect !== 200 || s.failOk) &&
          /Failed to load resource/.test(m.text())
        )
          return
        errors.push(m.text().split("\n")[0])
      })
      const res = await page.goto(BASE + s.url, { waitUntil: "load" })
      const status = res?.status() ?? 0
      if (status !== s.expect)
        throw new Error(`응답 ${status}(기대 ${s.expect})`)
      const landed = new URL(page.url()).pathname
      if (landed !== s.path) throw new Error(`${landed}로 옮겨 갔다`)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      if (s.open) {
        await s.open(page)
        await page.locator(s.dialog).first().waitFor({ timeout: 8000 })
        if (!s.hover) await page.mouse.move(0, 0)
        await page.waitForTimeout(600)
      }
      if (errors.length) throw new Error(`브라우저 오류 — ${errors[0]}`)
      // 찍기 직전에 — 불러온 직후는 수화 전이라 첫 화면 스크립트 값만 보인다(게이트 울림 C6)
      const theme = await page.evaluate(
        () => document.documentElement.dataset.theme
      )
      if (theme !== SCHEME)
        throw new Error(`<html data-theme> ${theme}(기대 ${SCHEME})`)
      await page.screenshot({
        path: path.join(OUT, `${at}.jpg`),
        fullPage: !s.open,
        type: "jpeg",
        quality: 80,
      })
      count++
    } catch (e) {
      failures.push(`${at}: ${first(e)}`)
    } finally {
      await ctx.close()
    }
  }
  await reset()
} catch (e) {
  failures.push(`실행 오류: ${first(e)}`)
} finally {
  await browser?.close()
  await server.stop()
}

if (!ONLY) {
  const onDisk = jpgs().length
  if (onDisk !== count)
    failures.push(
      `폴더의 장 ${onDisk} ≠ 찍은 장 ${count} — 지난 실행의 장이 남았다(${OUT})`
    )
}
const secs = Math.round((Date.now() - started) / 1000)
const rel = path.relative(root, OUT) || "."
if (failures.length) {
  console.error(
    `캡처 연기 시험 실패 ${failures.length}건 (찍은 장 ${count} · ${secs}초)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `캡처 연기 시험 통과 (${secs}초) — ${count}장 → ${rel} (${SCHEME === "dark" ? "다크 · " : ""}화면 × 상태 ${targets().length} × ${WIDTHS.join("/")}px + 열린 상태${ONLY ? ` · ONLY=${ONLY}` : ` · 지난 장 ${cleared.length} 지움 · 폴더 = 찍은 장`})`
)
