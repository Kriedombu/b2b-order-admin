// 일반 빌드 스위치 검사 — 검토 모드(상태 스위치 ?state= · 검토 막대 · 목 리셋 · 시험 로그인 · 견본 계정)가 일반 빌드(pnpm build)에서 꺼졌는가
// (사용자 웹 scripts/check-review-off.mjs 꼴 · 검토 모드 판정은 components/review/mode.ts REVIEW_MODE)
//   1. 검토 API가 없는 주소처럼 — POST /api/admin/review/reset · /api/admin/review/login(+ 사용자 웹 시험 약속 /api/review/reset · login)이 없는 API 주소와 같은 답:
//      세션 쿠키 없이는 둘 다 401(경로 보호 proxy.ts가 먼저 막는다) · 쿠키가 있으면(값은 아무것 — proxy는 있는지만 본다) 404
//   2. 견본 계정(admin@example.com / admin1234)으로 POST /api/admin/session → 401 — 일반 빌드에는 알려진 비밀번호로 들어올 길이 없다
//   3. 브라우저 — 로그인 쪽과 셸 안 주소(세션 없이 → 로그인 쪽으로)마다 검토 막대([data-slot=review-bar])가 없고 견본 계정 안내 · 비밀번호가 문서에 없다
//   4. 상태 스위치 무시 — /login?state=<로그인 상태 · error>마다 문서 전체의 글 · 열린 창 수가 ?state= 없는 /login과 같다
//      (일반 빌드는 로그인할 길이 없어 셸 안 화면의 상태는 재지 못한다 — 셸 안 주소는 로그인 쪽으로 가는지만 본다)
//   띄우는 서버에는 일부러 NEXT_PUBLIC_REVIEW=1을 준다 — 일반 빌드는 값이 빌드 때 0으로 박혀 실행 env로 켤 수 없어야 한다
// 사용: pnpm build 뒤 `pnpm check:review-off`(다른 폴더로 빌드했으면 같은 NEXT_DIST_DIR). 검토 빌드(pnpm build:review) 뒤에 돌리면 실패한다 — 켜져 있으니까
// 잘못 짝지은 판(W6 재검토 AR-03): `pnpm check:review-off:mispaired` — 일반 빌드 + **검토 모드로 뜬 백엔드**(배포에서 잘못 짝지은 경우).
//   Next 쪽 막이(검토 API · 사용자 웹 시험 약속 · 인코딩 경로 404)가 백엔드의 도움 없이 서는지 재는 판이다 — 바른 짝(--no-review)은 백엔드가 스스로 404라 막이를 지워도 통과한다.
//   그 판에서 견본 계정 로그인 204는 연결층이 막을 일이 아닌 「기대 빨강」(백엔드 몫 — 배포 형태에서는 백엔드가 시작을 멈춘다 · BE-02)이라 따로 센다.
//   오히려 401이면 백엔드가 검토 모드가 아니다(잘못 짝지은 판이 아님) — 실패
import { readFileSync } from "node:fs"
import path from "node:path"

import { chromium } from "playwright"

import { root, startServer } from "./lib/server.mjs"

const ACCOUNT = { email: "admin@example.com", password: "admin1234" }
const SESSION_COOKIE = readFileSync(
  path.join(root, "lib/api/session.ts"),
  "utf8"
).match(/SESSION_COOKIE = "([^"]+)"/)?.[1]
// 로그인 쪽의 검토 상태(lib/admin.ts LOGIN_STATES) + 다른 화면의 이름(error) — 무엇을 줘도 화면이 그대로여야 한다
const LOGIN_STATES = [
  ...readFileSync(path.join(root, "lib/admin.ts"), "utf8")
    .match(/LOGIN_STATES = \[([^]*?)\] as const/)?.[1]
    .matchAll(/id: "([^"]+)"/g),
].map((m) => m[1])
const STATES = [...new Set([...LOGIN_STATES, "error"])]
// 셸 안 주소 — 세션이 없으면 로그인 쪽으로 간다(검토 막대도 없어야 한다)
const SHELL = ["/", "/?state=error", "/forbidden"]

const failures = []
/** 잘못 짝지은 판에서 기대한 빨강(따로 센다 — 실패가 아니다) */
const expected = []
const MISPAIRED = process.env.REVIEW_OFF_MISPAIRED === "1"
if (MISPAIRED && !process.env.API_BACKEND_URL?.trim()) {
  console.error(
    "잘못 짝지은 판은 백엔드가 있어야 한다 — pnpm check:review-off:mispaired(scripts/with-backend.mjs가 검토 모드 백엔드를 띄운다)"
  )
  process.exit(2)
}
if (!SESSION_COOKIE)
  failures.push("lib/api/session.ts에서 SESSION_COOKIE 이름을 못 읽었다")
if (!LOGIN_STATES.length)
  failures.push("lib/admin.ts에서 LOGIN_STATES를 못 읽었다")

let looked = 0
const server = await startServer("review-off", {
  start: true,
  env: { NEXT_PUBLIC_REVIEW: "1" },
})
try {
  const post = (p, { cookie, body } = {}) =>
    fetch(server.base + p, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body ?? {}),
    }).then(async (r) => (await r.arrayBuffer(), r.status))
  const fake = `${SESSION_COOKIE}=review-off-check`
  for (const [label, cookie] of [
    ["쿠키 없이", undefined],
    ["쿠키를 붙여", fake],
  ]) {
    const missing = await post("/api/__review-off-missing", { cookie })
    // /api/review/* = 사용자 웹 시험 약속(같은 백엔드 — DB 비우기) — 어드민 주소로 넘어가면 안 된다(W6 A-W02 · proxy.ts 허용 목록)
    for (const p of [
      "/api/admin/review/reset",
      "/api/admin/review/login",
      // 목 전용 시험 도구(1.11.0 · 가 — 거래처 다시 요청 흉내 · 계약 밖)
      "/api/admin/review/requote",
      "/api/review/reset",
      "/api/review/login",
    ]) {
      const got = await post(p, { cookie })
      const want = cookie ? 404 : missing
      if (got !== want || (cookie && missing !== 404))
        failures.push(
          `POST ${p}(${label}) → ${got}(기대 ${want} — 없는 API 주소와 같은 답${cookie ? ` · 없는 주소 ${missing}` : ""}) — 일반 빌드에서 검토 API가 열려 있다`
        )
    }
  }
  // 인코딩 경로(W6 재검토 AR-01): /api/admin/%72eview/* — 백엔드는 %를 풀어 라우트를 고른다. 쿠키를 붙여 404여야 하고, 그 404가 **Next(Proxy)가 넘기지 않은 것**이어야 한다:
  //   Proxy가 막은 404는 본문이 비어 있다 · 백엔드 404는 본문 「404 Not Found」(text/plain · 체크포인트 10 실측) — 백엔드의 % 경로 겹막이(R-02)에 기대 초록이 되지 않게 본문까지 본다.
  //   목 판도 같은 답이어야 한다(Proxy가 두 모드 모두 % 경로를 막는다 — 막지 않으면 Next의 HTML 404 쪽이 와 이 줄이 빨강)
  for (const [method, p] of [
    ["POST", "/api/admin/%72eview/reset"],
    ["GET", "/api/admin/%72eview/mails"],
  ]) {
    const r = await fetch(server.base + p, {
      method,
      redirect: "manual",
      headers: {
        cookie: fake,
        ...(method === "POST" ? { "content-type": "application/json" } : {}),
      },
      body: method === "POST" ? "{}" : undefined,
    })
    const text = await r.text()
    if (r.status !== 404 || text !== "")
      failures.push(
        `${method} ${p}(쿠키를 붙여) → ${r.status}${text ? ` 본문 「${text.slice(0, 40)}」` : ""}(기대 404 · 빈 본문 — Next가 넘기지 않음) — 인코딩 경로가 검토 API 막이를 비켜 백엔드로 넘어갔다`
      )
  }
  // 보낸 메일 시험 약속(GET · 1.3.0 — 초대 링크 토큰이 실린 메일): 쿠키 없이 401 · 붙여 404(없는 주소와 같은 답)
  for (const [label, cookie, want] of [
    ["쿠키 없이", undefined, 401],
    ["쿠키를 붙여", fake, 404],
  ]) {
    const got = await fetch(server.base + "/api/admin/review/mails", {
      redirect: "manual",
      headers: cookie ? { cookie } : {},
    }).then(async (r) => (await r.arrayBuffer(), r.status))
    if (got !== want)
      failures.push(
        `GET /api/admin/review/mails(${label}) → ${got}(기대 ${want}) — 일반 빌드에서 보낸 메일(초대 링크 토큰)이 열려 있다`
      )
  }
  const login = await post("/api/admin/session", { body: ACCOUNT })
  if (MISPAIRED) {
    if (login === 204)
      expected.push(
        `견본 계정 ${ACCOUNT.email} 로그인 204 — 백엔드가 검토 모드(백엔드 몫 · 배포 형태에서는 시작 멈춤 BE-02)`
      )
    else
      failures.push(
        `POST /api/admin/session(견본 계정) → ${login}(잘못 짝지은 판은 204 — 백엔드가 검토 모드가 아니다: 이 판이 아님)`
      )
  } else if (login !== 401)
    failures.push(
      `POST /api/admin/session(견본 계정 ${ACCOUNT.email}) → ${login}(기대 401) — 일반 빌드에서 견본 계정으로 들어온다`
    )

  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    // 문서 전체의 글 + 열린 창 수 + 검토 막대 — 창은 main 밖(포털)에 그려지므로 문서 전체를 본다. 처음 상태로 여는 창은 하이드레이션 뒤라 조금 기다린다
    const look = async (p) => {
      const res = await page.goto(server.base + p, { waitUntil: "load" })
      await page.waitForTimeout(800)
      looked++
      const html = await page.content()
      return {
        status: res?.status(),
        url: new URL(page.url()).pathname,
        ...(await page.evaluate(() => ({
          text: document.body.innerText.replace(/\s+/g, " "),
          dialogs: document.querySelectorAll("[role=dialog],[role=alertdialog]")
            .length,
          bar: document.querySelectorAll("[data-slot=review-bar]").length,
        }))),
        secret: html.includes(ACCOUNT.password) || html.includes("견본 계정"),
      }
    }
    const plain = await look("/login")
    const seen = [
      ["/login", plain],
      ["/invite", await look("/invite")],
    ]
    for (const s of STATES) {
      const p = `/login?state=${s}`
      const r = await look(p)
      seen.push([p, r])
      if (r.text !== plain.text || r.dialogs !== plain.dialogs)
        failures.push(
          `${p}: ?state=가 화면을 바꾼다${r.dialogs !== plain.dialogs ? `(열린 창 ${plain.dialogs} → ${r.dialogs})` : ""} — 일반 빌드에서는 무시해야 한다(reviewState()로 읽는가)`
        )
    }
    for (const p of SHELL) {
      const r = await look(p)
      seen.push([p, r])
      if (r.url !== "/login")
        failures.push(
          `${p}: 세션 없이 로그인 쪽으로 가지 않았다(${r.url} · ${r.status})`
        )
    }
    for (const [p, r] of seen) {
      if (r.bar) failures.push(`${p}: 검토 막대가 보인다`)
      if (r.secret)
        failures.push(`${p}: 견본 계정 안내 · 비밀번호가 문서에 있다`)
    }
  } finally {
    await browser.close()
  }
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  await server.stop()
}

if (failures.length) {
  console.error(
    `일반 빌드 스위치 검사 실패 ${failures.length}건 (검토 빌드 뒤에 돌렸는가 — pnpm build 뒤에 돈다)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `일반 빌드 스위치 검사 통과${MISPAIRED ? `(잘못 짝지은 판 — 검토 모드 백엔드 · 기대 빨강 ${expected.length}: ${expected.join(" · ")})` : ""}(실행 env NEXT_PUBLIC_REVIEW=1) — 검토 API 4곳(어드민 둘 · 사용자 웹 둘)이 없는 주소와 같은 답 · 인코딩 경로 둘은 Next가 넘기지 않음(쿠키 없이 401 · 쿠키 붙여 404) · 견본 계정 ${MISPAIRED ? "204(기대 빨강)" : "401"} · 검토 막대 · 견본 안내 없음(${looked}쪽) · 상태 스위치 무시(/login × ${STATES.join(" · ")})`
)
