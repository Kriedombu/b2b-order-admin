// 목 API 연기 시험 — 세션(로그인 · 시도 제한 429 · 로그아웃 · 401 · 거래처 쿠키 401) · 경로 보호 ·
// 플랫폼(역할 403 · 관리자 초대 · 초대 수락 · 다시 보내기(1.3.0) · 역할 · 비활성화 · 자기 자신 409 · 감사 기록이 저절로 쌓임 · 거르기 · 내 이름 · 비밀번호) ·
// 업무 화면 단위들 · 상품 사진(1.4.0 — 올리기 · 바꾸기(replace) · 고치기 · 거절 · 동시 고치기 · 엑셀 지문 · 1.5.0 대표는 순서와 따로 — cover · baseCover · 동시 대표 바꾸기). 판정은 종료 코드(어드민 시안 scripts/smoke-api.mjs를 옮겨 더했다)
//   node scripts/smoke-api.mjs (pnpm smoke:api) — 서버는 이 스크립트가 띄우고 끈다(scripts/lib/server.mjs)
// 응답마다 계약과 대조한다(scripts/lib/contract-check.mjs — 상태 코드 · 본문 형식 · 스키마). 기대에 적지 않은 칸이 계약과 달라도 잡는다(W3 AD-02)
//   검토 상태 스위치(x-review-state — 500 · 빈 목록 …)는 검토 모드의 도구라 대조하지 않는다(W3 「어드민에」 §2)
// 이 파일은 판정 표다 — 고치면 판정 표 잠금(contract/lock.json · pnpm check:lock)도 같은 커밋에
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import { buyerRequote } from "./lib/buyer.mjs"
import { contractChecker } from "./lib/contract-check.mjs"
import { startServer } from "./lib/server.mjs"

const { base, stop } = await startServer("api")
const ACCOUNT = { email: "admin@example.com", password: "admin1234" }
let cookie = null
const checkContract = contractChecker()
/** 계약과 다른 응답 — 시험 줄마다 모아 그 줄을 실패시킨다 */
let offContract = []

const j = async (url, init = {}) => {
  const headers = { ...init.headers }
  if (cookie && init.cookie !== false) headers.cookie = cookie
  const r = await fetch(base + url, { redirect: "manual", ...init, headers })
  const text = await r.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {}
  // 화면 주소(/login · /admins …)는 계약 밖 — API만
  if (url.startsWith("/api/") && !headers["x-review-state"]) {
    const method = init.method ?? "GET"
    const off = checkContract(
      method,
      url,
      r.status,
      r.headers.get("content-type"),
      body ?? (text ? text : null)
    )
    if (off === null) offContract.push(`${method} ${url} — 계약에 없는 주소`)
    else offContract.push(...off.map((m) => `${method} ${url} — ${m}`))
  }
  return { status: r.status, body, headers: r.headers }
}
const send = (method, url, body, extra = {}) =>
  j(url, {
    method,
    headers: {
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const login = (email, password) =>
  send("POST", "/api/admin/session", { email, password, remember: false })
const review = (state) => ({ "x-review-state": state })
const cookieOf = (r) => r.headers.getSetCookie()[0]?.split(";")[0] ?? null

let n = 0
let all = 0
let index = 0
// SMOKE_PART=1 · 2 — 판정 표를 둘로 나눠 돈다(한 번에 3분 넘게 걸려 명령 하나 3분 상한에 걸림 · 6차 고침 사이클).
//   1 = 앞 SMOKE_SPLIT줄(기본 54) · 2 = 로그인 줄(「목 리셋 → 잠금 풀림」 — 쿠키) + 나머지. 둘 다 0이어야 전체 통과와 같다
const SPLIT = Number(process.env.SMOKE_SPLIT ?? 54)
const inPart = (name, i) =>
  process.env.SMOKE_PART === "1"
    ? i < SPLIT
    : process.env.SMOKE_PART === "2"
      ? i >= SPLIT || name.startsWith("목 리셋 → 잠금 풀림")
      : true
const test = async (name, fn) => {
  if (!inPart(name, index++)) return
  // SMOKE_GREP=<글> — 이름에 그 글이 든 줄만(1.10.0 묶음을 나눠 잴 때 · 전체 판정은 늘 전부)
  if (process.env.SMOKE_GREP && !name.includes(process.env.SMOKE_GREP)) return
  all++
  offContract = []
  try {
    await fn()
    if (offContract.length)
      throw new Error(
        `계약과 다른 응답 ${offContract.length}건\n  - ${[...new Set(offContract)].slice(0, 8).join("\n  - ")}`
      )
    n++
    console.log("✓", name)
  } catch (e) {
    console.log("✗", name, "—", e.message)
    process.exitCode = 1
  }
}

try {
  await send("POST", "/api/admin/review/reset")

  // ── 세션 · 경로 보호 ─────────────────────────────────────────────
  await test("세션 없이 GET /api/admin/me · staff · audit → 401 problem+json(type은 상대 주소 /problems/…)", async () => {
    for (const u of ["/api/admin/me", "/api/admin/staff", "/api/admin/audit"]) {
      const r = await j(u)
      assert.equal(r.status, 401, u)
      assert.match(r.headers.get("content-type"), /problem\+json/)
      assert.equal(r.body.code, "UNAUTHORIZED")
      assert.match(r.body.type, /^\/problems\//)
    }
  })
  await test("세션 없이 쪽 → /login?from=<경로+쿼리> · 없는 주소도 로그인으로", async () => {
    const r = await j("/admins?status=invited")
    assert.equal(r.status, 307)
    const to = new URL(r.headers.get("location"), base)
    assert.equal(to.pathname, "/login")
    assert.equal(to.searchParams.get("from"), "/admins?status=invited")
    const nf = await j("/nothing-here")
    assert.equal(new URL(nf.headers.get("location"), base).pathname, "/login")
  })
  await test("손으로 만든 쿠키 → 401(세션표에 없음) · 거래처 세션 쿠키(session)로는 어드민 API 401(검수 7-6)", async () => {
    const r = await j("/api/admin/me", {
      headers: { cookie: "admin_session=forged" },
    })
    assert.equal(r.status, 401)
    const buyer = await j("/api/admin/me", {
      headers: { cookie: "session=buyer-session-token" },
    })
    assert.equal(buyer.status, 401)
  })
  await test("틀린 비밀번호 → 401 INVALID_CREDENTIALS · 남은 시도 4", async () => {
    const r = await login(ACCOUNT.email, "wrong")
    assert.equal(r.status, 401)
    assert.equal(r.body.code, "INVALID_CREDENTIALS")
    assert.equal(r.body.remaining, 4)
  })
  await test("같은 아이디 5번 틀림 → 429 + Retry-After · 이유와 다음 할 일 · 맞는 비밀번호도 429", async () => {
    for (let i = 2; i <= 4; i++)
      assert.equal((await login(ACCOUNT.email, "wrong")).status, 401)
    const r = await login(ACCOUNT.email.toUpperCase(), "wrong")
    assert.equal(r.status, 429)
    assert.equal(r.body.code, "TOO_MANY_ATTEMPTS")
    assert.ok(r.body.retryAfter > 0 && Number(r.headers.get("retry-after")) > 0)
    assert.match(r.body.detail, /분 뒤 다시 시도/)
    assert.equal((await login(ACCOUNT.email, ACCOUNT.password)).status, 429)
  })
  await test("없는 아이디도 같은 401(아이디가 있는지 드러내지 않음)", async () => {
    const r = await login("nobody@example.com", "x")
    assert.equal(r.status, 401)
    assert.equal(r.body.code, "INVALID_CREDENTIALS")
  })
  await test("목 리셋 → 잠금 풀림 → 로그인 204 + HttpOnly 쿠키 · /api/admin/me", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await login(ACCOUNT.email, ACCOUNT.password)
    assert.equal(r.status, 204)
    const set = r.headers.getSetCookie()[0]
    assert.match(set, /^admin_session=/)
    assert.match(set, /HttpOnly/i)
    assert.match(set, /SameSite=Lax/i)
    cookie = cookieOf(r)
    const me = await j("/api/admin/me")
    assert.equal(me.status, 200)
    assert.deepEqual(Object.keys(me.body).sort(), [
      "email",
      "id",
      "name",
      "reauthUntil",
      "role",
    ])
    assert.equal(me.body.role, "super_admin")
    // 비밀번호 다시 확인 창(1.11.0 · 사) — 막 로그인한 세션에는 없다
    assert.equal(me.body.reauthUntil, null)
  })

  // ── 플랫폼 — 역할 · 관리자 계정 · 감사 기록 · 내 계정 ─────────────
  const OPERATOR = { email: "operator@example.com", password: "operator1234" }
  const as = async (c, fn) => {
    const keep = cookie
    cookie = c
    try {
      return await fn()
    } finally {
      cookie = keep
    }
  }
  const loginCookie = async (email, password) => {
    const r = await login(email, password)
    assert.equal(r.status, 204, `${email} 로그인 → ${r.status}`)
    return cookieOf(r)
  }
  const audit = async (q = "") => (await j(`/api/admin/audit${q}`)).body
  /** 거래처 가격 조건 판 번호(계약 1.8.0 AccountDetail.pricingVersion · 라-11) — 가격 바꾸기 요청에 화면이 본 판으로 싣는다 */
  const pv = async (id) =>
    (await j(`/api/admin/accounts/${id}`)).body.pricingVersion
  let opCookie
  await test("운영자 — 관리자 계정 · 감사 기록 API 403(이유 + 다음 할 일) · 내 정보는 200", async () => {
    opCookie = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(opCookie, async () => {
      for (const u of [
        "/api/admin/staff",
        "/api/admin/staff/U-1001",
        "/api/admin/audit",
      ]) {
        const r = await j(u)
        assert.equal(r.status, 403, u)
        assert.equal(r.body.code, "FORBIDDEN")
        assert.match(r.body.detail, /최고 관리자/)
      }
      const inv = await send(
        "POST",
        "/api/admin/staff",
        { name: "x", email: "x@example.com", role: "operator" },
        { "idempotency-key": "k-op" }
      )
      assert.equal(inv.status, 403)
      assert.equal((await j("/api/admin/me")).body.role, "operator")
    })
  })
  await test("로그인 · 로그인 실패가 감사 기록 맨 위에 — 실패는 입력한 이메일", async () => {
    await login("operator@example.com", "wrong")
    const top = (await audit("?size=2")).items
    assert.equal(top[0].action, "session.login_failed")
    assert.equal(top[0].actor.email, "operator@example.com")
    assert.equal(top[1].action, "session.login")
    assert.equal(top[1].target, null)
  })
  await test("관리자 목록 계약 꼴 · 14명 · 거르기(역할 · 상태 · 검색) · 정렬 -lastLoginAt(없음은 맨 뒤) · 틀린 조건 400", async () => {
    const r = await j("/api/admin/staff")
    assert.equal(r.status, 200)
    assert.deepEqual(Object.keys(r.body).sort(), [
      "items",
      "page",
      "size",
      "total",
    ])
    assert.equal(r.body.total, 14)
    assert.ok(!("password" in r.body.items[0]))
    const sup = await j("/api/admin/staff?role=super_admin")
    assert.ok(sup.body.items.every((a) => a.role === "super_admin"))
    const inv = await j("/api/admin/staff?status=invited")
    assert.ok(
      inv.body.total >= 1 && inv.body.items.every((a) => a.status === "invited")
    )
    const q = await j("/api/admin/staff?q=" + encodeURIComponent("하늘"))
    assert.equal(q.body.items[0].email, "admin@example.com")
    const s = (await j("/api/admin/staff?sort=-lastLoginAt&size=100")).body
      .items
    const firstNull = s.findIndex((a) => a.lastLoginAt === null)
    assert.ok(
      firstNull > 0 && s.slice(firstNull).every((a) => a.lastLoginAt === null)
    )
    assert.equal((await j("/api/admin/staff?size=500")).body.size, 100)
    assert.equal((await j("/api/admin/staff?role=root")).status, 400)
    assert.equal((await j("/api/admin/staff?sort=email")).status, 400)
  })
  let invited
  await test("초대 — 키 없음 400 · 칸 오류 422 · 201 초대됨 · 같은 키 두 번 → 한 번 · 같은 이메일 409 · 감사 기록", async () => {
    const body = {
      name: "연기 시험",
      email: "Smoke@Example.com",
      role: "operator",
    }
    assert.equal((await send("POST", "/api/admin/staff", body)).status, 400)
    const bad = await send(
      "POST",
      "/api/admin/staff",
      { name: "", email: "nope", role: "root" },
      { "idempotency-key": "k-inv-bad" }
    )
    assert.equal(bad.status, 422)
    assert.deepEqual(bad.body.errors.map((e) => e.field).sort(), [
      "email",
      "name",
      "role",
    ])
    const a = await send("POST", "/api/admin/staff", body, {
      "idempotency-key": "k-inv",
    })
    const b = await send("POST", "/api/admin/staff", body, {
      "idempotency-key": "k-inv",
    })
    assert.equal(a.status, 201)
    assert.equal(a.body.id, b.body.id)
    assert.equal(a.body.status, "invited")
    assert.equal(a.body.email, "smoke@example.com")
    assert.equal(a.body.lastLoginAt, null)
    invited = a.body.id
    assert.equal((await j("/api/admin/staff")).body.total, 15)
    const dup = await send(
      "POST",
      "/api/admin/staff",
      { ...body, name: "다른" },
      { "idempotency-key": "k-inv2" }
    )
    assert.equal(dup.status, 409)
    assert.equal(dup.body.code, "EMAIL_TAKEN")
    const top = (await audit("?size=1")).items[0]
    assert.equal(top.action, "admin.invite")
    assert.equal(top.target.id, invited)
  })
  // ── 초대 수락(1.3.0 — CC-40 · W6 H-2): 토큰은 초대 메일 본문에만 — 시험 약속 GET /admin/review/mails로 읽는다 ──
  const mailsTo = async (email) =>
    (await j("/api/admin/review/mails", { cookie: false })).body.filter(
      (m) => m.to === email
    )
  const tokenOf = (mail) => mail.body.match(/\/invite#token=([\w-]+)/)?.[1]
  const accept = (token, password) =>
    j("/api/admin/invites/accept", {
      method: "POST",
      cookie: false,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    })
  const resend = (id, key) =>
    send("POST", `/api/admin/staff/${id}/invite`, undefined, {
      "idempotency-key": key,
    })
  await test("초대 수락 — 초대 메일 한 통(받는 사람 · 링크 조각) → 쿠키 없이 수락 204(세션 쿠키 없음) · 아직 초대됨 · 감사 기록(행위자 = 초대받은 사람) → 정한 비밀번호로 로그인 → 활성 · 마지막 로그인", async () => {
    const mails = await mailsTo("smoke@example.com")
    assert.equal(mails.length, 1, "초대 메일 한 통(같은 키 두 번 → 한 번)")
    assert.match(mails[0].subject, /초대/)
    const token = tokenOf(mails[0])
    assert.ok(token, "메일 본문에 /invite#token=")
    const r = await accept(token, "smoke-pass1")
    assert.equal(r.status, 204)
    assert.equal(r.headers.getSetCookie().length, 0)
    assert.equal(
      (await j(`/api/admin/staff/${invited}`)).body.status,
      "invited"
    )
    const top = (await audit("?size=1")).items[0]
    assert.equal(top.action, "admin.accept")
    assert.equal(top.actor.email, "smoke@example.com")
    await loginCookie("smoke@example.com", "smoke-pass1")
    const d = await j(`/api/admin/staff/${invited}`)
    assert.equal(d.body.status, "active")
    assert.ok(d.body.lastLoginAt)
    assert.equal(d.body.recent[0].action, "session.login")
    const again = await accept(token, "smoke-pass2")
    assert.equal(again.status, 409)
    assert.equal(again.body.code, "TOKEN_USED")
  })
  await test("초대 수락 거절 — 본문 꼴 400 · 모르는 토큰 409 TOKEN_EXPIRED · 규칙 어긋남 422(password — 짧음 · 숫자만 · 글자만) · 거절 뒤에도 그 토큰은 씀 · 두 번째 409 TOKEN_USED", async () => {
    const a = await send(
      "POST",
      "/api/admin/staff",
      { name: "수락 거절", email: "smoke2@example.com", role: "operator" },
      { "idempotency-key": "k-inv-acc" }
    )
    assert.equal(a.status, 201)
    const token = tokenOf((await mailsTo("smoke2@example.com"))[0])
    const bad = await j("/api/admin/invites/accept", {
      method: "POST",
      cookie: false,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
    assert.equal(bad.status, 400)
    const unknown = await accept("not-a-real-token", "smoke-pass1")
    assert.equal(unknown.status, 409)
    assert.equal(unknown.body.code, "TOKEN_EXPIRED")
    assert.match(unknown.body.detail, /다시 보내/)
    for (const pw of ["ab12", "12345678", "abcdefgh"]) {
      const r = await accept(token, pw)
      assert.equal(r.status, 422, pw)
      assert.deepEqual(
        r.body.errors.map((e) => e.field),
        ["password"]
      )
    }
    assert.equal((await accept(token, "smoke-pass1")).status, 204)
    assert.equal((await accept(token, "smoke-pass1")).body.code, "TOKEN_USED")
  })
  await test("초대 메일 다시 보내기 — 운영자 403 · 활성 계정 409 NOT_INVITED · 없는 id 404 · 초대됨 200 → 새 메일 · 같은 키 두 번 → 메일 한 통 · 옛 링크 409 TOKEN_EXPIRED · 새 링크 204 · 감사 기록", async () => {
    const op = await as(opCookie, () => resend("U-1005", "k-rs-op"))
    assert.equal(op.status, 403)
    const active = await resend("U-1001", "k-rs-act")
    assert.equal(active.status, 409)
    assert.equal(active.body.code, "NOT_INVITED")
    assert.equal((await resend("U-9999", "k-rs-none")).status, 404)
    const r1 = await resend("U-1005", "k-rs-1")
    assert.equal(r1.status, 200)
    assert.equal(r1.body.status, "invited")
    await resend("U-1005", "k-rs-1")
    const first = await mailsTo("yuna@example.com")
    assert.equal(first.length, 1, "같은 키 두 번 → 메일 한 통")
    const top = (await audit("?size=1")).items[0]
    assert.equal(top.action, "admin.invite")
    assert.equal(top.target.id, "U-1005")
    assert.match(top.summary, /다시 보냄/)
    await resend("U-1005", "k-rs-2")
    const second = await mailsTo("yuna@example.com")
    assert.equal(second.length, 2)
    const old = await accept(tokenOf(second[1]), "yuna-pass1")
    assert.equal(old.status, 409)
    assert.equal(old.body.code, "TOKEN_EXPIRED")
    assert.equal((await accept(tokenOf(second[0]), "yuna-pass1")).status, 204)
  })
  await test("비활성화하면 안 쓴 초대 링크도 못 씀 — 초대 → 비활성화 → 409 TOKEN_EXPIRED → 다시 활성화(초대됨)해도 옛 링크 409 → 다시 보내기의 새 링크 204", async () => {
    const a = await send(
      "POST",
      "/api/admin/staff",
      { name: "끈 초대", email: "smoke3@example.com", role: "operator" },
      { "idempotency-key": "k-inv-off" }
    )
    const id = a.body.id
    const token = tokenOf((await mailsTo("smoke3@example.com"))[0])
    const patch = (status, key) =>
      send(
        "PATCH",
        `/api/admin/staff/${id}`,
        { status },
        { "idempotency-key": key }
      )
    assert.equal((await patch("disabled", "k-off3")).body.status, "disabled")
    assert.equal(
      (await accept(token, "smoke-pass1")).body.code,
      "TOKEN_EXPIRED"
    )
    assert.equal((await patch("active", "k-on3")).body.status, "invited")
    assert.equal(
      (await accept(token, "smoke-pass1")).body.code,
      "TOKEN_EXPIRED"
    )
    await resend(id, "k-rs-3")
    const fresh = tokenOf((await mailsTo("smoke3@example.com"))[0])
    assert.equal((await accept(fresh, "smoke-pass1")).status, 204)
  })
  await test("자기 자신 비활성화 · 역할 내리기 → 409 SELF_LOCKOUT(이유 + 다음 할 일)", async () => {
    for (const body of [{ status: "disabled" }, { role: "operator" }]) {
      const r = await send("PATCH", "/api/admin/staff/U-1001", body, {
        "idempotency-key": "k-self-" + Object.keys(body)[0],
      })
      assert.equal(r.status, 409)
      assert.equal(r.body.code, "SELF_LOCKOUT")
      assert.match(r.body.detail, /다른 최고 관리자/)
    }
  })
  await test("역할 바꾸기 → 감사 기록(바뀐 값) · 비활성화 → 그 사람 세션 401 · 로그인 403 ACCOUNT_DISABLED · 다시 활성화 → 로그인", async () => {
    const role = await send(
      "PATCH",
      "/api/admin/staff/U-1002",
      { role: "super_admin" },
      { "idempotency-key": "k-r1" }
    )
    assert.equal(role.status, 200)
    assert.equal(role.body.role, "super_admin")
    const top = (await audit("?size=1")).items[0]
    assert.equal(top.action, "admin.role")
    assert.match(top.summary, /운영자.*최고 관리자/)
    await send(
      "PATCH",
      "/api/admin/staff/U-1002",
      { role: "operator" },
      { "idempotency-key": "k-r2" }
    )
    const off = await send(
      "PATCH",
      "/api/admin/staff/U-1002",
      { status: "disabled" },
      { "idempotency-key": "k-off" }
    )
    assert.equal(off.body.status, "disabled")
    assert.equal((await as(opCookie, () => j("/api/admin/me"))).status, 401)
    const denied = await login(OPERATOR.email, OPERATOR.password)
    assert.equal(denied.status, 403)
    assert.equal(denied.body.code, "ACCOUNT_DISABLED")
    const on = await send(
      "PATCH",
      "/api/admin/staff/U-1002",
      { status: "active" },
      { "idempotency-key": "k-on" }
    )
    assert.equal(on.body.status, "active")
    assert.equal(
      (await audit("?action=admin.enable&size=1")).items[0].target.id,
      "U-1002"
    )
    opCookie = await loginCookie(OPERATOR.email, OPERATOR.password)
  })
  await test("감사 기록 거르기 — 행위자 · 행동 · 기간(포함) · 최근 것부터 · 틀린 조건 400", async () => {
    const r = await audit("?actor=doyun@example.com&size=100")
    assert.ok(
      r.total > 0 && r.items.every((e) => e.actor.email === "doyun@example.com")
    )
    const day = await audit("?from=2026-10-01&to=2026-10-07&size=100")
    assert.ok(day.total > 0)
    for (const e of day.items) {
      const d = new Date(Date.parse(e.at) + 9 * 3600_000)
        .toISOString()
        .slice(0, 10)
      assert.ok(d >= "2026-10-01" && d <= "2026-10-07", d)
    }
    const all = (await audit("?size=100")).items
    for (let i = 1; i < all.length; i++)
      assert.ok(Date.parse(all[i - 1].at) >= Date.parse(all[i].at))
    assert.equal(
      (await j("/api/admin/audit?from=2026-10-09&to=2026-10-01")).status,
      400
    )
    assert.equal((await j("/api/admin/audit?action=item.burn")).status, 400)
    assert.equal((await j("/api/admin/audit?from=10/01")).status, 400)
  })
  await test("내 이름 바꾸기 → /api/admin/me · 감사 기록 / 빈 이름 422", async () => {
    const r = await send(
      "PATCH",
      "/api/admin/me",
      { name: "김하늘2" },
      { "idempotency-key": "k-me" }
    )
    assert.equal(r.status, 200)
    assert.equal((await j("/api/admin/me")).body.name, "김하늘2")
    assert.equal((await audit("?size=1")).items[0].action, "me.update")
    const bad = await send(
      "PATCH",
      "/api/admin/me",
      { name: " " },
      { "idempotency-key": "k-me2" }
    )
    assert.equal(bad.status, 422)
    assert.equal(bad.body.errors[0].field, "name")
  })
  await test("비밀번호 바꾸기 — 지금 비밀번호 틀림 422(current) · 약함 422(next) · 204 → 다른 세션 401 · 이 세션 200 · 새 비밀번호로 로그인", async () => {
    const other = await loginCookie(ACCOUNT.email, ACCOUNT.password)
    const wrong = await send(
      "POST",
      "/api/admin/me/password",
      { current: "nope", next: "abcd1234" },
      { "idempotency-key": "k-pw1" }
    )
    assert.equal(wrong.status, 422)
    assert.equal(wrong.body.errors[0].field, "current")
    const weak = await send(
      "POST",
      "/api/admin/me/password",
      { current: ACCOUNT.password, next: "short" },
      { "idempotency-key": "k-pw2" }
    )
    assert.equal(weak.status, 422)
    assert.equal(weak.body.errors[0].field, "next")
    const same = await send(
      "POST",
      "/api/admin/me/password",
      { current: ACCOUNT.password, next: ACCOUNT.password },
      { "idempotency-key": "k-pw3" }
    )
    assert.equal(same.status, 422)
    const okr = await send(
      "POST",
      "/api/admin/me/password",
      { current: ACCOUNT.password, next: "newpass99" },
      { "idempotency-key": "k-pw4" }
    )
    assert.equal(okr.status, 204)
    assert.equal((await as(other, () => j("/api/admin/me"))).status, 401)
    assert.equal((await j("/api/admin/me")).status, 200)
    assert.equal((await login(ACCOUNT.email, "newpass99")).status, 204)
    assert.equal((await audit("?action=me.password&size=1")).total, 1)
  })
  await test("검토 상태 — 관리자 · 감사 기록 error → 500 · none → 0 · long → 긴 이름", async () => {
    assert.equal(
      (await j("/api/admin/staff", { headers: review("error") })).status,
      500
    )
    assert.equal(
      (await j("/api/admin/audit", { headers: review("none") })).body.total,
      0
    )
    const long = await j("/api/admin/staff", { headers: review("long") })
    assert.ok(long.body.items.some((a) => a.name.length > 20))
  })
  // ── 업무 — 가입 신청(M02) ──────────────────────────────────────
  await test("가입 신청 목록 계약 꼴 · 승인 대기 · 반려 2건 · 기본 정렬 오래된 신청부터 · 거르기 · 사업자번호 검색 · 틀린 조건 400", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await j("/api/admin/signups")
    assert.equal(r.status, 200)
    assert.deepEqual(Object.keys(r.body).sort(), [
      "items",
      "page",
      "size",
      "total",
    ])
    assert.equal(r.body.total, 2)
    assert.deepEqual(Object.keys(r.body.items[0]).sort(), [
      "appliedAt",
      "bizNo",
      "companyName",
      "id",
      "managerName",
      "resubmitted",
      "status",
    ])
    const at = r.body.items.map((x) => Date.parse(x.appliedAt))
    assert.ok(at[0] <= at[1], "오래된 신청이 먼저")
    assert.equal(
      (await j("/api/admin/signups?sort=-appliedAt")).body.items[0].id,
      r.body.items[1].id
    )
    const pend = await j("/api/admin/signups?status=pending")
    assert.ok(pend.body.total === 1 && pend.body.items[0].id === "acc-saebom")
    const no = r.body.items.find((x) => x.id === "acc-saebom").bizNo
    const byNo = await j(
      "/api/admin/signups?q=" +
        encodeURIComponent(`${no.slice(0, 3)}-${no.slice(3, 5)}`)
    )
    assert.ok(byNo.body.items.some((x) => x.id === "acc-saebom"))
    assert.equal((await j("/api/admin/signups?status=approved")).status, 400)
    assert.equal((await j("/api/admin/signups?sort=name")).status, 400)
    const many = await j("/api/admin/signups?size=500", {
      headers: review("many"),
    })
    assert.ok(many.body.total === 63 && many.body.size === 100)
  })
  await test("가입 신청 상세 — 담당자 · 사업자등록증 · 보면 감사 기록 「가입 신청 조회」(30분 안 다시 열면 한 줄 — 6차 #28) · 승인된 계정 · 없는 id 404", async () => {
    const before = (await audit("?action=signup.view")).total
    const d = await j("/api/admin/signups/acc-saebom")
    await j("/api/admin/signups/acc-saebom")
    assert.equal(d.status, 200)
    assert.equal(d.body.status, "pending")
    assert.ok(d.body.manager.phone && d.body.company.ceo && d.body.bizCert.url)
    const top = (await audit("?action=signup.view&size=1")).items[0]
    assert.equal(top.target.id, "acc-saebom")
    assert.equal((await audit("?action=signup.view")).total, before + 1)
    assert.equal((await j("/api/admin/signups/acc-hanbit")).status, 404)
    assert.equal((await j("/api/admin/signups/acc-none")).status, 404)
    const rej = await j("/api/admin/signups/acc-mirae")
    assert.ok(rej.body.status === "rejected" && rej.body.rejectReason)
  })
  await test("사업자등록증 파일 — inline · 견본 SVG · 응답만의 CSP · 감사 기록 「사업자등록증 열람」 · 세션 없이 401", async () => {
    const f = await fetch(base + "/api/admin/signups/acc-saebom/biz-cert", {
      headers: { cookie },
    })
    assert.equal(f.status, 200)
    assert.match(f.headers.get("content-type"), /image\/svg\+xml/)
    assert.equal(f.headers.get("content-disposition"), "inline")
    assert.match(
      f.headers.get("content-security-policy") ?? "",
      /default-src 'none'/
    )
    assert.match(await f.text(), /사업자등록증/)
    assert.equal(
      (await audit("?action=signup.file&size=1")).items[0].target.id,
      "acc-saebom"
    )
    assert.equal(
      (await fetch(base + "/api/admin/signups/acc-saebom/biz-cert")).status,
      401
    )
  })
  await test("반려 — 사유 없음 · 1자 → 422(reason) · 이미 반려된 신청 → 409 SIGNUP_NOT_PENDING · approve 빠짐 → 400", async () => {
    const empty = await send(
      "POST",
      "/api/admin/signups/acc-saebom/decide",
      { approve: false, reason: " " },
      { "idempotency-key": "k-sg1" }
    )
    assert.equal(empty.status, 422)
    assert.equal(empty.body.errors[0].field, "reason")
    const one = await send(
      "POST",
      "/api/admin/signups/acc-saebom/decide",
      { approve: false, reason: "x" },
      { "idempotency-key": "k-sg2" }
    )
    assert.equal(one.status, 422)
    const done = await send(
      "POST",
      "/api/admin/signups/acc-mirae/decide",
      { approve: true, grade: "B" },
      { "idempotency-key": "k-sg3" }
    )
    assert.equal(done.status, 409)
    assert.equal(done.body.code, "SIGNUP_NOT_PENDING")
    assert.match(done.body.detail, /다시 신청/)
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/signups/acc-saebom/decide",
          { grade: "B" },
          { "idempotency-key": "k-sg4" }
        )
      ).status,
      400
    )
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/signups/acc-none/decide",
          { approve: true },
          { "idempotency-key": "k-sg5" }
        )
      ).status,
      404
    )
  })
  await test("승인 — 없는 등급 422(grade) · 운영자도 승인 · 같은 키 두 번 → 한 번(같은 결과) · 같은 키 다른 본문 422 · 목록에서 빠짐 · 상세 404 · 감사 기록 「가입 승인」 · 다시 승인 409", async () => {
    const bad = await send(
      "POST",
      "/api/admin/signups/acc-saebom/decide",
      { approve: true, grade: "Z" },
      { "idempotency-key": "k-ap0" }
    )
    assert.equal(bad.status, 422)
    assert.equal(bad.body.errors[0].field, "grade")
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    const [a, b] = await as(op, async () => [
      await send(
        "POST",
        "/api/admin/signups/acc-saebom/decide",
        { approve: true, grade: null },
        { "idempotency-key": "k-ap1" }
      ),
      await send(
        "POST",
        "/api/admin/signups/acc-saebom/decide",
        { approve: true, grade: null },
        { "idempotency-key": "k-ap1" }
      ),
    ])
    assert.equal(a.status, 200)
    assert.deepEqual(a.body, {
      id: "acc-saebom",
      status: "approved",
      grade: "B",
      rejectReason: null,
    })
    assert.deepEqual(b.body, a.body)
    const reused = await as(op, () =>
      send(
        "POST",
        "/api/admin/signups/acc-saebom/decide",
        { approve: false, reason: "다른 본문" },
        { "idempotency-key": "k-ap1" }
      )
    )
    assert.equal(reused.status, 422)
    assert.equal(reused.body.code, "IDEMPOTENCY_KEY_REUSED")
    assert.equal((await j("/api/admin/signups")).body.total, 1)
    assert.equal((await j("/api/admin/signups/acc-saebom")).status, 404)
    const top = (await audit("?action=signup.approve&size=1")).items[0]
    assert.equal(top.actor.email, OPERATOR.email)
    assert.match(top.summary, /B 등급/)
    const again = await send(
      "POST",
      "/api/admin/signups/acc-saebom/decide",
      { approve: true },
      { "idempotency-key": "k-ap2" }
    )
    assert.equal(again.status, 409)
  })
  await test("동시 요청 — 같은 신청을 다른 키로 5번 한꺼번에 승인 · 반려 → 성공은 하나 · 나머지 409(3번 되풀이)", async () => {
    for (let round = 0; round < 3; round++) {
      await send("POST", "/api/admin/review/reset")
      const rs = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          send(
            "POST",
            "/api/admin/signups/acc-saebom/decide",
            i % 2
              ? { approve: false, reason: `동시 반려 ${i}` }
              : { approve: true, grade: "A" },
            { "idempotency-key": `k-co-${round}-${i}` }
          )
        )
      )
      assert.equal(
        rs.filter((r) => r.status === 200).length,
        1,
        `round ${round}`
      )
      assert.equal(
        rs.filter((r) => r.status === 409).length,
        4,
        `round ${round}`
      )
    }
  })
  await test("검토 상태 — 가입 신청 목록 empty · none → 0 · long → 긴 상호 · 상세 rejected → 승인 409", async () => {
    await send("POST", "/api/admin/review/reset")
    assert.equal(
      (await j("/api/admin/signups", { headers: review("empty") })).body.total,
      0
    )
    assert.equal(
      (await j("/api/admin/signups", { headers: review("none") })).body.total,
      0
    )
    const long = await j("/api/admin/signups", { headers: review("long") })
    assert.ok(long.body.items.every((x) => x.companyName.length > 20))
    const r = await send(
      "POST",
      "/api/admin/signups/acc-saebom/decide",
      { approve: true },
      { "idempotency-key": "k-rv1", ...review("rejected") }
    )
    assert.equal(r.status, 409)
    assert.equal(
      (await j("/api/admin/signups/acc-saebom")).body.status,
      "pending"
    )
  })
  await test("등급 목록 — A · B · C(권한 셋)", async () => {
    const g = await j("/api/admin/grades")
    assert.equal(g.status, 200)
    assert.deepEqual(
      g.body.map((x) => x.id),
      ["A", "B", "C"]
    )
    assert.deepEqual(Object.keys(g.body[0].permissions).sort(), [
      "card",
      "quote",
      "transfer",
    ])
  })
  // ── 업무 — 거래처 · 가격(M03) ──────────────────────────────────
  const priceOf = async (acc, pid) =>
    (await j(`/api/admin/accounts/${acc}/prices?size=100`)).body.items.find(
      (r) => r.productId === pid
    )
  await test("거래처 목록 계약 꼴 · 거래처 3곳(승인 2 · 정지 1 — 1.10.0 목 데이터 acc-gaon) · 상호순 · 등급 거르기 · 사업자번호 검색 · 틀린 조건 400 · 많음 57", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await j("/api/admin/accounts")
    assert.equal(r.status, 200)
    assert.equal(r.body.total, 3)
    assert.deepEqual(
      r.body.items.map((x) => x.id),
      ["acc-gaon", "acc-dawon", "acc-hanbit"]
    )
    const h = r.body.items[2]
    assert.equal(h.discountRate, 0.075)
    assert.equal(h.contractPriceCount, 8)
    assert.deepEqual(h.offer, {
      mode: "all",
      except: ["gl-0810"],
      categories: [],
    })
    assert.equal(h.offeredCount, 24)
    assert.equal(
      (await j("/api/admin/accounts?grade=C")).body.items[0].id,
      "acc-dawon"
    )
    assert.equal(
      (await j("/api/admin/accounts?sort=-companyName")).body.items[0].id,
      "acc-hanbit"
    )
    const no = h.bizNo
    assert.equal(
      (await j("/api/admin/accounts?q=" + no.slice(0, 5))).body.items[0].id,
      "acc-hanbit"
    )
    assert.equal((await j("/api/admin/accounts?grade=Z")).status, 400)
    assert.equal((await j("/api/admin/accounts?sort=grade")).status, 400)
    assert.equal(
      (await j("/api/admin/accounts", { headers: review("many") })).body.total,
      57
    )
  })
  await test("거래처 상세 — 세금계산서 정보 · 할인율이 걸리는 상품 16 · 최근 주문 5 · 감사 기록 「거래처 조회」 · 승인 전 계정 404", async () => {
    const d = await j("/api/admin/accounts/acc-hanbit")
    assert.equal(d.status, 200)
    assert.equal(d.body.productCount, 26)
    assert.equal(d.body.affectedByDiscount, 16)
    assert.equal(d.body.taxInfo.businessType, "도매 및 소매업")
    assert.equal(d.body.recentOrders.length, 5)
    assert.equal(
      (await audit("?action=account.view&size=1")).items[0].target.id,
      "acc-hanbit"
    )
    assert.equal((await j("/api/admin/accounts/acc-dawon")).body.taxInfo, null)
    assert.equal((await j("/api/admin/accounts/acc-saebom")).status, 404)
    assert.equal((await j("/api/admin/accounts/acc-saebom/prices")).status, 404)
  })
  await test("상품별 가격 — 근거 셋(상품별 공급가 · 할인율 원 미만 버림 · 기본가) · 판매 안 함 · 거르기 · 틀린 조건 400", async () => {
    const all = await j("/api/admin/accounts/acc-hanbit/prices?size=100")
    assert.equal(all.body.total, 26)
    assert.equal(all.body.discountRate, 0.075)
    const c = all.body.items.find((r) => r.productId === "bx-0101")
    assert.deepEqual([c.source, c.price.packPrice], ["contract", 21600])
    const dsc = all.body.items.find((r) => r.productId === "bd-0705")
    assert.deepEqual(
      [dsc.source, dsc.listPrice, dsc.price.packPrice],
      ["discount", 15750, 14568]
    )
    assert.equal(
      all.body.items.find((r) => r.productId === "gl-0810").offered,
      false
    )
    assert.ok(
      all.body.items.every((r, i, a) => i === 0 || a[i - 1].sku <= r.sku)
    )
    assert.equal(
      (await j("/api/admin/accounts/acc-hanbit/prices?only=contract")).body
        .total,
      8
    )
    assert.equal(
      (await j("/api/admin/accounts/acc-dawon/prices?only=blocked")).body.total,
      13
    )
    const list = await priceOf("acc-dawon", "bd-0701")
    assert.equal(list.source, "list")
    assert.equal(
      (await j("/api/admin/accounts/acc-hanbit/prices?only=cheap")).status,
      400
    )
  })
  await test("가격 바꾸기 거절 — 빈 본문 400 · 할인율 1 · 소수 다섯째 자리 · 0원이 되는 할인율(상품별 공급가 상품은 뺌) · 없는 등급 · 판매 안 함 상품 공급가 · 0원 · 빈 분류 422(칸)", async () => {
    const post = async (body, k) =>
      send(
        "POST",
        "/api/admin/accounts/acc-hanbit/pricing",
        { expectedPricingVersion: await pv("acc-hanbit"), ...body },
        { "idempotency-key": k }
      )
    assert.equal((await post({}, "k-pr0")).status, 400)
    const field = async (body, k) => {
      const r = await post(body, k)
      assert.equal(r.status, 422, JSON.stringify(body))
      return r.body.errors[0].field
    }
    assert.equal(await field({ discountRate: 1 }, "k-pr1"), "discountRate")
    assert.equal(
      await field({ discountRate: 0.12345 }, "k-pr2"),
      "discountRate"
    )
    // 공급가가 0원이 되는 할인율(백엔드 rateProblem과 같다 — 판매 중 · 그 거래처 상품별 공급가가 없는 상품만 센다):
    //   99.99%면 기본가 1만 원 미만인 CS-0401(9,850 — 한빛 상품별 공급가 있음 · 빼고) · GL-0802(9,000) → 1개
    const zero = await post({ discountRate: 0.9999 }, "k-pr2z")
    assert.equal(zero.status, 422)
    assert.equal(zero.body.errors[0].field, "discountRate")
    assert.match(
      zero.body.errors[0].message,
      /상품 1개가 0원이 됩니다\(예: GL-0802\)/
    )
    assert.equal(await field({ grade: "Z" }, "k-pr3"), "grade")
    assert.equal(
      await field(
        { contractPrices: [{ productId: "gl-0810", packPrice: 9000 }] },
        "k-pr4"
      ),
      "contractPrices.0"
    )
    assert.equal(
      await field(
        { contractPrices: [{ productId: "bd-0705", packPrice: 0 }] },
        "k-pr5"
      ),
      "contractPrices.0"
    )
    assert.equal(
      await field(
        { offer: { mode: "categories", except: [], categories: [] } },
        "k-pr6"
      ),
      "offer.categories"
    )
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/accounts/acc-saebom/pricing",
          { expectedPricingVersion: 1, discountRate: 0.1 },
          { "idempotency-key": "k-pr7" }
        )
      ).status,
      404
    )
  })
  await test("할인율 7.5% → 5% — 할인가만 바뀜(14,568 → 14,962원) · 상품별 공급가 그대로 · 이미 들어온 주문 금액 그대로(R22) · 같은 키 한 번 · 감사 기록 전 → 뒤", async () => {
    const before = (await j("/api/admin/accounts/acc-hanbit")).body.recentOrders
    const body = {
      expectedPricingVersion: await pv("acc-hanbit"),
      discountRate: 0.05,
    }
    const a = await send(
      "POST",
      "/api/admin/accounts/acc-hanbit/pricing",
      body,
      { "idempotency-key": "k-rate" }
    )
    const b = await send(
      "POST",
      "/api/admin/accounts/acc-hanbit/pricing",
      body,
      { "idempotency-key": "k-rate" }
    )
    assert.equal(a.status, 200)
    assert.deepEqual(b.body, a.body)
    assert.equal(a.body.discountRate, 0.05)
    assert.equal(
      (await priceOf("acc-hanbit", "bd-0705")).price.packPrice,
      14962
    )
    assert.equal(
      (await priceOf("acc-hanbit", "bx-0101")).price.packPrice,
      21600
    )
    assert.deepEqual(a.body.recentOrders, before)
    const top = (await audit("?action=account.pricing&size=1")).items[0]
    assert.match(top.summary, /할인율 7\.5% → 5%/)
    const reused = await send(
      "POST",
      "/api/admin/accounts/acc-hanbit/pricing",
      { ...body, discountRate: 0.06 },
      { "idempotency-key": "k-rate" }
    )
    assert.equal(reused.status, 422)
  })
  await test("가격 조건 판 번호(1.8.0 · 라-11 · 결정 12-5) — 두 창: 먼저 저장 200 · 판 +1 → 옛 판으로 저장 409 PRICING_CHANGED + 지금 조건 · 판 없음 400 · 같은 값이면 판 그대로 · 감사 기록 없음", async () => {
    const url = "/api/admin/accounts/acc-hanbit/pricing"
    const v = await pv("acc-hanbit")
    const a = await send(
      "POST",
      url,
      { expectedPricingVersion: v, discountRate: 0.06 },
      { "Idempotency-Key": "k-pv1" }
    )
    assert.deepEqual([a.status, a.body.pricingVersion], [200, v + 1])
    const b = await send(
      "POST",
      url,
      { expectedPricingVersion: v, discountRate: 0.08 },
      { "Idempotency-Key": "k-pv2" }
    )
    assert.deepEqual([b.status, b.body.code], [409, "PRICING_CHANGED"])
    assert.deepEqual(
      [b.body.current.pricingVersion, b.body.current.discountRate],
      [v + 1, 0.06]
    )
    assert.ok(b.body.current.gradeName)
    assert.equal(
      (
        await send(
          "POST",
          url,
          { discountRate: 0.08 },
          { "Idempotency-Key": "k-pv3" }
        )
      ).status,
      400
    )
    const before = (await audit("?action=account.pricing&size=1")).total
    const same = await send(
      "POST",
      url,
      { expectedPricingVersion: v + 1, discountRate: 0.06 },
      { "Idempotency-Key": "k-pv4" }
    )
    assert.deepEqual([same.status, same.body.pricingVersion], [200, v + 1])
    assert.equal((await audit("?action=account.pricing&size=1")).total, before)
    await send("POST", "/api/admin/review/reset")
  })
  await test("상품별 공급가 정하기 → 근거 contract · 지우기(null) → 할인율로 돌아감 · 판매 막힌 상품은 같은 요청에서 판매를 열면 공급가를 정할 수 있다", async () => {
    const post = async (body, k) =>
      send(
        "POST",
        "/api/admin/accounts/acc-hanbit/pricing",
        { expectedPricingVersion: await pv("acc-hanbit"), ...body },
        { "idempotency-key": k }
      )
    assert.equal(
      (
        await post(
          { contractPrices: [{ productId: "bd-0705", packPrice: 15000 }] },
          "k-cp1"
        )
      ).status,
      200
    )
    assert.deepEqual(
      Object.values(await priceOf("acc-hanbit", "bd-0705")).length > 0,
      true
    )
    let r = await priceOf("acc-hanbit", "bd-0705")
    assert.deepEqual(
      [r.source, r.price.packPrice, r.contractPrice],
      ["contract", 15000, 15000]
    )
    assert.match(
      (await audit("?action=account.pricing&size=1")).items[0].summary,
      /BD-0705 공급가 없음 → 15,000원/
    )
    assert.equal(
      (
        await post(
          { contractPrices: [{ productId: "bd-0705", packPrice: null }] },
          "k-cp2"
        )
      ).status,
      200
    )
    r = await priceOf("acc-hanbit", "bd-0705")
    assert.equal(r.source, "discount")
    const both = await post(
      {
        offer: { mode: "all", except: [], categories: [] },
        contractPrices: [{ productId: "gl-0810", packPrice: 9000 }],
      },
      "k-cp3"
    )
    assert.equal(both.status, 200)
    assert.equal(both.body.offeredCount, 25)
    r = await priceOf("acc-hanbit", "gl-0810")
    assert.deepEqual(
      [r.offered, r.source, r.price.packPrice],
      [true, "contract", 9000]
    )
    assert.match(
      (await audit("?action=account.pricing&size=1")).items[0].summary,
      /판매 가능 상품 24개 → 25개/
    )
  })
  // ── 업무 — 등급 · 권한(M04) ────────────────────────────────────
  await test("등급 목록 A · B · C + 거래처 수 · 더하기(키 필수 · 이름 고유 · 결제 수단 하나는 422) · 고치기 · 거래처 있으면 지우기 409 · 없으면 204 · 감사 기록", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await j("/api/admin/grades")
    assert.equal(r.status, 200)
    assert.deepEqual(
      r.body.map((g) => [g.id, g.accountCount]),
      [
        ["A", 1],
        ["B", 0],
        ["C", 1],
      ]
    )
    const body = {
      name: "D 등급",
      permissions: { quote: false, card: true, transfer: false },
    }
    assert.equal((await send("POST", "/api/admin/grades", body)).status, 400)
    const bad = await send(
      "POST",
      "/api/admin/grades",
      {
        name: "A 등급",
        permissions: { quote: true, card: false, transfer: false },
      },
      { "Idempotency-Key": "k-g0" }
    )
    assert.equal(bad.status, 422)
    assert.deepEqual(bad.body.errors.map((e) => e.field).sort(), [
      "name",
      "permissions",
    ])
    const c = await send("POST", "/api/admin/grades", body, {
      "Idempotency-Key": "k-g1",
    })
    assert.equal(c.status, 201)
    assert.equal(c.body.accountCount, 0)
    const again = await send("POST", "/api/admin/grades", body, {
      "Idempotency-Key": "k-g1",
    })
    assert.equal(again.body.id, c.body.id)
    assert.equal((await j("/api/admin/grades")).body.length, 4)
    const u = await send(
      "PATCH",
      `/api/admin/grades/${c.body.id}`,
      { permissions: { quote: true, card: true, transfer: true } },
      { "Idempotency-Key": "k-g2" }
    )
    assert.equal(u.status, 200)
    assert.equal(u.body.permissions.quote, true)
    const inUse = await send("DELETE", "/api/admin/grades/A", undefined, {
      "Idempotency-Key": "k-g3",
    })
    assert.equal(inUse.status, 409)
    assert.equal(inUse.body.code, "GRADE_IN_USE")
    assert.equal(inUse.body.count, 1)
    // 기본 등급(가입 승인에서 grade를 빼면 붙는 B)은 거래처 수와 상관없이 못 지운다 — count는 그 등급 계정 모두(1.10.0 목 데이터 정지 거래처 acc-gaon B · 승인 거래처는 0)
    const dflt = await send("DELETE", "/api/admin/grades/B", undefined, {
      "Idempotency-Key": "k-g3b",
    })
    assert.equal(dflt.status, 409)
    assert.equal(dflt.body.code, "GRADE_DEFAULT")
    assert.equal(dflt.body.count, 1)
    assert.equal(
      (
        await send("DELETE", `/api/admin/grades/${c.body.id}`, undefined, {
          "Idempotency-Key": "k-g4",
        })
      ).status,
      204
    )
    assert.equal((await j("/api/admin/grades")).body.length, 3)
    assert.equal((await audit("?action=grade.delete&size=1")).items.length, 1)
    assert.match(
      (await audit("?action=grade.update&size=1")).items[0].summary,
      /견적 요청/
    )
  })
  await test("등급 이름 바꾸기 → 그 등급 거래처에 바로(거래처 목록 · 상세의 등급 이름) · 빈 PATCH 400 · 없는 등급 404", async () => {
    const r = await send(
      "PATCH",
      "/api/admin/grades/C",
      { name: "C 일반" },
      { "Idempotency-Key": "k-g5" }
    )
    assert.equal(r.status, 200)
    assert.equal(
      (await j("/api/admin/accounts/acc-dawon")).body.gradeName,
      "C 일반"
    )
    assert.equal((await send("PATCH", "/api/admin/grades/C", {})).status, 400)
    assert.equal(
      (await send("PATCH", "/api/admin/grades/Z", { name: "Z" })).status,
      404
    )
    await send("POST", "/api/admin/review/reset")
  })

  // ── 업무 — 상품 · 분류(M05) ────────────────────────────────────
  await test("상품 목록 계약 꼴 · 26개 품번순 · 검색 · 분류 · 재고 · 판매 거르기 · 정렬 · 틀린 조건 400 · 많음 140", async () => {
    const r = await j("/api/admin/products")
    assert.equal(r.status, 200)
    assert.equal(r.body.total, 26)
    const skus = r.body.items.map((x) => x.sku)
    assert.deepEqual(skus, [...skus].sort())
    const b = r.body.items.find((x) => x.id === "bx-0101")
    assert.deepEqual(
      [b.categoryName, b.stockLevel, b.listPrice],
      ["골판지 박스", "in", 24000]
    )
    assert.equal((await j("/api/admin/products?category=box")).body.total, 5)
    assert.equal(
      (await j("/api/admin/products?sale=discontinued")).body.items[0].id,
      "tp-0299"
    )
    assert.equal(
      (await j("/api/admin/products?q=bx-0103")).body.items[0].id,
      "bx-0103"
    )
    const desc = (await j("/api/admin/products?sort=-listPrice&size=100")).body
      .items
    assert.ok(desc[0].listPrice >= desc[desc.length - 1].listPrice)
    const ids = async (q) =>
      (await j("/api/admin/products?size=100&" + q)).body.items.map((x) => x.id)
    assert.deepEqual(await ids("stock=out"), ["gl-0802", "ml-0310", "tp-0299"])
    // 적음 = 적음 기준 「이하」 — BX-0105(12 · 기준 20 이하)는 들고 BX-0101(400)은 빠진다
    assert.deepEqual(await ids("stock=low"), [
      "bx-0105",
      "fm-0502",
      "gl-0810",
      "tp-0320",
    ])
    for (const q of ["category=zz", "stock=many", "sale=on", "sort=price"])
      assert.equal((await j("/api/admin/products?" + q)).status, 400, q)
    assert.equal(
      (await j("/api/admin/products", { headers: review("many") })).body.total,
      140
    )
  })
  await test("상품 상세 — 살 수 있는 거래처 2 · 상품별 공급가 1 · 기본가가 걸리는 1 · 없는 상품 404", async () => {
    const d = (await j("/api/admin/products/bx-0101")).body
    assert.deepEqual(
      [d.offeredAccountCount, d.contractAccountCount, d.listPriceAffects],
      [2, 1, 1]
    )
    assert.equal((await j("/api/admin/products/nope")).status, 404)
  })
  await test("상품 만들기 — 키 필수 · 품번 꼴 · MOQ는 주문 단위의 배수 422 · 있는 품번 409 · 201 + 같은 키 한 번 · 감사 기록", async () => {
    const body = {
      sku: "BX-0901",
      name: "시험 박스",
      categoryId: "box",
      spec: "100 × 100 × 100mm",
      pack: { per: 10, unit: "개" },
      moq: 4,
      step: 2,
      listPrice: 5000,
      stockQty: 50,
      lowStock: 10,
    }
    assert.equal((await send("POST", "/api/admin/products", body)).status, 400)
    const bad = await send(
      "POST",
      "/api/admin/products",
      { ...body, sku: "bx901", moq: 3, pack: { per: 10, unit: "" } },
      { "Idempotency-Key": "k-p0" }
    )
    assert.equal(bad.status, 422)
    // 묶음은 낱개 수 · 낱개 이름을 따로(틀린 칸에 붙게) · 조사는 받침으로(「단위 2면」)
    assert.deepEqual(
      bad.body.errors.map((e) => e.field),
      ["sku", "pack.unit", "moq"]
    )
    assert.match(bad.body.errors[2].message, /^MOQ 3은 .*단위 2면 MOQ 2/)
    const taken = await send(
      "POST",
      "/api/admin/products",
      { ...body, sku: "BX-0101" },
      { "Idempotency-Key": "k-p1" }
    )
    assert.equal(taken.status, 409)
    assert.equal(taken.body.code, "SKU_TAKEN")
    const c = await send("POST", "/api/admin/products", body, {
      "Idempotency-Key": "k-p2",
    })
    assert.equal(c.status, 201)
    assert.equal(c.body.id, "bx-0901")
    assert.equal(c.body.returnable, true)
    assert.equal(c.body.discontinued, false)
    // 「전체 상품」 거래처(acc-hanbit) · 「골판지 박스」 분류 거래처(acc-dawon) 모두에 바로 열린다
    assert.equal(c.body.offeredAccountCount, 2)
    await send("POST", "/api/admin/products", body, {
      "Idempotency-Key": "k-p2",
    })
    assert.equal((await j("/api/admin/products")).body.total, 27)
    assert.match(
      (await audit("?action=product.create&size=1")).items[0].summary,
      /기본가 5,000원/
    )
  })
  await test("상품 고치기 — 품번 400 · MOQ 배수는 바뀐 뒤 값으로 422 · 재고 0이면 없음 · 판매 중지 → 거래처 가격 표 「판매 안 함」은 아님(상품 쪽 표시)", async () => {
    assert.equal(
      (await send("PATCH", "/api/admin/products/bx-0101", { sku: "BX-0102" }))
        .status,
      400
    )
    const bad = await send("PATCH", "/api/admin/products/bx-0101", { step: 3 })
    assert.equal(bad.status, 422)
    assert.equal(bad.body.errors[0].field, "moq")
    const ok1 = await send("PATCH", "/api/admin/products/bx-0101", {
      moq: 6,
      step: 3,
    })
    assert.equal(ok1.status, 200)
    assert.deepEqual([ok1.body.moq, ok1.body.step], [6, 3])
    const out = await send("PATCH", "/api/admin/products/bx-0101", {
      stockQty: 0,
    })
    assert.equal(out.body.stockLevel, "out")
    const stop = await send("PATCH", "/api/admin/products/bx-0101", {
      discontinued: true,
    })
    assert.equal(stop.body.discontinued, true)
    // 판매 중지는 상품 쪽 표시 — 거래처의 판매 가능 상품(뺄 상품)은 그대로, 가격 표 행은 판매 중지로 보인다
    const row = await priceOf("acc-hanbit", "bx-0101")
    assert.deepEqual([row.offered, row.discontinued], [true, true])
    assert.deepEqual(
      (await j("/api/admin/accounts/acc-hanbit")).body.offer.except,
      ["gl-0810"]
    )
    assert.match(
      (await audit("?action=product.update&size=1")).items[0].summary,
      /판매 중지 끔 → 켬/
    )
  })
  await test("기본가 바꾸기 — 상품별 공급가 없는 거래처만 바뀜(할인율은 새 기본가에 · 원 미만 버림) · 공급가 거래처 그대로 · 주문 금액 그대로(R22) · 감사 기록 product.price", async () => {
    await send("POST", "/api/admin/review/reset")
    // 다원상사의 주문 or-21에 BX-0103이 들었다 — 다원상사는 기본가 그대로라 실제로 가격이 바뀌는 거래처
    const ordersBefore = JSON.stringify(
      (await j("/api/admin/accounts/acc-dawon")).body.recentOrders
    )
    assert.match(ordersBefore, /"or-21"/)
    const d0 = (await j("/api/admin/products/bx-0103")).body
    assert.equal(d0.listPriceAffects, 2)
    const r = await send(
      "PATCH",
      "/api/admin/products/bx-0103",
      { listPrice: 30001 },
      { "Idempotency-Key": "k-lp" }
    )
    assert.equal(r.status, 200)
    const h = await priceOf("acc-hanbit", "bx-0103")
    assert.deepEqual(
      [h.source, h.price.packPrice],
      ["discount", Math.floor((30001 * 9250) / 10000)]
    )
    const dw = await priceOf("acc-dawon", "bx-0103")
    assert.deepEqual([dw.source, dw.price.packPrice], ["list", 30001])
    await send("PATCH", "/api/admin/products/bx-0101", { listPrice: 99000 })
    const kept = await priceOf("acc-hanbit", "bx-0101")
    assert.deepEqual([kept.source, kept.price.packPrice], ["contract", 21600])
    assert.equal(
      JSON.stringify(
        (await j("/api/admin/accounts/acc-dawon")).body.recentOrders
      ),
      ordersBefore
    )
    assert.match(
      (await audit("?action=product.price&size=2")).items[1].summary,
      /27,000원 → 30,001원/
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("분류 — 정한 순서 8 + 상품 수 · 더하기(이름 고유 · 아이콘은 목록에서 422) · 자리 옮기기 · 상품 있으면 지우기 409 · 없으면 204 · 고른 분류 거래처에서도 빠짐", async () => {
    const r = await j("/api/admin/categories")
    assert.equal(r.status, 200)
    assert.equal(r.body.length, 8)
    assert.deepEqual(r.body[0], {
      id: "box",
      name: "골판지 박스",
      icon: "box",
      productCount: 5,
    })
    assert.equal(
      (await send("POST", "/api/admin/categories", { name: "끈", icon: "box" }))
        .status,
      400
    )
    const bad = await send(
      "POST",
      "/api/admin/categories",
      { name: "완충재", icon: "rocket" },
      { "Idempotency-Key": "k-c0" }
    )
    assert.equal(bad.status, 422)
    assert.deepEqual(
      bad.body.errors.map((e) => e.field),
      ["name", "icon"]
    )
    const c = await send(
      "POST",
      "/api/admin/categories",
      { name: "포장 끈", icon: "band" },
      { "Idempotency-Key": "k-c1" }
    )
    assert.equal(c.status, 201)
    assert.equal(c.body.productCount, 0)
    const id = c.body.id
    const mv = await send("PATCH", `/api/admin/categories/${id}`, {
      position: 1,
    })
    assert.equal(mv.status, 200)
    assert.equal((await j("/api/admin/categories")).body[0].id, id)
    assert.equal(
      (await send("PATCH", `/api/admin/categories/${id}`, { position: 99 }))
        .status,
      422
    )
    // 그 분류 하나만 고른 거래처가 있으면 409 — 판매 가능 상품이 빈 「고른 분류만」이 되지 않게
    await send(
      "POST",
      "/api/admin/accounts/acc-dawon/pricing",
      {
        expectedPricingVersion: await pv("acc-dawon"),
        offer: { mode: "categories", except: [], categories: [id] },
      },
      { "Idempotency-Key": "k-c1b" }
    )
    const only = await send(
      "DELETE",
      `/api/admin/categories/${id}`,
      undefined,
      {
        "Idempotency-Key": "k-c1c",
      }
    )
    assert.equal(only.status, 409)
    assert.equal(only.body.code, "CATEGORY_ONLY_OFFER")
    assert.equal(only.body.count, 1)
    // 다원상사는 「고른 분류만」 — 다른 분류와 함께 고른 분류를 지우면 고른 분류에서 빠진다
    await send(
      "POST",
      "/api/admin/accounts/acc-dawon/pricing",
      {
        expectedPricingVersion: await pv("acc-dawon"),
        offer: { mode: "categories", except: [], categories: ["box", id] },
      },
      { "Idempotency-Key": "k-c2" }
    )
    const used = await send("DELETE", "/api/admin/categories/box", undefined, {
      "Idempotency-Key": "k-c3",
    })
    assert.equal(used.status, 409)
    assert.equal(used.body.code, "CATEGORY_IN_USE")
    assert.equal(used.body.count, 5)
    assert.equal(
      (
        await send("DELETE", `/api/admin/categories/${id}`, undefined, {
          "Idempotency-Key": "k-c4",
        })
      ).status,
      204
    )
    assert.deepEqual(
      (await j("/api/admin/accounts/acc-dawon")).body.offer.categories,
      ["box"]
    )
    assert.match(
      (await audit("?action=category.update&size=1")).items[0].summary,
      /자리 9 → 1/
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("판매 상품 바꾸기(거래처) — 고른 분류만 → 판매 수 · 표의 「판매 안 함」 · 빈 분류 422", async () => {
    const post = async (body, k) =>
      send(
        "POST",
        "/api/admin/accounts/acc-hanbit/pricing",
        { expectedPricingVersion: await pv("acc-hanbit"), ...body },
        { "Idempotency-Key": k }
      )
    const r = await post(
      { offer: { mode: "categories", except: [], categories: ["tape"] } },
      "k-of1"
    )
    assert.equal(r.status, 200)
    assert.equal(r.body.offeredCount, 4)
    assert.equal((await priceOf("acc-hanbit", "bx-0101")).offered, false)
    // 같은 집합을 다른 순서로 보내면 바뀐 것이 없다 — 감사 기록이 늘지 않는다
    await post(
      {
        offer: { mode: "categories", except: [], categories: ["tape", "box"] },
      },
      "k-of3"
    )
    const n0 = (await audit("?action=account.pricing")).total
    const same = await post(
      {
        offer: { categories: ["box", "tape"], except: [], mode: "categories" },
      },
      "k-of4"
    )
    assert.equal(same.status, 200)
    assert.equal((await audit("?action=account.pricing")).total, n0)
    const empty = await post(
      { offer: { mode: "categories", except: [], categories: [] } },
      "k-of2"
    )
    assert.equal(empty.status, 422)
    await send("POST", "/api/admin/review/reset")
  })
  // ── 거래처 회사 정보 고치기(W3 AD-01 · v1.1 · CC-39) ─────────────
  const patchAccount = (id, body, k) =>
    send("PATCH", `/api/admin/accounts/${id}`, body, {
      ...(k ? { "Idempotency-Key": k } : {}),
    })
  await test("거래처 정보 고치기 거절 — 세션 없이 401 · 객체 아님 · 바꿀 칸 없음 · 사업자번호 · 담당자 · 로그인 아이디 · 가격 칸 400(어디서 바꾸는지) · 승인 전 · 없는 거래처 404 · 빈 칸 · 길이 · 사유 422", async () => {
    await send("POST", "/api/admin/review/reset")
    assert.equal(
      (
        await j("/api/admin/accounts/acc-hanbit", {
          method: "PATCH",
          cookie: false,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: "x", reason: "까닭" }),
        })
      ).status,
      401
    )
    assert.equal((await patchAccount("acc-hanbit", [1])).status, 400)
    assert.equal(
      (await patchAccount("acc-hanbit", { reason: "까닭 있음" })).status,
      400
    )
    for (const [body, word] of [
      [
        { bizNo: "1234567891", reason: "까닭" },
        "사업자등록번호는 바꿀 수 없습니다",
      ],
      [{ manager: { name: "이하나" }, reason: "까닭" }, "마이페이지"],
      [{ email: "a@b.kr", reason: "까닭" }, "로그인 아이디"],
      [{ discountRate: 0.1, reason: "까닭" }, "/pricing"],
    ]) {
      const r = await patchAccount("acc-hanbit", body)
      assert.equal(r.status, 400, Object.keys(body)[0])
      assert.ok(r.body.detail.includes(word), r.body.detail)
    }
    for (const id of ["acc-saebom", "acc-mirae", "nope"])
      assert.equal(
        (await patchAccount(id, { name: "새 상호", reason: "까닭" })).status,
        404,
        id
      )
    const bad = await patchAccount("acc-hanbit", {
      name: "   ",
      ceo: "가".repeat(31),
      reason: "x",
    })
    assert.equal(bad.status, 422)
    assert.deepEqual(bad.body.errors.map((e) => e.field).sort(), [
      "ceo",
      "name",
      "reason",
    ])
    assert.equal(
      (await j("/api/admin/accounts/acc-hanbit")).body.company.name,
      "한빛물산"
    )
  })
  await test("거래처 정보 고치기 — 보낸 칸만 · 상세 · 목록에 바로 · 사업자번호 · 담당자 · 세금계산서 정보 그대로 · 같은 키 한 번 · 다른 본문 422 · 감사 기록(바뀐 칸마다 전 → 뒤 값 · 사유 — R30) · 안 바뀌면 기록 없음 · 운영자도", async () => {
    await send("POST", "/api/admin/review/reset")
    const before = (await j("/api/admin/accounts/acc-hanbit")).body
    const body = {
      name: "  한빛물산(주)  ",
      address: "경기도 김포시 새주소로 10",
      reason: "법인 전환 — 거래처 문의로 받은 사업자등록증",
    }
    const r = await patchAccount("acc-hanbit", body, "k-acc1")
    assert.equal(r.status, 200)
    assert.deepEqual(
      [r.body.companyName, r.body.company.name, r.body.company.address],
      ["한빛물산(주)", "한빛물산(주)", "경기도 김포시 새주소로 10"]
    )
    assert.deepEqual(
      [r.body.company.bizNo, r.body.company.ceo, r.body.company.phone],
      [before.company.bizNo, before.company.ceo, before.company.phone]
    )
    assert.deepEqual(
      [r.body.manager, r.body.taxInfo, r.body.email],
      [before.manager, before.taxInfo, before.email]
    )
    const list = (
      await j("/api/admin/accounts?q=" + encodeURIComponent("한빛물산(주)"))
    ).body
    assert.deepEqual(
      list.items.map((a) => a.id),
      ["acc-hanbit"]
    )
    const top = (await audit("?action=account.update&size=5")).items
    assert.equal(top.length, 1)
    assert.equal(
      top[0].summary,
      "상호 한빛물산 → 한빛물산(주) · 주소 경기도 김포시 견본로 12 → 경기도 김포시 새주소로 10 — 사유: 법인 전환 — 거래처 문의로 받은 사업자등록증"
    )
    // R30(백엔드와 같은 규칙) — 상호 말고 칸도 「바꿈」이 아니라 전 → 뒤 값
    assert.equal(top[0].target.label, "한빛물산(주)")
    // 같은 키 · 같은 본문 → 처음 결과 그대로(기록 한 줄) · 같은 키 다른 본문 422
    const again = await patchAccount("acc-hanbit", body, "k-acc1")
    assert.equal(again.status, 200)
    assert.equal((await audit("?action=account.update")).total, 1)
    assert.equal(
      (
        await patchAccount(
          "acc-hanbit",
          { ...body, phone: "02-000-0000" },
          "k-acc1"
        )
      ).status,
      422
    )
    // 지금과 같은 값 — 200 · 기록 없음
    const same = await patchAccount("acc-hanbit", {
      name: "한빛물산(주)",
      reason: "같은 값 다시",
    })
    assert.equal(same.status, 200)
    assert.equal((await audit("?action=account.update")).total, 1)
    // 운영자도 고친다
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    const byOp = await as(op, () =>
      patchAccount("acc-dawon", {
        phone: "031-111-2222",
        reason: "거래처 전화로 확인",
      })
    )
    assert.equal(byOp.status, 200)
    assert.equal(byOp.body.company.phone, "031-111-2222")
    assert.match(
      (await audit("?action=account.update&size=1")).items[0].summary,
      /^회사 전화 .+ → 031-111-2222 — 사유: 거래처 전화로 확인$/
    )
    assert.equal(
      (await audit("?action=account.update&size=1")).items[0].actor.email,
      OPERATOR.email
    )
    await send("POST", "/api/admin/review/reset")
  })
  // ── 업무 — 견적(M06) ─────────────────────────────────────────
  const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString()
  await test("견적 목록 계약 꼴 · 8건 · 처리할 것 먼저(요청됨 맨 위) · 기한 지남 거르기(계산) · 검색 · 틀린 조건 400 · 많음 60", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await j("/api/admin/quotes")
    assert.equal(r.status, 200)
    assert.equal(r.body.total, 8)
    const top = r.body.items[0]
    assert.deepEqual(
      [top.id, top.status, top.companyName, top.total, top.orderId],
      ["qt-01", "requested", "한빛물산", null, null]
    )
    assert.deepEqual(
      (await j("/api/admin/quotes?status=expired")).body.items.map((x) => x.id),
      ["qt-04"]
    )
    assert.equal(
      (await j("/api/admin/quotes?status=converted")).body.items[0].orderId,
      "or-15"
    )
    const num = top.number
    assert.equal(
      (await j("/api/admin/quotes?q=" + num)).body.items[0].id,
      "qt-01"
    )
    for (const q of ["status=sent", "sort=total"])
      assert.equal((await j("/api/admin/quotes?" + q)).status, 400, q)
    assert.equal(
      (await j("/api/admin/quotes", { headers: review("many") })).body.total,
      60
    )
  })
  await test("견적 상세 — 품목마다 지금 그 거래처 가격(견적 단가 기본값 · MA07) · 지금 재고(UW-02) · 유효기한 기본값 30일 · 전환 현황 · 없는 견적 404", async () => {
    const d = (await j("/api/admin/quotes/qt-01")).body
    assert.deepEqual(
      d.lines.map((l) => [
        l.productId,
        l.quantity,
        l.current?.packPrice,
        l.current?.source,
        l.stockQty,
      ]),
      [
        ["bx-0103", 40, 24975, "discount", 260],
        ["bx-0105", 20, 26825, "discount", 12],
      ]
    )
    const days = (Date.parse(d.defaultValidUntil) - Date.now()) / 86_400_000
    assert.ok(days > 30 && days <= 31, `기본 유효기한 ${days}일`)
    assert.equal(d.order, null)
    assert.equal((await j("/api/admin/quotes/qt-03")).body.order.id, "or-15")
    assert.equal((await j("/api/admin/quotes/nope")).status, 404)
  })
  await test("견적서 보내기 — 시험 약속과 같은 칸(줄 단가 · 유효기한 · offered) · 빠진 단가 · 지난 기한 422 · 이미 전환됨 409 · 같은 키 한 번 · 다시 보내기 · 감사 기록", async () => {
    const post = (id, body, k) =>
      send("POST", `/api/admin/quotes/${id}/offer`, body, {
        "Idempotency-Key": k,
      })
    assert.equal((await post("qt-01", { lines: "x" }, "k-q0")).status, 400)
    const bad = await post(
      "qt-01",
      {
        lines: [{ productId: "bx-0103", quotedPackPrice: 25000 }],
        validUntil: inDays(-1),
      },
      "k-q1"
    )
    assert.equal(bad.status, 422)
    assert.deepEqual(
      bad.body.errors.map((e) => e.field),
      ["lines.bx-0105", "validUntil"]
    )
    const conv = await post(
      "qt-03",
      { lines: [], validUntil: inDays(10) },
      "k-q2"
    )
    assert.equal(conv.status, 409)
    assert.deepEqual(
      [conv.body.code, conv.body.quoteStatus],
      ["QUOTE_ALREADY_CONVERTED", "converted"]
    )
    const body = {
      lines: [
        { productId: "bx-0103", quotedPackPrice: 25000 },
        { productId: "bx-0105", quotedPackPrice: 27000 },
      ],
      validUntil: inDays(14),
    }
    const r = await post("qt-01", body, "k-q3")
    assert.equal(r.status, 200)
    assert.equal(r.body.status, "offered")
    // 25,000 × 40 + 27,000 × 20 = 1,540,000 · 부가세 154,000(A38)
    assert.deepEqual(r.body.totals, {
      subtotal: 1540000,
      vat: 154000,
      shipping: 0,
      total: 1694000,
    })
    assert.deepEqual(
      r.body.lines.map((l) => l.quotedPackPrice),
      [25000, 27000]
    )
    // 보낸 이력 — 한 판 · 보낸 사람 · 합계(W2 사용자 판정)
    assert.deepEqual(
      r.body.offers.map((v) => [v.no, v.sentBy, v.total]),
      [[1, "김하늘", 1694000]]
    )
    assert.equal(
      (await post("qt-01", body, "k-q3")).body.validUntil,
      r.body.validUntil
    )
    assert.match(
      (await audit("?action=quote.offer&size=1")).items[0].summary,
      /^견적서 보냄 — 합계 1,694,000원/
    )
    // 기한 지남(qt-04)도 전환 전이면 다시 보낸다 — 보냄으로 돌아간다
    const again = await post(
      "qt-04",
      {
        lines: [{ productId: "lb-0601", quotedPackPrice: 22000 }],
        validUntil: inDays(7),
      },
      "k-q4"
    )
    assert.equal(again.body.status, "offered")
    // 다시 보내면 덮는다 — 단가 · 유효기한이 새 값
    assert.equal(again.body.lines[0].quotedPackPrice, 22000)
    // 보낸 이력은 최근 판부터 — 새 2판(보낸 때 있음) · 목 데이터의 1판(보낸 때 = 목 데이터 offered · 보낸 사람 모름)
    assert.deepEqual(
      again.body.offers.map((v) => [
        v.no,
        v.sentAt === null,
        v.lines[0].quotedPackPrice,
      ]),
      [
        [2, false, 22000],
        [1, false, 23000],
      ]
    )
    assert.ok(Date.parse(again.body.validUntil) > Date.now())
    assert.match(
      (await audit("?action=quote.offer&size=1")).items[0].summary,
      /^견적서 다시 보냄/
    )
    await send("POST", "/api/admin/review/reset")
  })

  // ── 업무 — 주문(M07) · 결제 · 입금(M08) ─────────────────────────
  const order = async (id) => (await j(`/api/admin/orders/${id}`)).body
  const advance = (id, body, k) =>
    send("POST", `/api/admin/orders/${id}/status`, body, {
      "Idempotency-Key": k,
    })
  await test("주문 목록 계약 꼴 · 16건 최근 것부터 · 상태 · 수단 · 기간 거르기 · 합계 정렬 · 목록에 연락처 없음 · 틀린 조건 400 · 많음 80", async () => {
    const r = await j("/api/admin/orders")
    assert.equal(r.status, 200)
    assert.equal(r.body.total, 16)
    assert.equal(r.body.items[0].id, "or-03")
    assert.equal(r.body.items[0].account, undefined)
    assert.deepEqual(
      (await j("/api/admin/orders?status=cancel_requested")).body.items.map(
        (x) => x.id
      ),
      ["or-10"]
    )
    const cards = (await j("/api/admin/orders?method=card&size=100")).body.items
    assert.ok(
      cards.length > 0 && cards.every((x) => x.payment.method === "card")
    )
    assert.equal((await j("/api/admin/orders?from=2999-01-01")).body.total, 0)
    assert.equal((await j("/api/admin/orders?to=2000-01-01")).body.total, 0)
    // 주문일은 한국 날짜로 — or-21의 한국 날짜 하루로 거르면 그 주문이 들고 다른 날 주문은 빠진다
    const kdate = (iso) =>
      new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10)
    const kd = kdate(r.body.items.find((x) => x.id === "or-21").placedAt)
    const day = (await j(`/api/admin/orders?from=${kd}&to=${kd}&size=100`)).body
      .items
    assert.ok(day.some((x) => x.id === "or-21"))
    assert.ok(day.every((x) => kdate(x.placedAt) === kd))
    const desc = (await j("/api/admin/orders?sort=-total&size=100")).body.items
    assert.equal(desc[0].id, "or-15")
    for (const q of [
      "status=done",
      "method=cash",
      "from=2026-1-1",
      "sort=amount",
    ])
      assert.equal((await j("/api/admin/orders?" + q)).status, 400, q)
    assert.equal(
      (await j("/api/admin/orders", { headers: review("many") })).body.total,
      80
    )
  })
  await test("주문 상세 — 얼린 줄 · 환불 계좌(상세에서만) · 지금 할 수 있는 행동(전이표) · 감사 기록 「주문 조회」 · 없는 주문 404", async () => {
    const c = await order("or-10")
    // 1.10.0 — 요청 거절(reject_claim · 6-①)이 완료 다음에
    assert.deepEqual(c.actions, ["complete_cancel", "reject_claim"])
    assert.equal(c.claim.kind, "cancel")
    assert.ok(c.claim.refundAccount?.number)
    assert.equal(
      (await audit("?action=order.view&size=1")).items[0].target.id,
      "or-10"
    )
    assert.deepEqual((await order("or-04")).actions, [
      "prepare",
      "revert_transfer",
      "cancel_order",
    ])
    assert.deepEqual((await order("or-05")).actions, [
      "ship",
      "revert_prepare",
      "cancel_order",
    ])
    assert.deepEqual((await order("or-06")).actions, ["edit_shipment"])
    assert.deepEqual((await order("or-12")).actions, ["complete_refund"])
    assert.deepEqual((await order("or-01")).actions, [
      "confirm_transfer",
      "cancel_order",
    ])
    // 카드 · 입금 대기(결제 실패) — 카드 결제 확인 · 담당자 취소(1.8.0 B06 · Q09)
    assert.deepEqual((await order("or-03")).actions, [
      "confirm_card",
      "cancel_order",
    ])
    assert.equal((await j("/api/admin/orders/nope")).status, 404)
  })
  await test("환불 계좌 가림(1.8.0 B09 · 결정 R05) — 요청 중(결제 완료) 가림 · 환불 대기 전체 · 환불 완료 뒤 가림 · requestedBy dealer", async () => {
    const c = await order("or-10")
    assert.deepEqual(
      [c.claim.refundAccount.masked, c.claim.refundAccount.number],
      [true, "***-******-*3333"]
    )
    assert.equal(c.claim.requestedBy, "dealer")
    const r = await order("or-12")
    assert.deepEqual(
      [r.claim.refundAccount.masked, r.claim.refundAccount.number],
      [false, "111-222222-33333"]
    )
    const done = await advance(
      "or-12",
      { to: "refunded", from: "returned" },
      "k-mask1"
    )
    assert.equal(done.status, 200)
    assert.deepEqual(
      [
        done.body.claim.refundAccount.masked,
        done.body.claim.refundAccount.number,
      ],
      [true, "***-******-*3333"]
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("카드 결제 확인(1.8.0 B06) — 승인됨 200 결제 완료 · 승인 없음 409 PG_NOT_APPROVED(pgStatus) · 금액 다름 409 · 답 없음 502(그대로) · 무통장 409 TRANSITION_NOT_ALLOWED · from 다름 409 · from 없음 400", async () => {
    const card = (id, body, k, state) =>
      send("POST", `/api/admin/orders/${id}/confirm-card`, body, {
        "Idempotency-Key": k,
        ...(state ? review(state) : {}),
      })
    const none = await card("or-03", { from: "awaiting_payment" }, "k-cc1")
    assert.deepEqual(
      [none.status, none.body.code, none.body.pgStatus],
      [409, "PG_NOT_APPROVED", null]
    )
    const aborted = await card(
      "or-03",
      { from: "awaiting_payment" },
      "k-cc2",
      "pg_none"
    )
    assert.deepEqual(
      [aborted.status, aborted.body.code, aborted.body.pgStatus],
      [409, "PG_NOT_APPROVED", "ABORTED"]
    )
    assert.match(aborted.body.detail, /승인 실패/)
    const diff = await card(
      "or-03",
      { from: "awaiting_payment" },
      "k-cc3",
      "pg_mismatch"
    )
    assert.deepEqual([diff.status, diff.body.code], [409, "PG_AMOUNT_MISMATCH"])
    const down = await card(
      "or-03",
      { from: "awaiting_payment" },
      "k-cc4",
      "pg_down"
    )
    assert.deepEqual([down.status, down.body.code], [502, "PG_UNAVAILABLE"])
    assert.equal((await order("or-03")).status, "awaiting_payment")
    const transfer = await card("or-01", { from: "awaiting_payment" }, "k-cc5")
    assert.deepEqual(
      [transfer.status, transfer.body.code],
      [409, "TRANSITION_NOT_ALLOWED"]
    )
    const stale = await card("or-03", { from: "paid" }, "k-cc6")
    assert.deepEqual([stale.status, stale.body.code], [409, "STATUS_CHANGED"])
    assert.equal((await card("or-03", {}, "k-cc7")).status, 400)
    const paid = await card(
      "or-03",
      { from: "awaiting_payment" },
      "k-cc8",
      "pg_paid"
    )
    assert.equal(paid.status, 200)
    assert.deepEqual(
      [
        paid.body.status,
        paid.body.payment.status,
        paid.body.payment.failReason,
      ],
      ["paid", "paid", null]
    )
    assert.equal(paid.body.history.at(-1).status, "paid")
    assert.match(
      (await audit("?action=payment.confirm&size=1")).items[0].summary,
      /카드 결제 확인/
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("담당자 주문 취소(1.8.0 Q09 — 최고 관리자만) — 무통장 입금 대기 → 결제 취소 · 무통장 결제 완료는 환불 계좌 필수(422 · 예금주 31자도 422) → 환불 대기 · 카드 결제 완료 → 결제 취소 · 카드 거절 409 · 답 없음 502(그대로) · 취소 요청 중 · 출고 뒤 409 · from 다름 409 · 사유 짧음 422 · 운영자 403", async () => {
    const cancel = (id, body, k, state) =>
      send("POST", `/api/admin/orders/${id}/cancel`, body, {
        "Idempotency-Key": k,
        ...(state ? review(state) : {}),
      })
    const REFUND = {
      bank: "국민은행",
      number: "111-222222-33333",
      holder: "한빛물산",
    }
    const t = await cancel(
      "or-01",
      { from: "awaiting_payment", reason: "거래처 전화 요청" },
      "k-oc1"
    )
    assert.equal(t.status, 200)
    assert.deepEqual(
      [
        t.body.status,
        t.body.payment.status,
        t.body.claim.requestedBy,
        t.body.actions,
      ],
      ["canceled", "canceled", "staff", []]
    )
    assert.equal(t.body.claim.reason, "거래처 전화 요청")
    const need = await cancel(
      "or-04",
      { from: "paid", reason: "거래처 전화 요청" },
      "k-oc2"
    )
    assert.deepEqual(
      [need.status, need.body.errors?.[0]?.field],
      [422, "refundAccount"]
    )
    // 환불 계좌도 예금주 30자까지(계약 BankAccount.holder — 백엔드 refundAccountIn과 같음)
    const longHolder = await cancel(
      "or-04",
      {
        from: "paid",
        reason: "거래처 전화 요청",
        refundAccount: { ...REFUND, holder: "가".repeat(31) },
      },
      "k-oc2b"
    )
    assert.deepEqual(
      [longHolder.status, longHolder.body.errors?.[0]?.field],
      [422, "refundAccount"]
    )
    const p = await cancel(
      "or-04",
      { from: "paid", reason: "거래처 전화 요청", refundAccount: REFUND },
      "k-oc3"
    )
    assert.equal(p.status, 200)
    assert.deepEqual(
      [
        p.body.payment.status,
        p.body.claim.refundAccount.masked,
        p.body.actions,
      ],
      ["refund_pending", false, ["complete_refund"]]
    )
    const refused = await cancel(
      "or-05",
      { from: "preparing", reason: "거래처 전화 요청" },
      "k-oc4",
      "pg_fail"
    )
    assert.deepEqual(
      [refused.status, refused.body.code],
      [409, "PG_CANCEL_FAILED"]
    )
    const down = await cancel(
      "or-05",
      { from: "preparing", reason: "거래처 전화 요청" },
      "k-oc5",
      "pg_down"
    )
    assert.equal(down.status, 502)
    assert.equal((await order("or-05")).status, "preparing")
    const c = await cancel(
      "or-05",
      { from: "preparing", reason: "거래처 전화 요청" },
      "k-oc6"
    )
    assert.deepEqual(
      [c.status, c.body.status, c.body.payment.status],
      [200, "canceled", "canceled"]
    )
    const requested = await cancel(
      "or-10",
      { from: "cancel_requested", reason: "거래처 전화 요청" },
      "k-oc7"
    )
    assert.deepEqual(
      [requested.status, requested.body.code],
      [409, "TRANSITION_NOT_ALLOWED"]
    )
    const shipped = await cancel(
      "or-06",
      { from: "shipped", reason: "거래처 전화 요청" },
      "k-oc8"
    )
    assert.deepEqual(
      [shipped.status, shipped.body.code],
      [409, "TRANSITION_NOT_ALLOWED"]
    )
    const stale = await cancel(
      "or-03",
      { from: "paid", reason: "거래처 전화 요청" },
      "k-oc9"
    )
    assert.deepEqual([stale.status, stale.body.code], [409, "STATUS_CHANGED"])
    const short = await cancel(
      "or-03",
      { from: "awaiting_payment", reason: "x" },
      "k-oc10"
    )
    assert.deepEqual(
      [short.status, short.body.errors?.[0]?.field],
      [422, "reason"]
    )
    assert.match(
      (await audit("?action=order.status&size=1")).items[0].summary,
      /취소\(담당자\)/
    )
    await as(await loginCookie(OPERATOR.email, OPERATOR.password), async () => {
      assert.deepEqual((await order("or-03")).actions, ["confirm_card"])
      const no = await cancel(
        "or-03",
        { from: "awaiting_payment", reason: "거래처 전화 요청" },
        "k-oc11"
      )
      assert.equal(no.status, 403)
    })
    await send("POST", "/api/admin/review/reset")
  })
  await test("주문 상태 넘기기 — 출고 준비(이력 한 줄) · 화면이 본 상태가 다르면 409 STATUS_CHANGED · 송장 없이 422 · 송장 등록 · 전이표 밖 409 · 틀린 to 400", async () => {
    const r = await advance("or-04", { to: "preparing", from: "paid" }, "k-o1")
    assert.equal(r.status, 200)
    assert.equal(r.body.status, "preparing")
    assert.equal(r.body.history.at(-1).status, "preparing")
    const late = await advance(
      "or-04",
      { to: "preparing", from: "paid" },
      "k-o2"
    )
    assert.equal(late.status, 409)
    assert.deepEqual(
      [late.body.code, late.body.orderStatus],
      ["STATUS_CHANGED", "preparing"]
    )
    const noShip = await advance(
      "or-04",
      { to: "shipped", from: "preparing" },
      "k-o3"
    )
    assert.equal(noShip.status, 422)
    assert.deepEqual(
      noShip.body.errors.map((e) => e.field),
      ["shipment.carrier", "shipment.trackingNo"]
    )
    const ship = await advance(
      "or-04",
      {
        to: "shipped",
        from: "preparing",
        shipment: { carrier: "CJ대한통운", trackingNo: "123456789012" },
      },
      "k-o4"
    )
    assert.equal(ship.status, 200)
    assert.deepEqual(
      [
        ship.body.status,
        ship.body.shipment.carrier,
        ship.body.shipment.trackingNo,
      ],
      ["shipped", "CJ대한통운", "123456789012"]
    )
    assert.match(
      (await audit("?action=order.status&size=1")).items[0].summary,
      /출고 준비 → 출고 완료 · 송장 CJ대한통운 123456789012/
    )
    const no = await advance("or-08", { to: "preparing" }, "k-o5")
    assert.equal(no.status, 409)
    assert.equal(no.body.code, "TRANSITION_NOT_ALLOWED")
    assert.equal((await advance("or-08", { to: "done" }, "k-o6")).status, 400)
  })
  await test("취소 완료 — 재고 되돌림(A27) · 무통장은 환불 대기 → 환불 완료(결제만) · 반품 완료는 환불 대기 · 재고 그대로(MA10)", async () => {
    const stockOf = async (pid) =>
      (await j(`/api/admin/products/${pid}`)).body.stockQty
    const o = await order("or-10")
    const before = await Promise.all(o.lines.map((l) => stockOf(l.productId)))
    const c = await advance(
      "or-10",
      { to: "canceled", from: "cancel_requested" },
      "k-c1"
    )
    assert.equal(c.status, 200)
    assert.deepEqual(
      [c.body.status, c.body.payment.status],
      ["canceled", "refund_pending"]
    )
    const after = await Promise.all(o.lines.map((l) => stockOf(l.productId)))
    assert.deepEqual(
      after,
      before.map((n, i) => n + o.lines[i].quantity)
    )
    assert.deepEqual(c.body.actions, ["complete_refund"])
    const f = await advance("or-10", { to: "refunded" }, "k-c2")
    assert.deepEqual(
      [f.body.status, f.body.payment.status],
      ["canceled", "refunded"]
    )
    assert.equal(
      (await advance("or-10", { to: "refunded" }, "k-c3")).status,
      409
    )
    const ret = await order("or-11")
    const rb = await Promise.all(ret.lines.map((l) => stockOf(l.productId)))
    const rr = await advance(
      "or-11",
      { to: "returned", from: "return_requested" },
      "k-c4"
    )
    assert.deepEqual(
      [rr.body.status, rr.body.payment.status],
      ["returned", "refund_pending"]
    )
    assert.deepEqual(
      await Promise.all(ret.lines.map((l) => stockOf(l.productId))),
      rb
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("바로잡기(MA24) — 출고 준비 되돌리기 · 입금 확인 되돌리기(최고 관리자만 — 운영자 403 · 기한 지났으면 409) · 송장 고치기(출고 완료에서만)", async () => {
    const back = await advance(
      "or-05",
      { to: "paid", from: "preparing" },
      "k-r1"
    )
    assert.equal(back.body.status, "paid")
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      assert.deepEqual((await order("or-04")).actions, ["prepare"])
      const f = await advance(
        "or-04",
        { to: "awaiting_payment", from: "paid" },
        "k-r2"
      )
      assert.equal(f.status, 403)
    })
    const rv = await advance(
      "or-04",
      { to: "awaiting_payment", from: "paid" },
      "k-r3"
    )
    assert.equal(rv.status, 200)
    assert.deepEqual(
      [rv.body.status, rv.body.payment.status, rv.body.payment.paidAt],
      ["awaiting_payment", "pending", null]
    )
    // or-02는 입금 기한이 지난 대기 — 확인한 뒤 되돌리면 바로 자동 취소 대상이라 거절
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/orders/or-02/confirm-transfer",
          undefined,
          { "Idempotency-Key": "k-r4" }
        )
      ).status,
      200
    )
    const late = await advance(
      "or-02",
      { to: "awaiting_payment", from: "paid" },
      "k-r5"
    )
    assert.equal(late.status, 409)
    assert.equal(late.body.code, "REVERT_DEADLINE_PASSED")
    const ship = (body, k) =>
      send("PATCH", "/api/admin/orders/or-06/shipment", body, {
        "Idempotency-Key": k,
      })
    assert.equal(
      (await ship({ carrier: "한진택배", trackingNo: "12" }, "k-r6")).status,
      422
    )
    const fixed = await ship(
      { carrier: "한진택배", trackingNo: "5555-6666-7777" },
      "k-r7"
    )
    assert.equal(fixed.status, 200)
    assert.equal(fixed.body.shipment.carrier, "한진택배")
    assert.equal(fixed.body.status, "shipped")
    assert.match(
      (await audit("?action=order.shipment&size=1")).items[0].summary,
      /→ 한진택배 5555-6666-7777/
    )
    const notShipped = await send(
      "PATCH",
      "/api/admin/orders/or-01/shipment",
      { carrier: "한진택배", trackingNo: "5555-6666-7777" },
      { "Idempotency-Key": "k-r8" }
    )
    assert.equal(notShipped.body.code, "NOT_SHIPPED")
    await send("POST", "/api/admin/review/reset")
  })
  await test("입금 확인 — 시험 약속과 같은 칸(결제 paid · paidAt · 주문 paid · 이력) · 두 번째는 409 · 카드 409 · 담당자 메모 · 감사 기록", async () => {
    const ct = (id, k) =>
      send("POST", `/api/admin/orders/${id}/confirm-transfer`, undefined, {
        "Idempotency-Key": k,
      })
    const r = await ct("or-01", "k-t1")
    assert.equal(r.status, 200)
    assert.deepEqual(
      [r.body.status, r.body.payment.status, r.body.history.at(-1).status],
      ["paid", "paid", "paid"]
    )
    assert.ok(r.body.payment.paidAt)
    assert.equal(r.body.payment.failReason, null)
    const twice = await ct("or-01", "k-t2")
    assert.deepEqual(
      [twice.status, twice.body.code, twice.body.orderStatus],
      [409, "NOT_AWAITING_TRANSFER", "paid"]
    )
    assert.equal((await ct("or-03", "k-t3")).status, 409)
    assert.match(
      (await audit("?action=payment.confirm&size=1")).items[0].summary,
      /무통장 입금 확인 — 178,640원/
    )
    const memo = (body, k) =>
      send("PATCH", "/api/admin/orders/or-09", body, { "Idempotency-Key": k })
    assert.equal(
      (
        await memo(
          { staffMemo: "늦은 입금 117,012원 — 10/24 계좌로 돌려줌" },
          "k-m1"
        )
      ).body.staffMemo,
      "늦은 입금 117,012원 — 10/24 계좌로 돌려줌"
    )
    assert.equal(
      (await memo({ staffMemo: "가".repeat(501) }, "k-m2")).status,
      422
    )
    assert.equal((await memo({ staffMemo: "  " }, "k-m3")).body.staffMemo, null)
    assert.equal((await audit("?action=order.memo")).total, 2)
    await send("POST", "/api/admin/review/reset")
  })
  await test("거래 명령 — 없는 id 404 · 세션 없이 401 · 다른 곳에서 이미 바뀜(검토 상태 conflict) 409 셋(견적서 · 입금 확인 · 송장 고치기)", async () => {
    const k = { "Idempotency-Key": "k-x0" }
    for (const [m, u, b] of [
      [
        "POST",
        "/api/admin/quotes/nope/offer",
        { lines: [], validUntil: inDays(3) },
      ],
      ["POST", "/api/admin/orders/nope/status", { to: "preparing" }],
      [
        "PATCH",
        "/api/admin/orders/nope/shipment",
        { carrier: "한진택배", trackingNo: "12345678" },
      ],
      ["POST", "/api/admin/orders/nope/confirm-transfer", undefined],
      ["PATCH", "/api/admin/orders/nope", { staffMemo: "x" }],
    ])
      assert.equal((await send(m, u, b, k)).status, 404, u)
    const keep = cookie
    cookie = null
    try {
      for (const u of [
        "/api/admin/quotes",
        "/api/admin/orders",
        "/api/admin/payments",
      ])
        assert.equal((await j(u)).status, 401, u)
      assert.equal(
        (
          await send(
            "POST",
            "/api/admin/orders/or-01/confirm-transfer",
            undefined,
            k
          )
        ).status,
        401
      )
    } finally {
      cookie = keep
    }
    const q = await send(
      "POST",
      "/api/admin/quotes/qt-01/offer",
      {
        lines: [
          { productId: "bx-0103", quotedPackPrice: 1 },
          { productId: "bx-0105", quotedPackPrice: 1 },
        ],
        validUntil: inDays(3),
      },
      { ...review("conflict"), "Idempotency-Key": "k-x1" }
    )
    assert.deepEqual([q.status, q.body.code], [409, "QUOTE_ALREADY_CONVERTED"])
    const t = await send(
      "POST",
      "/api/admin/orders/or-01/confirm-transfer",
      undefined,
      {
        ...review("conflict"),
        "Idempotency-Key": "k-x2",
      }
    )
    assert.deepEqual(
      [t.status, t.body.code, t.body.orderStatus],
      [409, "NOT_AWAITING_TRANSFER", "paid"]
    )
    const sh = await send(
      "PATCH",
      "/api/admin/orders/or-06/shipment",
      { carrier: "한진택배", trackingNo: "12345678" },
      { ...review("conflict"), "Idempotency-Key": "k-x3" }
    )
    assert.deepEqual([sh.status, sh.body.code], [409, "STATUS_CHANGED"])
    // 검토 상태 conflict는 아무것도 바꾸지 않는다
    assert.equal((await order("or-01")).status, "awaiting_payment")
    assert.equal((await j("/api/admin/quotes/qt-01")).body.status, "requested")
    assert.equal((await order("or-06")).shipment.carrier, "CJ대한통운")
  })
  await test("결제 목록 — 처리할 것 먼저(무통장 입금 대기 · 기한 가까운 것부터) · 수단 · 결제 상태 거르기 · 주문자 검색 · 많음 70", async () => {
    const r = await j("/api/admin/payments")
    assert.equal(r.status, 200)
    assert.equal(r.body.total, 16)
    // or-02(기한 지남) → or-01 — 둘 다 무통장 입금 대기
    assert.deepEqual(
      r.body.items.slice(0, 2).map((x) => [x.orderId, x.status, x.method]),
      [
        ["or-02", "pending", "transfer"],
        ["or-01", "pending", "transfer"],
      ]
    )
    // 결제 기한은 입금 대기 주문이면 수단과 상관없이(카드 결제 실패 or-03도) · 입금 대기가 아니면 없음
    const row = (id) => r.body.items.find((x) => x.orderId === id)
    assert.ok(row("or-02").deadline && row("or-03").deadline)
    assert.equal(row("or-04").deadline, null)
    assert.deepEqual(
      (await j("/api/admin/payments?status=refund_pending")).body.items.map(
        (x) => x.orderId
      ),
      ["or-12"]
    )
    const payer = r.body.items[0].payer
    const byPayer = (
      await j("/api/admin/payments?q=" + encodeURIComponent(payer))
    ).body.items
    assert.ok(byPayer.length > 0 && byPayer.every((x) => x.payer === payer))
    const cardRows = (await j("/api/admin/payments?method=card&size=100")).body
      .items
    assert.ok(cardRows.length > 0 && cardRows.every((x) => x.method === "card"))
    assert.equal((await j("/api/admin/payments?status=done")).status, 400)
    assert.equal(
      (await j("/api/admin/payments", { headers: review("many") })).body.total,
      70
    )
  })
  // ── 대시보드 · 고객 지원 · 콘텐츠(M09 · M10) ─────────────────────
  await test("대시보드 — 처리할 일 아홉(수 · 목록 주소 · 1.8.0 출고 준비 대기 · 환불 대기) · 매출은 결제일 기준(입금 확인하면 오늘 결제 +) · 환불은 처리한 날에 뺌 · empty 0", async () => {
    await send("POST", "/api/admin/review/reset")
    const d0 = (await j("/api/admin/dashboard")).body
    assert.deepEqual(
      d0.todo.map((t) => [t.key, t.count, t.href]),
      [
        ["signups", 1, "/signups?status=pending"],
        ["quotes", 1, "/quotes?status=requested"],
        ["transfers", 2, "/payments?method=transfer&status=pending"],
        ["prepares", 2, "/orders?status=paid"],
        ["shipments", 1, "/orders?status=preparing"],
        ["cancels", 1, "/orders?status=cancel_requested"],
        ["returns", 1, "/orders?status=return_requested"],
        ["refunds", 1, "/payments?status=refund_pending"],
        ["inquiries", 1, "/inquiries?status=waiting"],
      ]
    )
    for (const f of [d0.sales.today, d0.sales.month])
      assert.equal(f.net, f.paid - f.refunded)
    // 결제일 기준(주문일 아님 — MA14): 주문 목록의 결제일로 이번 달 · 오늘 합계를 따로 셈해 견준다
    const kdate = (iso) =>
      new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10)
    const today = kdate(new Date().toISOString())
    const all = (await j("/api/admin/orders?size=100")).body.items.filter(
      (o) => o.payment.paidAt
    )
    const sumBy = (pred) =>
      all
        .filter((o) => pred(kdate(o.payment.paidAt)))
        .reduce((n, o) => n + o.total, 0)
    assert.equal(
      d0.sales.month.paid,
      sumBy((d) => d.slice(0, 7) === today.slice(0, 7))
    )
    assert.equal(
      d0.sales.today.paid,
      sumBy((d) => d === today)
    )
    await send("POST", "/api/admin/orders/or-01/confirm-transfer", undefined, {
      "Idempotency-Key": "k-d1",
    })
    await send(
      "POST",
      "/api/admin/orders/or-12/status",
      { to: "refunded" },
      {
        "Idempotency-Key": "k-d2",
      }
    )
    const d1 = (await j("/api/admin/dashboard")).body
    assert.equal(d1.sales.today.paid - d0.sales.today.paid, 178640)
    assert.equal(d1.sales.today.count - d0.sales.today.count, 1)
    assert.equal(d1.sales.today.refunded - d0.sales.today.refunded, 199430)
    assert.equal(d1.todo.find((t) => t.key === "transfers").count, 1)
    // 4일 전에 들어온 or-02를 오늘 입금 확인 — 오늘 매출에 든다(주문일이 아니라 결제일)
    await send("POST", "/api/admin/orders/or-02/confirm-transfer", undefined, {
      "Idempotency-Key": "k-d3",
    })
    const d2 = (await j("/api/admin/dashboard")).body
    assert.equal(d2.sales.today.paid - d1.sales.today.paid, 117012)
    const empty = (
      await j("/api/admin/dashboard", { headers: review("empty") })
    ).body
    assert.ok(empty.todo.every((t) => t.count === 0))
    await send("POST", "/api/admin/review/reset")
  })
  await test("문의 — 목록 처리할 것 먼저(답변 대기 맨 위) · 상태 거르기 · 붙은 상품 · 주문 · 답변 422 · 쓰기 · 같은 글은 바뀜 없음 · 고치면 고친 때 · 감사 기록", async () => {
    const r = await j("/api/admin/inquiries")
    assert.equal(r.status, 200)
    assert.deepEqual(
      r.body.items.map((x) => [x.id, x.status]),
      [
        ["iq-01", "waiting"],
        ["iq-02", "answered"],
      ]
    )
    assert.equal(r.body.items[0].product.sku, "BX-0105")
    assert.ok(r.body.items[1].order.number)
    assert.deepEqual(
      (await j("/api/admin/inquiries?status=answered")).body.items.map(
        (x) => x.id
      ),
      ["iq-02"]
    )
    for (const q of ["status=done", "sort=old"])
      assert.equal((await j("/api/admin/inquiries?" + q)).status, 400, q)
    assert.equal(
      (await j("/api/admin/inquiries", { headers: review("many") })).body.total,
      45
    )
    assert.equal((await j("/api/admin/inquiries/nope")).status, 404)
    const ans = (body, k) =>
      send("POST", "/api/admin/inquiries/iq-01/answer", body, {
        "Idempotency-Key": k,
      })
    const bad = await ans({ answer: "가" }, "k-i1")
    assert.deepEqual([bad.status, bad.body.errors[0].field], [422, "answer"])
    const a1 = await ans({ answer: "다음 주 화요일 입고 예정입니다." }, "k-i2")
    assert.deepEqual(
      [a1.body.status, !!a1.body.answeredAt, a1.body.answerEditedAt],
      ["answered", true, null]
    )
    const n0 = (await audit("?action=inquiry.answer")).total
    await ans({ answer: "다음 주 화요일 입고 예정입니다." }, "k-i3")
    assert.equal((await audit("?action=inquiry.answer")).total, n0)
    const a2 = await ans({ answer: "다음 주 수요일 입고 예정입니다." }, "k-i4")
    assert.ok(a2.body.answerEditedAt)
    assert.equal(a2.body.answeredAt, a1.body.answeredAt)
    assert.equal(
      (await audit("?action=inquiry.answer&size=1")).items[0].summary,
      "답변을 고침"
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("공지 — 목록 고정 먼저 · 쓰기(키 필수 · 422) · 고정하면 맨 위 · 고치기 · 지우기 · 감사 기록", async () => {
    const r = await j("/api/admin/notices?size=100")
    assert.equal(r.body.total, 14)
    assert.deepEqual(
      r.body.items.slice(0, 3).map((x) => [x.id, x.pinned]),
      [
        ["nt-01", true],
        ["nt-02", true],
        ["nt-03", false],
      ]
    )
    const body = {
      title: "설 연휴 출고 안내",
      body: "연휴 전 마지막 출고는 …",
      pinned: false,
    }
    assert.equal((await send("POST", "/api/admin/notices", body)).status, 400)
    const bad = await send(
      "POST",
      "/api/admin/notices",
      { title: "가", body: "", pinned: "yes" },
      { "Idempotency-Key": "k-n0" }
    )
    assert.deepEqual(
      bad.body.errors.map((e) => e.field),
      ["title", "body", "pinned"]
    )
    const c = await send("POST", "/api/admin/notices", body, {
      "Idempotency-Key": "k-n1",
    })
    assert.equal(c.status, 201)
    const id = c.body.id
    // 고정 둘 다음 — 게시일이 가장 최근인 고정 아닌 공지
    assert.equal((await j("/api/admin/notices")).body.items[2].id, id)
    const pin = await send(
      "PATCH",
      `/api/admin/notices/${id}`,
      { pinned: true },
      {
        "Idempotency-Key": "k-n2",
      }
    )
    assert.equal(pin.body.pinned, true)
    assert.equal((await j("/api/admin/notices")).body.items[0].id, id)
    assert.equal(
      (
        await send(
          "PATCH",
          `/api/admin/notices/${id}`,
          {},
          { "Idempotency-Key": "k-n3" }
        )
      ).status,
      400
    )
    assert.equal(
      (
        await send("DELETE", `/api/admin/notices/${id}`, undefined, {
          "Idempotency-Key": "k-n4",
        })
      ).status,
      204
    )
    assert.equal((await j(`/api/admin/notices/${id}`)).status, 404)
    assert.deepEqual(
      (await audit("?size=3")).items.map((x) => x.action),
      ["notice.delete", "notice.update", "notice.create"]
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("FAQ — 정한 순서 8 · 더하기 맨 뒤 · 자리 옮기기(범위 밖 422) · 고치기 · 지우기", async () => {
    const r = await j("/api/admin/faqs")
    assert.equal(r.body.length, 8)
    const c = await send(
      "POST",
      "/api/admin/faqs",
      {
        category: "주문",
        question: "견적서는 언제 오나요?",
        answer: "보통 하루 안에 보냅니다.",
      },
      { "Idempotency-Key": "k-f1" }
    )
    assert.equal(c.status, 201)
    assert.equal((await j("/api/admin/faqs")).body.at(-1).id, c.body.id)
    const mv = await send("PATCH", `/api/admin/faqs/${c.body.id}`, {
      position: 1,
    })
    assert.equal(mv.status, 200)
    assert.equal((await j("/api/admin/faqs")).body[0].id, c.body.id)
    assert.equal(
      (await send("PATCH", `/api/admin/faqs/${c.body.id}`, { position: 99 }))
        .status,
      422
    )
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/faqs",
          { category: "", question: "?", answer: "" },
          { "Idempotency-Key": "k-f2" }
        )
      ).body.errors.length,
      3
    )
    assert.equal(
      (
        await send("DELETE", `/api/admin/faqs/${c.body.id}`, undefined, {
          "Idempotency-Key": "k-f3",
        })
      ).status,
      204
    )
    assert.equal((await j("/api/admin/faqs")).body.length, 8)
    await send("POST", "/api/admin/review/reset")
  })
  await test("배너 — 정한 순서 · 노출 셋 · 숨김 하나(bn-4 — 목 데이터 CC-31) · 링크는 같은 사이트 주소만(바깥 · // 422) · 더하기(숨김) · 노출 3개면 넷째 켜기 · 노출로 더하기 422(visible — W7 D03) · 하나 숨긴 뒤 켜기 · 자리 · 지우기 · 감사 기록", async () => {
    const r = await j("/api/admin/banners")
    assert.deepEqual(
      r.body.map((b) => [b.id, b.visible]),
      [
        ["bn-1", true],
        ["bn-2", true],
        ["bn-3", true],
        ["bn-4", false],
      ]
    )
    for (const href of ["https://evil.example", "//evil.example", "products"]) {
      const bad = await send(
        "POST",
        "/api/admin/banners",
        { title: "기획전", href, visible: true },
        { "Idempotency-Key": "k-b-" + href }
      )
      assert.deepEqual(
        [bad.status, bad.body.errors[0].field],
        [422, "href"],
        href
      )
    }
    const c = await send(
      "POST",
      "/api/admin/banners",
      {
        title: "포장 테이프 기획전",
        sub: null,
        href: "/products?category=tape",
        visible: false,
      },
      { "Idempotency-Key": "k-b1" }
    )
    assert.equal(c.status, 201)
    assert.equal(c.body.visible, false)
    // 노출 상한(W7 D03 — 거래처 홈은 노출 배너 앞 3개): 노출 3개면 넷째 켜기 · 노출로 더하기는 422(visible)
    const full = await send("PATCH", `/api/admin/banners/${c.body.id}`, {
      visible: true,
    })
    assert.deepEqual(
      [full.status, full.body.errors?.[0]?.field],
      [422, "visible"],
      "노출 3개인데 넷째 켜기"
    )
    const fullNew = await send(
      "POST",
      "/api/admin/banners",
      { title: "넷째 노출", href: "/products", visible: true },
      { "Idempotency-Key": "k-b-full" }
    )
    assert.deepEqual(
      [fullNew.status, fullNew.body.errors?.[0]?.field],
      [422, "visible"],
      "노출 3개인데 노출로 더하기"
    )
    // 하나를 먼저 숨긴 뒤 켠다
    const off = await send("PATCH", "/api/admin/banners/bn-3", {
      visible: false,
    })
    assert.equal(off.body.visible, false)
    const on = await send("PATCH", `/api/admin/banners/${c.body.id}`, {
      visible: true,
      position: 1,
    })
    assert.deepEqual(
      [on.body.visible, (await j("/api/admin/banners")).body[0].id],
      [true, c.body.id]
    )
    assert.match(
      (await audit("?action=banner.update&size=1")).items[0].summary,
      /노출 · 자리 5 → 1/
    )
    assert.equal(
      (
        await send("DELETE", `/api/admin/banners/${c.body.id}`, undefined, {
          "Idempotency-Key": "k-b2",
        })
      ).status,
      204
    )
    assert.equal((await j("/api/admin/banners")).body.length, 4)
    await send("POST", "/api/admin/review/reset")
  })
  // ── 통계 · 운영 설정(M11 · M13) ───────────────────────────────────
  await test("통계 — 일 14칸 · 주 12칸(월요일 시작) · 월 12칸 · 칸 합 = 창 합계 · 순매출 = 결제 − 환불 · 입금 확인하면 오늘 칸에 · 거래처 정렬 · 틀린 단위 400 · empty", async () => {
    await send("POST", "/api/admin/review/reset")
    const sum = (xs, k) => xs.reduce((n, x) => n + x[k], 0)
    const d = (await j("/api/admin/stats")).body
    assert.equal(d.unit, "day")
    assert.equal(d.series.length, 14)
    assert.equal(d.series.at(-1).end, d.to)
    assert.equal(sum(d.series, "paid"), d.totals.paid)
    assert.equal(sum(d.series, "orders"), d.orders)
    assert.equal(d.totals.net, d.totals.paid - d.totals.refunded)
    // 매출은 결제일 기준(주문일 아님 — MA14): 주문 목록의 결제일로 날마다 따로 셈해 칸과 견준다
    const kd = (iso) =>
      new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10)
    const os = (await j("/api/admin/orders?size=100")).body.items
    assert.ok(
      os.some(
        (o) => o.payment.paidAt && kd(o.payment.paidAt) !== kd(o.placedAt)
      ),
      "결제일과 주문일이 다른 주문이 있어야 이 단언이 뜻이 있다"
    )
    for (const x of d.series) {
      const want = os
        .filter((o) => o.payment.paidAt && kd(o.payment.paidAt) === x.start)
        .reduce((n, o) => n + o.total, 0)
      assert.equal(x.paid, want, `${x.start} 결제 합계`)
    }
    const w = (await j("/api/admin/stats?unit=week")).body
    assert.equal(w.series.length, 12)
    assert.equal(new Date(w.series[0].start + "T00:00:00Z").getUTCDay(), 1)
    const m = (await j("/api/admin/stats?unit=month")).body
    assert.equal(m.series.length, 12)
    assert.ok(m.series.every((x) => x.start.endsWith("-01")))
    // 주문은 모두 최근 30일 안 — 월 창의 주문 수는 목 데이터 16건 전부
    assert.equal(m.orders, 16)
    const nets = m.accounts.map((a) => a.net)
    assert.deepEqual(
      nets,
      [...nets].sort((a, b) => b - a)
    )
    assert.deepEqual(
      (
        await j("/api/admin/stats?unit=month&sort=companyName")
      ).body.accounts.map((a) => a.companyName),
      ["다온유통", "한빛물산"]
    )
    await send("POST", "/api/admin/orders/or-01/confirm-transfer", undefined, {
      "Idempotency-Key": "k-s1",
    })
    const d2 = (await j("/api/admin/stats")).body
    assert.equal(d2.series.at(-1).paid - d.series.at(-1).paid, 178640)
    for (const q of ["unit=year", "sort=paid"])
      assert.equal((await j("/api/admin/stats?" + q)).status, 400, q)
    const e = (await j("/api/admin/stats", { headers: review("empty") })).body
    assert.deepEqual([e.orders, e.totals.paid, e.accounts.length], [0, 0, 0])
    await send("POST", "/api/admin/review/reset")
  })
  await test("운영 설정 — 견적 유효 일수 기본 30 · 바꾸면 견적서 기본 유효기한에 바로 · 범위 · 꼴 422 · 빈 PATCH 400 · 감사 기록 전 → 뒤 · 예금주 30자까지(31자 422)", async () => {
    const g = (await j("/api/admin/settings")).body
    assert.deepEqual(
      [g.transferDeadlineDays, g.returnPeriodDays, g.quoteValidDays, g.vatRate],
      [3, 7, 30, 0.1]
    )
    const patch = (body, k) =>
      send("PATCH", "/api/admin/settings", body, { "Idempotency-Key": k })
    assert.equal((await patch({}, "k-c0")).status, 400)
    const bad = await patch(
      {
        transferDeadlineDays: 0,
        returnPeriodDays: 31,
        quoteValidDays: 91,
        depositAccount: { bank: "", number: "abc", holder: "대런패키징" },
        documents: [{ doc: "terms", version: "2026/10/01" }],
      },
      "k-c1"
    )
    assert.equal(bad.status, 422)
    assert.deepEqual(
      bad.body.errors.map((x) => x.field),
      [
        "transferDeadlineDays",
        "returnPeriodDays",
        "quoteValidDays",
        "depositAccount.bank",
        "depositAccount.number",
        "documents.terms",
      ]
    )
    assert.match(
      bad.body.errors[2].message,
      /^견적 유효 일수는 1일부터 90일까지/
    )
    const r = await patch(
      {
        quoteValidDays: 45,
        documents: [{ doc: "terms", version: "2026-11-01" }],
      },
      "k-c2"
    )
    assert.equal(r.status, 200)
    assert.equal(r.body.quoteValidDays, 45)
    const days =
      (Date.parse((await j("/api/admin/quotes/qt-01")).body.defaultValidUntil) -
        Date.now()) /
      86_400_000
    assert.ok(days > 45 && days <= 46, `기본 유효기한 ${days}일`)
    assert.equal(
      (await audit("?action=settings.update&size=1")).items[0].summary,
      "견적 유효 일수 30일 → 45일 · 이용약관 판 2026-10-01 → 2026-11-01"
    )
    // 예금주 30자까지(계약 BankAccount.holder maxLength 30 — 백엔드 8768711과 같음): 31자 422 · 30자 200
    const account = (holder) => ({
      depositAccount: { bank: g.banks[0], number: "100-200-300400", holder },
    })
    const long = await patch(account("가".repeat(31)), "k-c3")
    assert.equal(long.status, 422)
    assert.deepEqual(
      long.body.errors.map((x) => x.field),
      ["depositAccount.holder"]
    )
    assert.match(long.body.errors[0].message, /30자까지/)
    const fit = await patch(account("가".repeat(30)), "k-c4")
    assert.equal(fit.status, 200)
    assert.equal(fit.body.depositAccount.holder, "가".repeat(30))
    await send("POST", "/api/admin/review/reset")
  })
  // ── 엑셀(M12 — CSV만) ─────────────────────────────────────────────
  // 시험용 CSV 읽기(따옴표 · 쉼표 · CRLF) — 화면 · 목은 lib/csv.ts
  const csvRows = (t) => {
    const out = []
    let row = []
    let f = ""
    let q = false
    const s = t.replace(/^\uFEFF/, "")
    for (let i = 0; i < s.length; i++) {
      const c = s[i]
      if (q) {
        if (c === '"' && s[i + 1] === '"') {
          f += '"'
          i++
        } else if (c === '"') q = false
        else f += c
      } else if (c === '"' && f === "") q = true
      else if (c === ",") {
        row.push(f)
        f = ""
      } else if (c === "\n") {
        row.push(f)
        out.push(row)
        row = []
        f = ""
      } else if (c !== "\r") f += c
    }
    if (f || row.length) {
      row.push(f)
      out.push(row)
    }
    return out
  }
  const toCsvText = (rows) =>
    rows
      .map((r) =>
        r
          .map((v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v))
          .join(",")
      )
      .join("\r\n")
  const rawGet = async (url, init = {}) => {
    const r = await fetch(base + url, {
      ...init,
      headers: { ...(cookie ? { cookie } : {}), ...init.headers },
    })
    // text()는 UTF-8 BOM을 벗겨 낸다 — BOM은 바이트로 본다
    const bytes = new Uint8Array(await r.arrayBuffer())
    return {
      status: r.status,
      type: r.headers.get("content-type"),
      disp: r.headers.get("content-disposition"),
      bom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf,
      text: new TextDecoder().decode(bytes),
    }
  }
  await test("상품 내려받기 — UTF-8 CSV · BOM · 양식 머리 줄 · 거르기 그대로 · 감사 기록", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await rawGet("/api/admin/excel/products")
    assert.equal(r.status, 200)
    assert.match(r.type, /^text\/csv/)
    assert.match(r.disp, /attachment; filename=/)
    assert.ok(r.bom, "UTF-8 BOM이 없다(엑셀이 한글을 깨뜨린다)")
    const rows = csvRows(r.text)
    assert.deepEqual(rows[0], [
      "품번",
      "품명",
      "분류",
      "규격",
      "재질",
      "묶음 낱개 수",
      "낱개 이름",
      "MOQ",
      "주문 단위",
      "기본가",
      "재고",
      "적음 기준",
      "판매",
    ])
    assert.equal(rows.length, 27)
    const box = csvRows(
      (await rawGet("/api/admin/excel/products?category=box")).text
    )
    assert.equal(box.length, 6)
    assert.match(
      (await audit("?action=excel.products&size=1")).items[0].summary,
      /상품 5개/
    )
  })
  await test("상품 올리기 — 머리 줄이 다르면 422 · 오류 줄(품번 꼴 · 분류 · MOQ 배수 · 같은 품번 두 번)은 반영 막음 409 · 깨끗하면 새로 · 고침 반영 · 같은 파일은 그대로 · 미리 보기 뒤 바뀌면 409 지남", async () => {
    const exp = csvRows((await rawGet("/api/admin/excel/products")).text)
    const head = exp[0]
    const pv = (rows) =>
      send("POST", "/api/admin/excel/products/preview", {
        csv: toCsvText(rows),
        fileName: "t.csv",
      })
    const apply = (token, k) =>
      send(
        "POST",
        "/api/admin/excel/products/apply",
        { token },
        { "Idempotency-Key": k }
      )
    const bad = await pv([
      ["품번", "이름"],
      ["BX-0101", "x"],
    ])
    assert.deepEqual([bad.status, bad.body.errors[0].field], [422, "file"])
    const bx = exp.find((r) => r[0] === "BX-0101")
    const newRow = [
      "BX-0901",
      "시험 박스",
      "골판지 박스",
      "100 × 100 × 100mm",
      "",
      "10",
      "개",
      "4",
      "2",
      "5000",
      "50",
      "10",
      "판매",
    ]
    const errRows = [
      head,
      ["bx01", ...bx.slice(1)],
      [...bx.slice(0, 2), "없는 분류", ...bx.slice(3)],
      [
        "BX-0902",
        "MOQ 틀림",
        "골판지 박스",
        "규격",
        "",
        "10",
        "개",
        "3",
        "2",
        "5000",
        "50",
        "10",
        "판매",
      ],
      newRow,
      newRow,
    ]
    const e = await pv(errRows)
    assert.equal(e.status, 200)
    assert.deepEqual(
      e.body.rows.map((r) => [r.line, r.kind]),
      [
        [2, "error"],
        [3, "error"],
        [4, "error"],
        [5, "new"],
        [6, "error"],
      ]
    )
    assert.match(e.body.rows[1].errors[0], /분류 「없는 분류」가 없습니다/)
    assert.match(e.body.rows[2].errors.join(" "), /MOQ 3은 주문 단위 2의 배수/)
    assert.match(e.body.rows[4].errors[0], /두 번 있습니다/)
    const blocked = await apply(e.body.token, "k-u1")
    assert.deepEqual(
      [blocked.status, blocked.body.code],
      [409, "UPLOAD_HAS_ERRORS"]
    )
    assert.equal((await j("/api/admin/products/bx-0901")).status, 404)
    // 깨끗한 파일 — BX-0101 기본가 24,000 → 25,000 · 새 상품 하나 · 나머지 그대로
    const good = exp.map((r) =>
      r[0] === "BX-0101" ? [...r.slice(0, 9), "25000", ...r.slice(10)] : r
    )
    const g = await pv([...good, newRow])
    assert.deepEqual(g.body.counts, { new: 1, update: 1, same: 25, error: 0 })
    assert.deepEqual(g.body.rows.find((r) => r.sku === "BX-0101").changes, [
      { label: "기본가", from: "24000", to: "25000" },
    ])
    const done = await apply(g.body.token, "k-u2")
    assert.deepEqual(done.body, { created: 1, updated: 1 })
    assert.equal((await j("/api/admin/products/bx-0101")).body.listPrice, 25000)
    assert.equal((await j("/api/admin/products/bx-0901")).body.moq, 4)
    assert.match(
      (await audit("?action=excel.upload&size=1")).items[0].summary,
      /새로 1개 · 고침 1개/
    )
    // 가격 변경 이력은 상품마다(MA03 · MQ08)
    assert.equal(
      (await audit("?action=product.price&size=1")).items[0].summary,
      "기본가 24000원 → 25000원(엑셀 올리기)"
    )
    // 같은 파일을 다시 — 모두 그대로
    const again = await pv([...good, newRow])
    assert.deepEqual(again.body.counts, {
      new: 0,
      update: 0,
      same: 27,
      error: 0,
    })
    // 미리 보기 뒤 상품이 바뀌면 지남
    const p2 = await pv(
      exp.map((r) =>
        r[0] === "BX-0103" ? [...r.slice(0, 10), "9", ...r.slice(11)] : r
      )
    )
    await send("PATCH", "/api/admin/products/bx-0105", { stockQty: 1 })
    const stale = await apply(p2.body.token, "k-u3")
    assert.deepEqual([stale.status, stale.body.code], [409, "UPLOAD_STALE"])
    await send("POST", "/api/admin/review/reset")
  })
  await test("CSV 수식 주입 막이 — 품명 「=1+1」은 내려받을 때 「'=1+1」 · 다시 올리면 그대로(바뀜 없음)", async () => {
    await send("PATCH", "/api/admin/products/bx-0101", { name: "=1+1" })
    const t = (await rawGet("/api/admin/excel/products")).text
    assert.ok(t.includes(",'=1+1,"))
    const rows = csvRows(t)
    const pv = await send("POST", "/api/admin/excel/products/preview", {
      csv: toCsvText(rows),
    })
    assert.equal(pv.body.rows.find((r) => r.sku === "BX-0101").kind, "same")
    await send("POST", "/api/admin/review/reset")
  })
  await test('주문 내려받기 — 개인정보라 운영자 403 · 비밀번호 틀리면 422 · 맞으면 CSV(받는 분 · 주소 · 결제일 · 환불 금액 · 환불일 — 운영-05 · 숫자만인 우편번호는 ="…" 글자 칸 — 운영-20) · 거르기 그대로 · 감사 기록', async () => {
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const r = await send("POST", "/api/admin/excel/orders", {
        password: OPERATOR.password,
      })
      assert.equal(r.status, 403)
      assert.match(r.body.detail, /최고 관리자/)
    })
    const wrong = await send("POST", "/api/admin/excel/orders", {
      password: "nope",
    })
    assert.deepEqual(
      [wrong.status, wrong.body.errors[0].field],
      [422, "password"]
    )
    const r = await rawGet("/api/admin/excel/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: ACCOUNT.password }),
    })
    assert.equal(r.status, 200)
    const rows = csvRows(r.text)
    assert.equal(rows.length, 17)
    // 열 · 순서는 백엔드 src/admin/excel.ts ORDER_CSV_HEADERS와 같다(W8 개선 운영-05 · 4788772)
    assert.deepEqual(rows[0], [
      "주문번호",
      "주문일",
      "거래처",
      "상태",
      "결제 수단",
      "결제 상태",
      "결제일",
      "공급가 합계",
      "부가세",
      "합계",
      "환불 금액",
      "환불일",
      "받는 분",
      "연락처",
      "우편번호",
      "주소",
      "상세 주소",
      "택배사",
      "송장 번호",
    ])
    const col = (name) => rows[0].indexOf(name)
    // 숫자만인 칸은 엑셀이 앞 0을 떼지 않게 ="…"(운영-20) — 우편번호는 모두 숫자
    assert.ok(
      rows.slice(1).every((r) => /^="\d+"$/.test(r[col("우편번호")])),
      '우편번호가 ="…" 글자 칸이 아니다'
    )
    // 결제일 — 결제 완료면 「YYYY-MM-DD HH:mm」 · 입금 대기면 빈 칸 · 환불 금액 · 환불일은 환불한 주문만
    const paid = rows.find((r) => r[col("상태")] === "결제 완료")
    assert.match(paid[col("결제일")], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
    assert.deepEqual([paid[col("환불 금액")], paid[col("환불일")]], ["", ""])
    // 무통장 입금 대기 — 상태 「입금 대기」(판단 가) · 결제일 빈 칸
    const waiting = rows.find(
      (r) =>
        r[col("결제 수단")] === "무통장 입금" && r[col("상태")] === "입금 대기"
    )
    assert.ok(waiting, "무통장 「입금 대기」 줄이 없다")
    assert.equal(waiting[col("결제일")], "")
    const one = csvRows(
      (
        await rawGet("/api/admin/excel/orders", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            password: ACCOUNT.password,
            status: "preparing",
          }),
        })
      ).text
    )
    assert.equal(one.length, 2)
    assert.match(
      (await audit("?action=excel.orders&size=1")).items[0].summary,
      /주문 1건을 내려받음 — 받는 분/
    )
  })
  // ── 상품 사진(1.4.0 초안 — 백엔드 레포 docs/이미지-설계안.md §2-2 · §5) ─────────────
  // 견본 JPEG(사용자 웹 원본 사본) · 올리기는 multipart small · large(키 없음) · 고치기는 { base, baseCover, keys, cover }(대표는 순서와 따로 — 1.5.0)
  const JPG = readFileSync(
    "public/mock-images/p/i_5i2rzvswxcspsmljeqnws7527t/small.jpg"
  )
  const photoForm = (small = JPG, large = JPG, replace) => {
    const f = new FormData()
    if (small)
      f.append("small", new Blob([small], { type: "image/jpeg" }), "small.jpg")
    if (large)
      f.append("large", new Blob([large], { type: "image/jpeg" }), "large.jpg")
    if (replace) f.append("replace", replace)
    return f
  }
  const upload = (id, form = photoForm()) =>
    j(`/api/admin/products/${id}/images`, { method: "POST", body: form })
  const arrange = (id, body) =>
    send("PATCH", `/api/admin/products/${id}/images`, body)
  const keysOf = async (id) =>
    (await j(`/api/admin/products/${id}`)).body.images.map((i) => i.key)
  const coverOf = async (id) =>
    (await j(`/api/admin/products/${id}`)).body.cover
  await test("사진 올리기 — 201 · 끝 자리 · 첫 사진이면 대표(cover) · 끝에 붙은 사진은 대표가 되지 않음 · 키 꼴 i_ + base32 26자 · 받은 주소에서 세션 없이 JPEG · 상세 images 그대로 · 감사 product.update 「사진 추가」", async () => {
    assert.deepEqual(await keysOf("bx-0105"), [])
    const a = await upload("bx-0105")
    assert.equal(a.status, 201)
    assert.equal(a.body.images.length, 1)
    assert.equal(a.body.cover, a.body.images[0].key)
    const b = await upload("bx-0105")
    assert.equal(b.body.images.length, 2)
    assert.equal(b.body.images[0].key, a.body.images[0].key)
    assert.equal(b.body.cover, a.body.images[0].key)
    assert.equal(await coverOf("bx-0105"), a.body.images[0].key)
    for (const img of b.body.images) {
      assert.match(img.key, /^i_[a-z2-7]{26}$/)
      const r = await fetch(img.small)
      assert.deepEqual(
        [r.status, r.headers.get("content-type")],
        [200, "image/jpeg"]
      )
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(JPG))
    }
    assert.deepEqual(
      await keysOf("bx-0105"),
      b.body.images.map((i) => i.key)
    )
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "사진 추가 — 2번째(모두 2장)"
    )
    // 견본 키는 정적 파일 주소 — 그 주소에서 JPEG가 온다
    const sample = (await j("/api/admin/products/bx-0101")).body.images
    assert.equal(sample.length, 3)
    assert.equal(
      (await fetch(sample[0].large)).headers.get("content-type"),
      "image/jpeg"
    )
  })
  await test("사진 올리기 거절 — JPEG 아님 409 IMAGE_INVALID(첫 바이트 — 이름 .jpg여도) · 한 파일 2MB 넘음 409 IMAGE_INVALID(데모 전환 — 전 4MB) · 6번째 409 IMAGE_LIMIT · 칸 빠짐 400 · replace가 사진 키 꼴 밖이면 400(사진 그대로 — CC-43) · 없는 상품 404 · 세션 없음 401", async () => {
    const text = await upload("bx-0105", photoForm(Buffer.from("not a jpeg")))
    assert.deepEqual([text.status, text.body.code], [409, "IMAGE_INVALID"])
    assert.match(text.body.detail, /JPG · PNG/)
    const big = Buffer.concat([
      JPG,
      Buffer.alloc(2 * 1024 * 1024 + 1 - JPG.length),
    ])
    const tooBig = await upload("bx-0105", photoForm(JPG, big))
    assert.deepEqual([tooBig.status, tooBig.body.code], [409, "IMAGE_INVALID"])
    assert.deepEqual(await keysOf("tp-0301").then((k) => k.length), 5)
    const sixth = await upload("tp-0301")
    assert.deepEqual([sixth.status, sixth.body.code], [409, "IMAGE_LIMIT"])
    assert.equal((await keysOf("tp-0301")).length, 5)
    assert.equal((await upload("bx-0105", photoForm(JPG, null))).status, 400)
    // replace는 계약 pattern ^i_[a-z2-7]{26}$ — 밖이면 400 · 사진 그대로(빈 글은 「없음」이라 넣지 않는다 · 백엔드 · 목 같은 규칙 · CC-43)
    const kept = await keysOf("bx-0101")
    for (const bad of ["../../etc/passwd", "I_" + "A".repeat(26), "i_short"]) {
      const r = await upload("bx-0101", photoForm(JPG, JPG, bad))
      assert.deepEqual([r.status, r.body.code], [400, "BAD_REQUEST"], bad)
      assert.equal(
        r.body.detail,
        "바꿀 사진(replace)은 사진 키(i_로 시작하는 28자)로 보내 주십시오."
      )
    }
    assert.deepEqual(await keysOf("bx-0101"), kept)
    assert.equal((await upload("nope")).status, 404)
    const saved = cookie
    cookie = null
    assert.equal((await upload("bx-0105")).status, 401)
    cookie = saved
    await send("POST", "/api/admin/review/reset")
  })
  await test("사진 바꾸기(replace · W2 판정 G8) — 5장 상품에서 201 · 같은 자리 · 5장 그대로 · 옛 키 빠짐 · 대표(셋째)를 바꾸면 새 키가 대표 · 대표 아닌 것을 바꾸면 대표 그대로 · 감사 「사진 바꿈」 · 같은 키로 다시 → 409 IMAGES_CHANGED · 다른 상품 키 409 · 저장소 실패(503)면 옛 사진 그대로", async () => {
    const k = await keysOf("tp-0301")
    assert.equal(k.length, 5)
    assert.equal(await coverOf("tp-0301"), k[2])
    const r = await upload("tp-0301", photoForm(JPG, JPG, k[2]))
    assert.equal(r.status, 201)
    const after = r.body.images.map((i) => i.key)
    assert.equal(after.length, 5)
    assert.deepEqual(
      [after[0], after[1], after[3], after[4]],
      [k[0], k[1], k[3], k[4]]
    )
    assert.ok(!after.includes(k[2]) && /^i_[a-z2-7]{26}$/.test(after[2]))
    assert.equal(r.body.cover, after[2])
    assert.deepEqual(await keysOf("tp-0301"), after)
    assert.equal(await coverOf("tp-0301"), after[2])
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "사진 바꿈 — 3번째(모두 5장)"
    )
    const again = await upload("tp-0301", photoForm(JPG, JPG, k[2]))
    assert.deepEqual([again.status, again.body.code], [409, "IMAGES_CHANGED"])
    const other = (await keysOf("bx-0101"))[0]
    const wrong = await upload("tp-0301", photoForm(JPG, JPG, other))
    assert.deepEqual([wrong.status, wrong.body.code], [409, "IMAGES_CHANGED"])
    const down = await j("/api/admin/products/tp-0301/images", {
      method: "POST",
      body: photoForm(JPG, JPG, after[0]),
      headers: review("photo_fail"),
    })
    assert.deepEqual(
      [down.status, down.body.code],
      [503, "STORAGE_UNAVAILABLE"]
    )
    assert.deepEqual(await keysOf("tp-0301"), after)
    const plain = await upload("tp-0301", photoForm(JPG, JPG, after[0]))
    assert.equal(plain.status, 201)
    assert.equal(plain.body.cover, after[2])
    await send("POST", "/api/admin/review/reset")
  })
  await test("사진 고치기 — 순서 · 대표 · 빼기를 최종 목록 · 대표 하나로 200 → 상세가 그 순서 · 대표 · 감사 요약(뺌 · 순서 · 대표) · 빼면 다시 붙일 수 없음(422)", async () => {
    const k = await keysOf("bx-0101")
    assert.equal(await coverOf("bx-0101"), k[0])
    const r = await arrange("bx-0101", {
      base: k,
      baseCover: k[0],
      keys: [k[2], k[0]],
      cover: k[2],
    })
    assert.equal(r.status, 200)
    assert.deepEqual(
      r.body.images.map((i) => i.key),
      [k[2], k[0]]
    )
    assert.equal(r.body.cover, k[2])
    assert.deepEqual(await keysOf("bx-0101"), [k[2], k[0]])
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "사진 뺌 1장 · 사진 순서 바꿈 · 대표 사진 바꿈(모두 2장)"
    )
    const back = await arrange("bx-0101", {
      base: [k[2], k[0]],
      baseCover: k[2],
      keys: [k[2], k[0], k[1]],
      cover: k[2],
    })
    assert.deepEqual([back.status, back.body.errors?.[0]?.field], [422, "keys"])
    // 바뀐 것이 없으면 그대로 200(감사 줄 없음)
    const before = (await audit("?size=1")).items[0].id
    assert.equal(
      (
        await arrange("bx-0101", {
          base: [k[2], k[0]],
          baseCover: k[2],
          keys: [k[2], k[0]],
          cover: k[2],
        })
      ).status,
      200
    )
    assert.equal((await audit("?size=1")).items[0].id, before)
    await send("POST", "/api/admin/review/reset")
  })
  await test("대표는 순서와 따로(1.5.0) — 목 데이터 tp-0301은 셋째가 대표 · 대표를 셋째로 → 순서 그대로 · 상세 cover · 감사 「대표 사진 바꿈」만 · 앞뒤를 바꿔도 대표 그대로 · 대표를 빼고 남은 첫째를 cover로 → 첫째가 대표 · 모두 빼면 cover null", async () => {
    const t = await keysOf("tp-0301")
    assert.equal(await coverOf("tp-0301"), t[2])
    const k = await keysOf("bx-0101")
    assert.equal(await coverOf("bx-0101"), k[0])
    const third = await arrange("bx-0101", {
      base: k,
      baseCover: k[0],
      keys: k,
      cover: k[2],
    })
    assert.equal(third.status, 200)
    assert.deepEqual(
      [third.body.images.map((i) => i.key), third.body.cover],
      [k, k[2]]
    )
    assert.deepEqual(
      [await keysOf("bx-0101"), await coverOf("bx-0101")],
      [k, k[2]]
    )
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "대표 사진 바꿈(모두 3장)"
    )
    const swapped = [k[0], k[2], k[1]]
    const moved = await arrange("bx-0101", {
      base: k,
      baseCover: k[2],
      keys: swapped,
      cover: k[2],
    })
    assert.deepEqual([moved.status, moved.body.cover], [200, k[2]])
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "사진 순서 바꿈(모두 3장)"
    )
    const left = [k[0], k[1]]
    const gone = await arrange("bx-0101", {
      base: swapped,
      baseCover: k[2],
      keys: left,
      cover: left[0],
    })
    assert.deepEqual([gone.status, gone.body.cover], [200, k[0]])
    assert.deepEqual(
      [await keysOf("bx-0101"), await coverOf("bx-0101")],
      [left, k[0]]
    )
    const none = await arrange("bx-0101", {
      base: left,
      baseCover: k[0],
      keys: [],
      cover: null,
    })
    assert.deepEqual([none.status, none.body.cover], [200, null])
    assert.equal(await coverOf("bx-0101"), null)
    await send("POST", "/api/admin/review/reset")
  })
  await test("사진 고치기 거절 — 불러온 목록(base)이 지금과 다르면 409 · 불러온 대표(baseCover)만 달라도 409 IMAGES_CHANGED · 겹친 키 422 · 모르는 키 422 · cover가 keys 밖 · keys가 있는데 cover null · keys가 비었는데 cover → 422 · base · cover 없음 400 · 없는 상품 404", async () => {
    const k = await keysOf("bx-0101")
    const ok = { base: k, baseCover: k[0], keys: k, cover: k[0] }
    const stale = await arrange("bx-0101", {
      ...ok,
      base: [k[1], k[0], k[2]],
    })
    assert.deepEqual([stale.status, stale.body.code], [409, "IMAGES_CHANGED"])
    assert.match(stale.body.detail, /다시 불러온 뒤/)
    const staleCover = await arrange("bx-0101", { ...ok, baseCover: k[1] })
    assert.deepEqual(
      [staleCover.status, staleCover.body.code],
      [409, "IMAGES_CHANGED"]
    )
    const dup = await arrange("bx-0101", { ...ok, keys: [k[0], k[0]] })
    assert.deepEqual([dup.status, dup.body.errors[0].field], [422, "keys"])
    const other = await arrange("bx-0101", {
      ...ok,
      keys: [k[0], "i_aaaaaaaaaaaaaaaaaaaaaaaaaa"],
    })
    assert.equal(other.status, 422)
    const outside = await arrange("bx-0101", {
      ...ok,
      keys: [k[0], k[1]],
      cover: k[2],
    })
    assert.deepEqual(
      [outside.status, outside.body.errors?.[0]?.field],
      [422, "cover"]
    )
    const nullCover = await arrange("bx-0101", { ...ok, cover: null })
    assert.deepEqual(
      [nullCover.status, nullCover.body.errors?.[0]?.field],
      [422, "cover"]
    )
    const emptyWithCover = await arrange("bx-0101", { ...ok, keys: [] })
    assert.deepEqual(
      [emptyWithCover.status, emptyWithCover.body.errors?.[0]?.field],
      [422, "cover"]
    )
    assert.equal((await arrange("bx-0101", { keys: k })).status, 400)
    assert.equal(
      (await arrange("bx-0101", { base: k, keys: k, baseCover: k[0] })).status,
      400
    )
    assert.equal(
      (
        await arrange("nope", {
          base: [],
          baseCover: null,
          keys: [],
          cover: null,
        })
      ).status,
      404
    )
    assert.deepEqual(
      [await keysOf("bx-0101"), await coverOf("bx-0101")],
      [k, k[0]]
    )
  })
  await test("동시 고치기 — 같은 base로 둘을 한꺼번에 × 5번 → 성공은 언제나 하나 · 나머지 409 IMAGES_CHANGED · 결과는 이긴 쪽", async () => {
    for (let round = 0; round < 5; round++) {
      const k = await keysOf("tp-0301")
      const c = await coverOf("tp-0301")
      const a = [...k].reverse()
      const b = [k[1], k[0], ...k.slice(2)]
      const rs = await Promise.all([
        arrange("tp-0301", { base: k, baseCover: c, keys: a, cover: c }),
        arrange("tp-0301", { base: k, baseCover: c, keys: b, cover: c }),
      ])
      const won = rs.filter((r) => r.status === 200)
      assert.equal(won.length, 1, `${round}번째: ${rs.map((r) => r.status)}`)
      assert.equal(rs.find((r) => r.status !== 200).body.code, "IMAGES_CHANGED")
      assert.deepEqual(
        await keysOf("tp-0301"),
        won[0].body.images.map((i) => i.key)
      )
    }
    await send("POST", "/api/admin/review/reset")
  })
  await test("동시 대표 바꾸기 — 같은 base · baseCover로 대표만 다르게 둘을 한꺼번에 × 5번 → 성공은 언제나 하나 · 나머지 409 IMAGES_CHANGED · 순서 그대로 · 대표는 이긴 쪽", async () => {
    for (let round = 0; round < 5; round++) {
      const k = await keysOf("tp-0301")
      const c = await coverOf("tp-0301")
      const others = k.filter((x) => x !== c)
      const [x, y] = [others[round % 4], others[(round + 1) % 4]]
      const rs = await Promise.all([
        arrange("tp-0301", { base: k, baseCover: c, keys: k, cover: x }),
        arrange("tp-0301", { base: k, baseCover: c, keys: k, cover: y }),
      ])
      const won = rs.filter((r) => r.status === 200)
      assert.equal(won.length, 1, `${round}번째: ${rs.map((r) => r.status)}`)
      assert.equal(rs.find((r) => r.status !== 200).body.code, "IMAGES_CHANGED")
      assert.deepEqual(
        [await keysOf("tp-0301"), await coverOf("tp-0301")],
        [k, won[0].body.cover]
      )
    }
    await send("POST", "/api/admin/review/reset")
  })
  await test("사진만 바꾼 뒤 엑셀 반영 → 200(미리 보기 지문에 사진이 들지 않는다 — 설계안 §1 ②)", async () => {
    const rows = csvRows((await rawGet("/api/admin/excel/products")).text)
    const edited = rows.map((r) =>
      r[0] === "BX-0101" ? [...r.slice(0, 9), "25000", ...r.slice(10)] : r
    )
    const pv = await send("POST", "/api/admin/excel/products/preview", {
      csv: toCsvText(edited),
      fileName: "t.csv",
    })
    const k = await keysOf("bx-0101")
    assert.equal(
      (
        await arrange("bx-0101", {
          base: k,
          baseCover: k[0],
          keys: [k[1], k[0], k[2]],
          cover: k[2],
        })
      ).status,
      200
    )
    assert.equal((await upload("bx-0105")).status, 201)
    const done = await send(
      "POST",
      "/api/admin/excel/products/apply",
      { token: pv.body.token },
      { "Idempotency-Key": "k-photo-excel" }
    )
    assert.equal(done.status, 200, JSON.stringify(done.body))
    await send("POST", "/api/admin/review/reset")
  })
  // ── 1.10.0(계약 CC-48) — 줄 이름은 「1.10.0 <묶음> …」 · 묶음마다 아래 자리에만 더한다 · 목을 바꾸면 줄 끝에 목 리셋 ───
  // SMOKE_GREP으로 고르면 앞의 로그인 줄을 건너뛴다 — 쿠키가 없으면 여기서 최고 관리자로
  if (!cookie) cookie = cookieOf(await login(ACCOUNT.email, ACCOUNT.password))
  // 가 거래처 · 가입
  // SMOKE_GREP으로 앞 줄(로그인)을 건너뛰면 쿠키가 없다 — 여기서 로그인(앞 줄이 돌았으면 그대로)
  if (!cookie) cookie = cookieOf(await login(ACCOUNT.email, ACCOUNT.password))
  await test("1.10.0 가 정지 · 해제(8-①) — 운영자 403 · 사유 빠짐 400 · 1자 422 · 가입 신청 · 없는 id 404 · 정지 200(suspended · 사유 · 시각) · 같은 키 한 번 · 다시 정지 409 ALREADY_SUSPENDED · 목록 status 거르기 · 정지 거래처도 상세 · 가격 바꾸기 · 감사 account.suspend · 해제 200 · 다시 해제 409 NOT_SUSPENDED · 감사 account.resume", async () => {
    await send("POST", "/api/admin/review/reset")
    const url = "/api/admin/accounts/acc-hanbit"
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      for (const [path, body] of [
        ["/suspend", { reason: "운영자 시도" }],
        ["/resume", undefined],
      ]) {
        const r = await send("POST", url + path, body, {
          "idempotency-key": `k-sus-op${path}`,
        })
        assert.equal(r.status, 403, path)
        assert.equal(r.body.code, "FORBIDDEN")
        assert.match(r.body.detail, /최고 관리자/)
      }
    })
    assert.equal(
      (
        await send(
          "POST",
          url + "/suspend",
          {},
          { "idempotency-key": "k-sus0" }
        )
      ).status,
      400
    )
    const short = await send(
      "POST",
      url + "/suspend",
      { reason: "x" },
      { "idempotency-key": "k-sus1" }
    )
    assert.equal(short.status, 422)
    assert.equal(short.body.errors[0].field, "reason")
    for (const id of ["acc-saebom", "acc-none"])
      assert.equal(
        (
          await send(
            "POST",
            `/api/admin/accounts/${id}/suspend`,
            { reason: "없는 거래처" },
            { "idempotency-key": `k-sus-${id}` }
          )
        ).status,
        404,
        id
      )
    const reason = "잘못 승인한 거래처 — 사업자등록증 번호 다름"
    const [a, b] = [
      await send(
        "POST",
        url + "/suspend",
        { reason },
        { "idempotency-key": "k-sus2" }
      ),
      await send(
        "POST",
        url + "/suspend",
        { reason },
        { "idempotency-key": "k-sus2" }
      ),
    ]
    assert.equal(a.status, 200)
    assert.equal(a.body.status, "suspended")
    assert.equal(a.body.suspension.reason, reason)
    assert.ok(Math.abs(Date.parse(a.body.suspension.at) - Date.now()) < 60_000)
    assert.deepEqual(b.body, a.body)
    const again = await send(
      "POST",
      url + "/suspend",
      { reason },
      { "idempotency-key": "k-sus3" }
    )
    assert.equal(again.status, 409)
    assert.equal(again.body.code, "ALREADY_SUSPENDED")
    assert.equal(again.body.accountStatus, "suspended")
    const top = (await audit("?action=account.suspend&size=1")).items[0]
    assert.equal(top.target.id, "acc-hanbit")
    assert.match(top.summary, /잘못 승인한 거래처/)
    // 목록 — status 없으면 둘 다(목 데이터의 정지 거래처 acc-gaon 포함) · 거르기 · 틀린 값 400
    const ids = async (q) =>
      (await j("/api/admin/accounts" + q)).body.items.map((x) => [
        x.id,
        x.status,
      ])
    assert.deepEqual(await ids(""), [
      ["acc-gaon", "suspended"],
      ["acc-dawon", "approved"],
      ["acc-hanbit", "suspended"],
    ])
    assert.deepEqual(await ids("?status=suspended"), [
      ["acc-gaon", "suspended"],
      ["acc-hanbit", "suspended"],
    ])
    assert.deepEqual(await ids("?status=approved"), [["acc-dawon", "approved"]])
    assert.equal((await j("/api/admin/accounts?status=pending")).status, 400)
    // 정지 거래처도 상세 · 상품별 가격 · 가격 바꾸기(계약 — 승인 · 정지된 거래처만)
    const d = await j(url)
    assert.equal(d.body.status, "suspended")
    assert.equal(d.body.suspension.reason, reason)
    assert.equal((await j(url + "/prices")).status, 200)
    assert.equal(
      (
        await send(
          "POST",
          url + "/pricing",
          { expectedPricingVersion: d.body.pricingVersion, discountRate: 0.05 },
          { "idempotency-key": "k-sus4" }
        )
      ).status,
      200
    )
    // 해제
    const back = await send("POST", url + "/resume", undefined, {
      "idempotency-key": "k-res1",
    })
    assert.equal(back.status, 200)
    assert.equal(back.body.status, "approved")
    assert.equal(back.body.suspension, null)
    const twice = await send("POST", url + "/resume", undefined, {
      "idempotency-key": "k-res2",
    })
    assert.equal(twice.status, 409)
    assert.equal(twice.body.code, "NOT_SUSPENDED")
    assert.equal(twice.body.accountStatus, "approved")
    assert.equal(
      (await audit("?action=account.resume&size=1")).items[0].target.id,
      "acc-hanbit"
    )
    assert.equal(
      (
        await send("POST", "/api/admin/accounts/acc-saebom/resume", undefined, {
          "idempotency-key": "k-res3",
        })
      ).status,
      404
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 가 등록증 다시 보기(8-③) — 상세 bizCert 이름 · 최고 관리자 200 inline · 잠금 CSP(sandbox — 가입 신청 등록증과 같은 값) · 감사 account.biz_cert · 정지 거래처도 · 운영자 403 · 가입 신청 · 없는 id 404 · 세션 없이 401", async () => {
    const url = "/api/admin/accounts/acc-hanbit/biz-cert"
    assert.deepEqual((await j("/api/admin/accounts/acc-hanbit")).body.bizCert, {
      name: "사업자등록증_한빛물산.pdf",
    })
    const f = await fetch(base + url, { headers: { cookie } })
    assert.equal(f.status, 200)
    assert.match(f.headers.get("content-type"), /image\/svg\+xml/)
    assert.equal(f.headers.get("content-disposition"), "inline")
    assert.equal(
      f.headers.get("content-security-policy"),
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox"
    )
    assert.match(await f.text(), /한빛물산/)
    const top = (await audit("?action=account.biz_cert&size=1")).items[0]
    assert.equal(top.target.id, "acc-hanbit")
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/accounts/acc-hanbit/suspend",
          { reason: "등록증 시험" },
          { "idempotency-key": "k-cert-sus" }
        )
      ).status,
      200
    )
    assert.equal((await fetch(base + url, { headers: { cookie } })).status, 200)
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    const denied = await as(op, () => j(url))
    assert.equal(denied.status, 403)
    assert.match(denied.body.detail, /최고 관리자/)
    assert.equal(
      (await j("/api/admin/accounts/acc-saebom/biz-cert")).status,
      404
    )
    assert.equal((await j("/api/admin/accounts/acc-none/biz-cert")).status, 404)
    assert.equal((await fetch(base + url)).status, 401)
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 가 가격 조건 영향 수(정책 ⑰ · 마-21 · 라-14) — 한빛물산(전체 − gl-0810): 분류 box만 → 판매 제한 1 · 장바구니 3 · 견적함 2 · 견적 4 / bx-0103 더 막기 → 0 · 1 · 0 · 1 / 제한 풀기 → 1 · 0 · 0 · 0 · 운영자도 200 · 바뀌지 않음 · mode 틀림 · except 201개 400 · 가입 신청 404", async () => {
    const url = "/api/admin/accounts/acc-hanbit/pricing/impact"
    const four = (b) => [
      b.restrictionsDropped,
      b.cartLines,
      b.basketLines,
      b.openQuotes,
    ]
    const cat = await j(url + "?mode=categories&categories=box")
    assert.equal(cat.status, 200)
    assert.deepEqual(four(cat.body), [1, 3, 2, 4])
    const more = await j(url + "?mode=all&except=gl-0810&except=bx-0103")
    assert.deepEqual(four(more.body), [0, 1, 0, 1])
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    const open = await as(op, () => j(url + "?mode=all"))
    assert.equal(open.status, 200)
    assert.deepEqual(four(open.body), [1, 0, 0, 0])
    // 읽기만 — 판매 상품 그대로
    assert.deepEqual((await j("/api/admin/accounts/acc-hanbit")).body.offer, {
      mode: "all",
      except: ["gl-0810"],
      categories: [],
    })
    assert.equal((await j(url + "?mode=some")).status, 400)
    assert.equal((await j(url)).status, 400)
    const many = Array.from({ length: 201 }, (_, i) => `except=x${i}`).join("&")
    assert.equal((await j(url + "?mode=all&" + many)).status, 400)
    assert.equal(
      (await j("/api/admin/accounts/acc-saebom/pricing/impact?mode=all"))
        .status,
      404
    )
  })
  await test("1.10.0 가 승인 때 할인율(7-③) · 신청 취소(정책 ⑬) — 할인율 1 · 0원이 되는 0.9999 → 422 discountRate(바뀌지 않음) · 12.5% 승인 → 거래처 할인율 0.125 · 판 1 · 감사 「할인율 12.5%」 · null이면 0 · 거래처가 취소한 신청(검토 상태 canceled) → 409 SIGNUP_CANCELED · 「거래처가 가입 신청을 취소했습니다」", async () => {
    await send("POST", "/api/admin/review/reset")
    const decide = (body, k, extra = {}) =>
      send("POST", "/api/admin/signups/acc-saebom/decide", body, {
        "idempotency-key": k,
        ...extra,
      })
    for (const [rate, re] of [
      [1, /0 이상 1 미만/],
      [0.9999, /0원이 됩니다/],
    ]) {
      const r = await decide(
        { approve: true, grade: "B", discountRate: rate },
        `k-dr-${rate}`
      )
      assert.equal(r.status, 422, String(rate))
      assert.equal(r.body.errors[0].field, "discountRate")
      assert.match(r.body.errors[0].message, re)
    }
    assert.equal(
      (await j("/api/admin/signups/acc-saebom")).body.status,
      "pending"
    )
    const canceled = await decide(
      { approve: true, grade: "B" },
      "k-dr-cancel",
      review("canceled")
    )
    assert.equal(canceled.status, 409)
    assert.equal(canceled.body.code, "SIGNUP_CANCELED")
    assert.equal(canceled.body.title, "거래처가 가입 신청을 취소했습니다")
    assert.match(canceled.body.detail, /새로고침/)
    const ok = await decide(
      { approve: true, grade: "A", discountRate: 0.125 },
      "k-dr-ok"
    )
    assert.equal(ok.status, 200)
    const acc = (await j("/api/admin/accounts/acc-saebom")).body
    assert.deepEqual(
      [acc.discountRate, acc.pricingVersion, acc.grade],
      [0.125, 1, "A"]
    )
    assert.match(
      (await audit("?action=signup.approve&size=1")).items[0].summary,
      /할인율 12\.5%/
    )
    await send("POST", "/api/admin/review/reset")
    assert.equal(
      (
        await decide(
          { approve: true, grade: null, discountRate: null },
          "k-dr-null"
        )
      ).status,
      200
    )
    assert.equal(
      (await j("/api/admin/accounts/acc-saebom")).body.discountRate,
      0
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 가 주문 목록 · 내보내기 accountId(13-③) — 다온유통 1건 · 한빛물산 15건(다른 거르기와 함께) · 없는 거래처는 빈 목록 · 내보내기도 같은 거르기", async () => {
    const page = async (q) => (await j("/api/admin/orders" + q)).body
    const dawon = await page("?accountId=acc-dawon")
    assert.equal(dawon.total, 1)
    assert.ok(dawon.items.every((x) => x.accountId === "acc-dawon"))
    const hanbit = await page("?accountId=acc-hanbit&size=100")
    assert.equal(hanbit.total, 15)
    assert.ok(hanbit.items.every((x) => x.accountId === "acc-hanbit"))
    const both = await page("?accountId=acc-hanbit&status=preparing")
    assert.ok(
      both.items.every(
        (x) => x.accountId === "acc-hanbit" && x.status === "preparing"
      )
    )
    assert.equal((await page("?accountId=acc-none")).total, 0)
    const csv = csvRows(
      (
        await rawGet("/api/admin/excel/orders", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            password: ACCOUNT.password,
            accountId: "acc-dawon",
          }),
        })
      ).text
    )
    assert.equal(csv.length, 2)
    assert.equal(csv[1][2], "다온유통")
  })
  // (가 끝)

  // 나 견적 · 주문
  if (!cookie) cookie = cookieOf(await login(ACCOUNT.email, ACCOUNT.password))
  /** 나 묶음 줄은 스스로 로그인한다(SMOKE_GREP으로 앞 줄 없이 돌아도) — 최고 관리자 · 운영자 */
  const asAdmin10 = async (fn) =>
    as(await loginCookie(ACCOUNT.email, ACCOUNT.password), fn)
  const asOperator10 = async (fn) =>
    as(await loginCookie(OPERATOR.email, OPERATOR.password), fn)
  await test("1.10.0 나 견적 거절(9-①) — 요청됨 200 rejected · rejectReason · 감사 quote.reject(사유) · 같은 키 한 번 · 사유 1자 · 201자 422 · reason 없음 400 · 거절한 견적 다시 거절 · 견적서 보내기 409 QUOTE_CLOSED(quoteStatus) · 전환됨 409 QUOTE_ALREADY_CONVERTED · 거래처가 거둔 견적(qt-08) 거절 · 견적서 보내기 409 QUOTE_CLOSED(withdrawn) · 기한 지남도 거절 · 운영자도 · 없는 견적 404", async () => {
    await send("POST", "/api/admin/review/reset")
    const rej = (id, body, k) =>
      send("POST", `/api/admin/quotes/${id}/reject`, body, {
        "Idempotency-Key": k,
      })
    await asAdmin10(async () => {
      assert.equal((await rej("qt-01", {}, "k-qr0")).status, 400)
      for (const reason of ["가", "가".repeat(201)]) {
        const bad = await rej("qt-01", { reason }, `k-qr-${reason.length}`)
        assert.equal(bad.status, 422, `${reason.length}자`)
        assert.deepEqual(
          bad.body.errors.map((e) => e.field),
          ["reason"]
        )
      }
      const ok = await rej(
        "qt-01",
        { reason: "  요청 품목이 단종되었습니다.  " },
        "k-qr1"
      )
      assert.equal(ok.status, 200, JSON.stringify(ok.body))
      assert.equal(ok.body.status, "rejected")
      assert.equal(ok.body.rejectReason, "요청 품목이 단종되었습니다.")
      // 같은 키 다시 — 처음 결과 그대로(두 번 거절하지 않음)
      const again = await rej(
        "qt-01",
        { reason: "  요청 품목이 단종되었습니다.  " },
        "k-qr1"
      )
      assert.equal(again.status, 200)
      const log = await audit("?action=quote.reject&size=5")
      assert.equal(log.total, 1)
      assert.equal(log.items[0].target.id, "qt-01")
      assert.match(log.items[0].summary, /요청 품목이 단종되었습니다/)
      assert.equal(
        (await j("/api/admin/quotes?status=rejected")).body.items[0].id,
        "qt-01"
      )
      const twice = await rej("qt-01", { reason: "다시 거절" }, "k-qr2")
      assert.equal(twice.status, 409)
      assert.deepEqual(
        [twice.body.code, twice.body.quoteStatus],
        ["QUOTE_CLOSED", "rejected"]
      )
      const offer = await send(
        "POST",
        "/api/admin/quotes/qt-01/offer",
        {
          lines: [
            { productId: "bx-0103", quotedPackPrice: 25000 },
            { productId: "bx-0105", quotedPackPrice: 26000 },
          ],
          validUntil: new Date(Date.now() + 5 * 86_400_000).toISOString(),
        },
        { "Idempotency-Key": "k-qr3" }
      )
      assert.equal(offer.status, 409)
      assert.deepEqual(
        [offer.body.code, offer.body.quoteStatus],
        ["QUOTE_CLOSED", "rejected"]
      )
      const conv = await rej("qt-03", { reason: "전환된 견적" }, "k-qr4")
      assert.equal(conv.status, 409)
      assert.deepEqual(
        [conv.body.code, conv.body.quoteStatus],
        ["QUOTE_ALREADY_CONVERTED", "converted"]
      )
      // 거래처가 거둔 견적(1.10.0 9-③ — 목 데이터 qt-08)도 끝난 견적 — 백엔드 quoteClosed와 같은 글
      const wd = await rej("qt-08", { reason: "거둔 견적" }, "k-qr7")
      assert.deepEqual(
        [wd.status, wd.body.code, wd.body.quoteStatus],
        [409, "QUOTE_CLOSED", "withdrawn"]
      )
      assert.match(wd.body.detail, /거래처가 견적 요청을 거뒀습니다/)
      const wdOffer = await send(
        "POST",
        "/api/admin/quotes/qt-08/offer",
        {
          lines: [{ productId: "lb-0640", quotedPackPrice: 9000 }],
          validUntil: new Date(Date.now() + 5 * 86_400_000).toISOString(),
        },
        { "Idempotency-Key": "k-qr8" }
      )
      assert.deepEqual(
        [wdOffer.status, wdOffer.body.code, wdOffer.body.quoteStatus],
        [409, "QUOTE_CLOSED", "withdrawn"]
      )
      assert.equal(
        (await rej("nope", { reason: "없는 견적" }, "k-qr5")).status,
        404
      )
    })
    await asOperator10(async () => {
      const exp = await rej("qt-04", { reason: "기한이 지난 견적" }, "k-qr6")
      assert.equal(exp.status, 200, JSON.stringify(exp.body))
      assert.equal(exp.body.status, "rejected")
    })
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 나 견적 답(9-②) — offerQuote reply(앞뒤 빈칸 뗌) → 상세 reply · 1,001자 422(reply) · 글 아님 400 · 다시 보내며 빼면 null(판마다 덮음) · 빈 글도 null", async () => {
    await send("POST", "/api/admin/review/reset")
    const body = (reply) => ({
      lines: [
        { productId: "bx-0103", quotedPackPrice: 25000 },
        { productId: "bx-0105", quotedPackPrice: 26000 },
      ],
      validUntil: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      ...(reply === undefined ? {} : { reply }),
    })
    const post = (b, k) =>
      send("POST", "/api/admin/quotes/qt-01/offer", b, {
        "Idempotency-Key": k,
      })
    await asAdmin10(async () => {
      assert.equal((await post(body(3), "k-qa0")).status, 400)
      const long = await post(body("가".repeat(1001)), "k-qa1")
      assert.equal(long.status, 422)
      assert.deepEqual(
        long.body.errors.map((e) => e.field),
        ["reply"]
      )
      const ok = await post(body("  묶음 단가로 맞췄습니다.  "), "k-qa2")
      assert.equal(ok.status, 200, JSON.stringify(ok.body))
      assert.equal(ok.body.reply, "묶음 단가로 맞췄습니다.")
      assert.equal(
        (await j("/api/admin/quotes/qt-01")).body.reply,
        "묶음 단가로 맞췄습니다."
      )
      const none = await post(body(undefined), "k-qa3")
      assert.equal(none.status, 200)
      assert.equal(none.body.reply, null)
      assert.equal((await post(body("   "), "k-qa4")).body.reply, null)
    })
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 나 요청 거절(6-①) — 취소 요청 · 반품 요청에 reject_claim(완료 다음) · 사유 없음 400 · 1자 422 · 취소 요청 → 결제 완료(요청 전) · claim null · 이력 claim_rejected · 결제 그대로 · 감사 order.claim_reject(사유) · 같은 키 한 번 · 열린 요청 없음 409 TRANSITION_NOT_ALLOWED(orderStatus) · 반품 요청 → 출고 완료(운영자도) · 없는 주문 404", async () => {
    await send("POST", "/api/admin/review/reset")
    const rej = (id, body, k) =>
      send("POST", `/api/admin/orders/${id}/claim/reject`, body, {
        "Idempotency-Key": k,
      })
    await asAdmin10(async () => {
      assert.deepEqual((await order("or-10")).actions.slice(0, 2), [
        "complete_cancel",
        "reject_claim",
      ])
      assert.equal((await rej("or-10", {}, "k-cr0")).status, 400)
      const short = await rej("or-10", { reason: "가" }, "k-cr1")
      assert.equal(short.status, 422)
      assert.deepEqual(
        short.body.errors.map((e) => e.field),
        ["reason"]
      )
      const why = "이미 출고 준비가 끝나 취소할 수 없습니다."
      const ok = await rej("or-10", { reason: ` ${why} ` }, "k-cr2")
      assert.equal(ok.status, 200, JSON.stringify(ok.body))
      assert.equal(ok.body.status, "paid")
      assert.equal(ok.body.claim, null)
      assert.equal(ok.body.payment.status, "paid")
      assert.ok(!ok.body.actions.includes("reject_claim"))
      assert.ok(ok.body.actions.includes("prepare"))
      assert.deepEqual(
        ok.body.history.at(-1).event + " " + ok.body.history.at(-1).status,
        "claim_rejected paid"
      )
      assert.equal(
        (await rej("or-10", { reason: ` ${why} ` }, "k-cr2")).status,
        200
      )
      const log = await audit("?action=order.claim_reject&size=5")
      assert.equal(log.total, 1)
      assert.equal(log.items[0].target.id, "or-10")
      assert.match(log.items[0].summary, /이미 출고 준비가 끝나/)
      const twice = await rej("or-10", { reason: why }, "k-cr3")
      assert.equal(twice.status, 409)
      assert.deepEqual(
        [twice.body.code, twice.body.orderStatus, twice.body.paymentStatus],
        ["TRANSITION_NOT_ALLOWED", "paid", "paid"]
      )
      assert.equal((await rej("nope", { reason: why }, "k-cr4")).status, 404)
    })
    await asOperator10(async () => {
      assert.ok((await order("or-11")).actions.includes("reject_claim"))
      const ret = await rej(
        "or-11",
        { reason: "회수한 상품에 사용 흔적이 있습니다." },
        "k-cr5"
      )
      assert.equal(ret.status, 200, JSON.stringify(ret.body))
      assert.equal(ret.body.status, "shipped")
      assert.equal(ret.body.claim, null)
      assert.equal(ret.body.payment.status, "paid")
      assert.ok(ret.body.actions.includes("edit_shipment"))
    })
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 나 이력 사건(마-11) — 처음 이력은 모두 event status · 송장 수정 → shipment_updated(출고 완료 그대로) · 같은 송장이면 줄 없음 · 환불 완료 → refunded(주문 상태 그대로)", async () => {
    await send("POST", "/api/admin/review/reset")
    await asAdmin10(async () => {
      const before = await order("or-06")
      assert.ok(before.history.every((h) => h.event === "status"))
      const ship = (body, k) =>
        send("PATCH", "/api/admin/orders/or-06/shipment", body, {
          "Idempotency-Key": k,
        })
      const moved = await ship(
        { carrier: "한진택배", trackingNo: "9988776655" },
        "k-ev1"
      )
      assert.equal(moved.status, 200, JSON.stringify(moved.body))
      assert.equal(moved.body.history.length, before.history.length + 1)
      assert.deepEqual(
        [moved.body.history.at(-1).event, moved.body.history.at(-1).status],
        ["shipment_updated", "shipped"]
      )
      const same = await ship(
        { carrier: "한진택배", trackingNo: "9988776655" },
        "k-ev2"
      )
      assert.equal(same.body.history.length, moved.body.history.length)
      const refund = await advance(
        "or-12",
        { to: "refunded", from: "returned" },
        "k-ev3"
      )
      assert.equal(refund.status, 200, JSON.stringify(refund.body))
      assert.deepEqual(
        [refund.body.history.at(-1).event, refund.body.history.at(-1).status],
        ["refunded", "returned"]
      )
    })
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 나 환불 시각 · 처리자(R18) — 처음은 refundedBy null · 무통장 환불 완료 → payment.refundedAt · refundAmount(합계) · refundedBy(누른 사람) · 카드 결제 완료 담당자 취소도 같은 칸 · 환불 전 refundAmount null · 거래처 주문은 createdBy null · 검토 상태 long은 일괄 등록 꼴(createdBy · priceSource admin)", async () => {
    await send("POST", "/api/admin/review/reset")
    await asAdmin10(async () => {
      const before = await order("or-12")
      assert.equal(before.refundedBy, null)
      assert.equal(before.createdBy, null)
      assert.equal(before.payment.refundAmount ?? null, null)
      const done = await advance(
        "or-12",
        { to: "refunded", from: "returned" },
        "k-rf1"
      )
      assert.equal(done.status, 200, JSON.stringify(done.body))
      assert.equal(done.body.refundedBy, "김하늘")
      assert.ok(done.body.payment.refundedAt)
      assert.equal(done.body.payment.refundAmount, done.body.total)
      const card = await send(
        "POST",
        "/api/admin/orders/or-05/cancel",
        { from: "preparing", reason: "거래처 전화 요청" },
        { "Idempotency-Key": "k-rf2" }
      )
      assert.equal(card.status, 200, JSON.stringify(card.body))
      assert.equal(card.body.payment.status, "canceled")
      assert.equal(card.body.refundedBy, "김하늘")
      assert.ok(card.body.payment.refundedAt)
      assert.equal(card.body.payment.refundAmount, card.body.total)
      // 일괄 등록 주문(createdBy)은 「다」 묶음이 채운다 — 검토 상태 long이 그 꼴을 흉내 낸다(화면 「관리자 등록(이름)」)
      const long = await j("/api/admin/orders/or-04", {
        headers: review("long"),
      })
      assert.equal(long.body.createdBy, "김하늘")
      assert.equal(long.body.priceSource, "admin")
    })
    await send("POST", "/api/admin/review/reset")
  })
  // (나 끝)

  // 다 상품 · 엑셀
  if (!cookie) cookie = cookieOf(await login(ACCOUNT.email, ACCOUNT.password))
  /** 새 상품 본문(1.10.0 다) — 분류 box(다온유통 · 한빛물산 둘 다 판매 상품) */
  const daProduct = (sku, extra = {}) => ({
    sku,
    name: `공개 대상 시험 ${sku}`,
    categoryId: "box",
    spec: "100mm",
    pack: { per: 10, unit: "개" },
    moq: 1,
    step: 1,
    listPrice: 5000,
    stockQty: 100,
    lowStock: 10,
    ...extra,
  })
  const daCreate = (body, k) =>
    send("POST", "/api/admin/products", body, { "Idempotency-Key": k })
  const daOffered = async (acc, sku) =>
    (await j(`/api/admin/accounts/${acc}/prices?q=${sku}`)).body.items.find(
      (r) => r.sku === sku
    )?.offered
  await test("1.10.0 다 공개 대상(요청서 2) — 기본 all · selected면 고른 거래처만(상세 audienceAccounts · 판매 거래처 수 · 거래처 가격 표 offered) · 422(0곳 · 201곳 · 없는 · 승인 전 거래처) · 고치기(all로 · id만 보내면 selected) · 감사 「공개 대상 →」", async () => {
    const plain = await daCreate(daProduct("BX-0950"), "k-da-aud-0")
    assert.equal(plain.status, 201)
    assert.equal(plain.body.audience, "all")
    assert.deepEqual(plain.body.audienceAccounts, [])
    assert.equal(plain.body.offeredAccountCount, 2)
    const sel = await daCreate(
      daProduct("BX-0951", {
        audience: "selected",
        audienceAccountIds: ["acc-dawon"],
      }),
      "k-da-aud-1"
    )
    assert.equal(sel.status, 201, JSON.stringify(sel.body))
    assert.equal(sel.body.audience, "selected")
    assert.deepEqual(sel.body.audienceAccounts, [
      { id: "acc-dawon", companyName: "다온유통" },
    ])
    assert.equal(sel.body.offeredAccountCount, 1)
    assert.equal(await daOffered("acc-dawon", "BX-0951"), true)
    assert.equal(await daOffered("acc-hanbit", "BX-0951"), false)
    const list = await j("/api/admin/products?q=BX-0951")
    assert.equal(list.body.items[0].audience, "selected")
    for (const [ids, k] of [
      [[], "k-da-aud-2"],
      [Array.from({ length: 201 }, (_, i) => `acc-${i}`), "k-da-aud-3"],
      [["acc-none"], "k-da-aud-4"],
      [["acc-saebom"], "k-da-aud-5"],
    ]) {
      const r = await daCreate(
        daProduct("BX-0952", { audience: "selected", audienceAccountIds: ids }),
        k
      )
      assert.equal(r.status, 422, `${ids.length}곳 → ${r.status}`)
      assert.ok(
        r.body.errors.some((e) => e.field === "audienceAccountIds"),
        JSON.stringify(r.body.errors)
      )
    }
    assert.equal((await j("/api/admin/products/bx-0952")).status, 404)
    const all = await send("PATCH", "/api/admin/products/bx-0951", {
      audience: "all",
    })
    assert.equal(all.status, 200)
    assert.deepEqual(
      [
        all.body.audience,
        all.body.audienceAccounts,
        all.body.offeredAccountCount,
      ],
      ["all", [], 2]
    )
    const only = await send("PATCH", "/api/admin/products/bx-0951", {
      audienceAccountIds: ["acc-hanbit"],
    })
    assert.equal(only.status, 200)
    assert.equal(only.body.audience, "selected")
    assert.deepEqual(
      only.body.audienceAccounts.map((a) => a.id),
      ["acc-hanbit"]
    )
    assert.equal(await daOffered("acc-dawon", "BX-0951"), false)
    assert.equal(
      (await audit("?action=product.update&size=1")).items[0].summary,
      "공개 대상 → 고른 거래처 1곳"
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 다 판매 중지로 등록(마-03) — discontinued true면 만든 상품이 판매 중지(상세 · 목록 「판매 중지」 거르기 · 거래처 가격 표) · 보내지 않으면 판매 중 · 불(boolean)이 아니면 422", async () => {
    const r = await daCreate(
      daProduct("BX-0953", { discontinued: true }),
      "k-da-stop-1"
    )
    assert.equal(r.status, 201, JSON.stringify(r.body))
    assert.equal(r.body.discontinued, true)
    const listed = await j("/api/admin/products?sale=discontinued&q=BX-0953")
    assert.deepEqual(
      listed.body.items.map((x) => x.sku),
      ["BX-0953"]
    )
    const row = (await j("/api/admin/accounts/acc-hanbit/prices?q=BX-0953"))
      .body.items[0]
    assert.equal(row.discontinued, true)
    const plain = await daCreate(daProduct("BX-0954"), "k-da-stop-2")
    assert.equal(plain.body.discontinued, false)
    const bad = await daCreate(
      daProduct("BX-0955", { discontinued: "yes" }),
      "k-da-stop-3"
    )
    assert.equal(bad.status, 422)
    assert.ok(bad.body.errors.some((e) => e.field === "discontinued"))
    await send("POST", "/api/admin/review/reset")
  })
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
      else {
        const m = daCp949Map.get(ch)
        if (!m) throw new Error(`CP949에 없는 글자 ${ch}`)
        out.push(...m)
      }
    }
    return Uint8Array.from(out)
  }
  /** multipart 칸 file로 CSV 바이트 그대로(계약 CsvFileUpload) */
  const daUpload = (url, bytes) => {
    const f = new FormData()
    if (bytes)
      f.append("file", new Blob([bytes], { type: "text/csv" }), "t.csv")
    return j(url, { method: "POST", body: f })
  }
  const daUtf8 = (text) => new TextEncoder().encode("﻿" + text)
  const daApply = (url, token, k) =>
    send("POST", url, { token }, { "Idempotency-Key": k })
  const PRICE_HEAD = "사업자등록번호,상호,품번,품명,공급가"
  await test("1.10.0 다 공급가 내려받기(1-①) — UTF-8 CSV · BOM · 양식 머리 줄 · 전체는 정한 공급가 줄만(상호 · 품번순) · accountId면 그 거래처가 살 수 있는 상품 전부(없으면 「-」) · 없는 거래처 404 · 운영자도 · 감사 excel.prices", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await rawGet("/api/admin/excel/prices")
    assert.equal(r.status, 200)
    assert.match(r.type, /^text\/csv/)
    assert.match(r.disp, /attachment; filename=/)
    assert.ok(r.bom, "UTF-8 BOM이 없다")
    const rows = csvRows(r.text)
    assert.deepEqual(rows[0], PRICE_HEAD.split(","))
    assert.equal(rows.length, 10)
    assert.deepEqual(rows[1], [
      "999-82-04565",
      "다온유통",
      "TP-0301",
      rows[1][3],
      "39000",
    ])
    assert.deepEqual(
      rows.slice(2).map((x) => [x[1], x[2]]),
      [
        ["한빛물산", "BD-0701"],
        ["한빛물산", "BX-0101"],
        ["한빛물산", "BX-0210"],
        ["한빛물산", "CS-0401"],
        ["한빛물산", "FM-0501"],
        ["한빛물산", "GL-0801"],
        ["한빛물산", "ML-0201"],
        ["한빛물산", "TP-0301"],
      ]
    )
    const one = csvRows(
      (await rawGet("/api/admin/excel/prices?accountId=acc-dawon")).text
    )
    const offered = (
      await j("/api/admin/accounts/acc-dawon/prices?only=offered&size=100")
    ).body.total
    assert.equal(one.length - 1, offered)
    assert.ok(one.slice(1).every((x) => x[1] === "다온유통"))
    assert.equal(one.find((x) => x[2] === "TP-0301")[4], "39000")
    assert.equal(one.find((x) => x[2] === "BX-0101")[4], "-")
    assert.ok(
      !(
        await rawGet("/api/admin/excel/prices?accountId=acc-dawon")
      ).text.includes("'-"),
      "「-」에 수식 막이(')가 붙었다"
    )
    assert.equal(
      (await j("/api/admin/excel/prices?accountId=acc-none")).status,
      404
    )
    assert.match(
      (await audit("?action=excel.prices&size=1")).items[0].summary,
      /공급가 \d+줄을 내려받음/
    )
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      assert.equal((await rawGet("/api/admin/excel/prices")).status, 200)
    })
  })
  await test("1.10.0 다 공급가 올리기(1-①) — multipart 파일 · 줄 오류(거래처 · 품번 · 빈 공급가 · 0원 · 살 수 없는 상품 · 같은 줄 두 번) · 물리 줄 번호 · 오류 있으면 409 · 깨끗하면 정함 · 지움 반영(판 번호 +1 · 감사 account.pricing 거래처마다) · 같은 파일은 그대로 · CP949 파일 · 머리 줄 · 파일 없음 422", async () => {
    await send("POST", "/api/admin/review/reset")
    const v0 = await pv("acc-hanbit")
    const bad = await daUpload(
      "/api/admin/excel/prices/preview",
      daUtf8(
        [
          PRICE_HEAD,
          "999-81-01237,한빛물산,BX-0101,택배 박스 1호,20000",
          "",
          '0000000000,"없는\n상사",BX-0101,,20000',
          "9998101237,,ZZ-9999,,20000",
          "9998101237,,BX-0103,,",
          "9998101237,,BX-0105,,0",
          "9998204565,다온유통,CS-0401,,8000",
          "9998101237,,BX-0101,,19000",
        ].join("\r\n")
      )
    )
    assert.equal(bad.status, 200, JSON.stringify(bad.body))
    assert.deepEqual(
      bad.body.rows.map((r) => [r.line, r.kind]),
      [
        [2, "change"],
        [4, "error"],
        [6, "error"],
        [7, "error"],
        [8, "error"],
        [9, "error"],
        [10, "error"],
      ]
    )
    const first = bad.body.rows[0]
    assert.deepEqual(
      [first.companyName, first.from, first.to, first.sku],
      ["한빛물산", 21600, 20000, "BX-0101"]
    )
    assert.equal(bad.body.rows[1].companyName, null)
    assert.match(bad.body.rows[1].errors[0], /^4행: 사업자등록번호/)
    assert.match(bad.body.rows[2].errors[0], /품번 ZZ-9999/)
    assert.deepEqual(bad.body.counts, { change: 1, same: 0, error: 6 })
    const blocked = await daApply(
      "/api/admin/excel/prices/apply",
      bad.body.token,
      "k-da-p1"
    )
    assert.deepEqual(
      [blocked.status, blocked.body.code],
      [409, "UPLOAD_HAS_ERRORS"]
    )
    const good = await daUpload(
      "/api/admin/excel/prices/preview",
      daUtf8(
        [
          PRICE_HEAD,
          "999-81-01237,한빛물산,BX-0101,택배 박스 1호,20000",
          "999-81-01237,한빛물산,BX-0210,,-",
          '999-81-01237,한빛물산,BX-0103,,"25,000"',
          "999-82-04565,다온유통,TP-0301,,39000",
          "999-82-04565,다온유통,BX-0103,,-",
        ].join("\r\n")
      )
    )
    assert.deepEqual(good.body.counts, { change: 3, same: 2, error: 0 })
    assert.equal(good.body.accounts, 1)
    // 줄 목록은 바뀜 · 오류만(그대로인 줄은 counts.same 수만 — 6차 고침 12 · 백엔드와 같다)
    assert.ok(good.body.rows.every((r) => r.kind !== "same"))
    assert.equal(good.body.rows.length, 3)
    assert.deepEqual(good.body.rows.find((r) => r.sku === "BX-0103").to, 25000)
    const done = await daApply(
      "/api/admin/excel/prices/apply",
      good.body.token,
      "k-da-p2"
    )
    assert.equal(done.status, 200, JSON.stringify(done.body))
    assert.deepEqual(done.body, { accounts: 1, changed: 3 })
    const prices = (
      await j("/api/admin/accounts/acc-hanbit/prices?only=contract&size=100")
    ).body.items
    const by = Object.fromEntries(prices.map((x) => [x.sku, x.contractPrice]))
    assert.equal(by["BX-0101"], 20000)
    assert.equal(by["BX-0103"], 25000)
    assert.equal(by["BX-0210"], undefined)
    assert.equal(await pv("acc-hanbit"), v0 + 1)
    assert.equal(await pv("acc-dawon"), 1)
    const a = (await audit("?action=account.pricing&size=1")).items[0]
    assert.equal(a.target.id, "acc-hanbit")
    assert.match(a.summary, /CSV/)
    // 같은 파일을 다시 — 모두 그대로
    const again = await daUpload(
      "/api/admin/excel/prices/preview",
      daUtf8(
        [
          PRICE_HEAD,
          "999-81-01237,한빛물산,BX-0101,택배 박스 1호,20000",
          "999-81-01237,한빛물산,BX-0210,,-",
        ].join("\r\n")
      )
    )
    assert.deepEqual(again.body.counts, { change: 0, same: 2, error: 0 })
    assert.equal(again.body.rows.length, 0)
    // CP949(엑셀 「CSV(쉼표로 분리)」) 그대로
    const cp = await daUpload(
      "/api/admin/excel/prices/preview",
      daCp949(
        `${PRICE_HEAD}\r\n9998101237,한빛물산,BX-0101,택배 박스,21000\r\n`
      )
    )
    assert.equal(cp.status, 200, JSON.stringify(cp.body))
    assert.deepEqual(cp.body.counts, { change: 1, same: 0, error: 0 })
    const head = await daUpload(
      "/api/admin/excel/prices/preview",
      daUtf8("품번,공급가\r\nBX-0101,1000")
    )
    assert.deepEqual([head.status, head.body.errors[0].field], [422, "file"])
    const none = await daUpload("/api/admin/excel/prices/preview", null)
    assert.deepEqual([none.status, none.body.errors[0].field], [422, "file"])
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 다 공급가 올리기 — 다른 관리자가 만든 미리 보기 반영 403 IMPORT_FORBIDDEN(바뀌지 않음) · 미리 보기 뒤 가격 조건(판 번호)이 바뀌면 409 UPLOAD_STALE · 키 없음 400", async () => {
    await send("POST", "/api/admin/review/reset")
    const file = daUtf8(
      `${PRICE_HEAD}\r\n999-81-01237,한빛물산,BX-0101,,20000\r\n`
    )
    const pvw = await daUpload("/api/admin/excel/prices/preview", file)
    assert.equal(pvw.status, 200)
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const r = await daApply(
        "/api/admin/excel/prices/apply",
        pvw.body.token,
        "k-da-pf1"
      )
      assert.deepEqual([r.status, r.body.code], [403, "IMPORT_FORBIDDEN"])
      assert.match(r.body.detail, /다른 관리자가 만들었습니다/)
    })
    assert.equal(await pv("acc-hanbit"), 1)
    const noKey = await send("POST", "/api/admin/excel/prices/apply", {
      token: pvw.body.token,
    })
    assert.equal(noKey.status, 400)
    await send(
      "POST",
      "/api/admin/accounts/acc-hanbit/pricing",
      { expectedPricingVersion: 1, discountRate: 0.08 },
      { "Idempotency-Key": "k-da-pf2" }
    )
    const stale = await daApply(
      "/api/admin/excel/prices/apply",
      pvw.body.token,
      "k-da-pf3"
    )
    assert.deepEqual([stale.status, stale.body.code], [409, "UPLOAD_STALE"])
    await send("POST", "/api/admin/review/reset")
  })
  const ORDER_HEAD =
    "주문 묶음,사업자등록번호,품번,수량,받는 분,연락처,우편번호,주소,상세,메모"
  const SHIP_A =
    "김하나,010-1234-5678,06236,서울시 강남구 테헤란로 1,2층,오전 하차"
  await test("1.10.0 다 주문 일괄 등록(요청서 3) — 미리 보기 줄 오류(살 수 없는 상품 · 재고(파일 안 합) · 주문 단위 · 승인 전 거래처 · 묶음에 다른 거래처 · 받는 곳이 첫 줄과 다름) · 묶음 오류(연락처 꼴) · 오류 있으면 409 · 바뀐 것 없음", async () => {
    await send("POST", "/api/admin/review/reset")
    const r = await daUpload(
      "/api/admin/excel/orders/preview",
      daUtf8(
        [
          ORDER_HEAD,
          `A,999-81-01237,BX-0101,4,${SHIP_A}`,
          "A,999-81-01237,TP-0301,2,,,,,,",
          `B,999-82-04565,CS-0401,10,${SHIP_A}`,
          `C,999-81-01237,BX-0105,8,${SHIP_A}`,
          `C,999-81-01237,BX-0105,5,${SHIP_A}`,
          `D,999-81-01237,BX-0399,3,${SHIP_A}`,
          `E,999-83-07894,BX-0101,2,${SHIP_A}`,
          `A,999-82-04565,BX-0103,2,,,,,,`,
          "A,999-81-01237,BX-0103,2,박다른,,,,,",
          "F,999-81-01237,BX-0101,2,이름,02-12,06236,서울시 1,,",
        ].join("\r\n")
      )
    )
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual(
      r.body.rows.map((x) => [x.line, x.kind]),
      [
        [2, "ok"],
        [3, "ok"],
        [4, "error"],
        [5, "ok"],
        [6, "error"],
        [7, "error"],
        [8, "error"],
        [9, "error"],
        [10, "error"],
        [11, "ok"],
      ]
    )
    const err = (line) =>
      r.body.rows.find((x) => x.line === line).errors.join(" ")
    assert.match(err(4), /살 수 없는 상품/)
    assert.match(err(6), /6행: 재고 12 · 수량 13/)
    assert.match(err(7), /주문 단위 2묶음의 배수/)
    assert.match(err(8), /사업자등록번호/)
    assert.match(err(9), /다른 거래처/)
    assert.match(err(10), /묶음 첫 줄과 같게/)
    const g = Object.fromEntries(r.body.orders.map((o) => [o.group, o]))
    assert.deepEqual(Object.keys(g), ["A", "B", "C", "D", "E", "F"])
    assert.deepEqual(
      [g.A.accountId, g.A.companyName, g.A.lineCount, g.A.total],
      ["acc-hanbit", "한빛물산", 2, null]
    )
    assert.ok(g.F.errors.length > 0, "연락처 꼴이 틀린 묶음에 오류가 없다")
    assert.equal(g.F.total, null)
    assert.deepEqual(r.body.counts, { orders: 0, lines: 4, error: 6 })
    const before = (await j("/api/admin/orders?size=1")).body.total
    const blocked = await daApply(
      "/api/admin/excel/orders/apply",
      r.body.token,
      "k-da-o1"
    )
    assert.deepEqual(
      [blocked.status, blocked.body.code],
      [409, "UPLOAD_HAS_ERRORS"]
    )
    assert.equal((await j("/api/admin/orders?size=1")).body.total, before)
    const head = await daUpload(
      "/api/admin/excel/orders/preview",
      daUtf8("주문 묶음,품번\r\nA,BX-0101")
    )
    assert.deepEqual([head.status, head.body.errors[0].field], [422, "file"])
  })
  await test("1.10.0 다 주문 일괄 등록 — 깨끗한 파일(CP949) → 묶음마다 주문 · 합계 · 남이 만든 미리 보기 403 IMPORT_FORBIDDEN → 반영: 입금 대기 · 무통장 · priceSource admin · createdBy 만든 관리자 · 그 거래처 지금 단가 · 재고 차감 · 감사 order.import 한 줄 · 같은 미리 보기 다시 409 · 미리 보기 뒤 재고가 바뀌면 409", async () => {
    await send("POST", "/api/admin/review/reset")
    const file = daCp949(
      [
        ORDER_HEAD,
        `A,999-81-01237,BX-0101,4,${SHIP_A}`,
        "A,999-81-01237,TP-0301,2,,,,,,",
        "B,999-82-04565,BX-0103,2,박둘,0311234567,13487,경기도 성남시 분당구 1,,",
      ].join("\r\n") + "\r\n"
    )
    const r = await daUpload("/api/admin/excel/orders/preview", file)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual(r.body.counts, { orders: 2, lines: 3, error: 0 })
    assert.deepEqual(
      r.body.orders.map((o) => [o.group, o.accountId, o.lineCount, o.total]),
      [
        ["A", "acc-hanbit", 2, 178640],
        ["B", "acc-dawon", 1, 59400],
      ]
    )
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const f = await daApply(
        "/api/admin/excel/orders/apply",
        r.body.token,
        "k-da-o2"
      )
      assert.deepEqual([f.status, f.body.code], [403, "IMPORT_FORBIDDEN"])
    })
    const stock0 = (await j("/api/admin/products/bx-0101")).body.stockQty
    const done = await daApply(
      "/api/admin/excel/orders/apply",
      r.body.token,
      "k-da-o3"
    )
    assert.equal(done.status, 200, JSON.stringify(done.body))
    assert.equal(done.body.created, 2)
    assert.deepEqual(
      done.body.orders.map((o) => o.group),
      ["A", "B"]
    )
    const a = (await j(`/api/admin/orders/${done.body.orders[0].id}`)).body
    assert.equal(a.number, done.body.orders[0].number)
    assert.equal(a.status, "awaiting_payment")
    assert.deepEqual(
      [a.payment.method, a.payment.status, a.payment.amount],
      ["transfer", "pending", 178640]
    )
    assert.ok(a.payment.deadline, "입금 기한이 없다")
    assert.equal(a.priceSource, "admin")
    assert.equal(a.createdBy, (await j("/api/admin/me")).body.name)
    assert.deepEqual(
      a.lines.map((l) => [l.sku, l.packPrice, l.quantity, l.lineTotal]),
      [
        ["BX-0101", 21600, 4, 86400],
        ["TP-0301", 38000, 2, 76000],
      ]
    )
    assert.deepEqual(
      [a.shipping.receiver, a.shipping.zip, a.shipping.detail, a.memo],
      ["김하나", "06236", "2층", "오전 하차"]
    )
    assert.equal(a.account.id, "acc-hanbit")
    const b = (await j(`/api/admin/orders/${done.body.orders[1].id}`)).body
    assert.deepEqual(
      [b.shipping.detail, b.memo, b.totals.total],
      [null, null, 59400]
    )
    assert.equal(
      (await j("/api/admin/products/bx-0101")).body.stockQty,
      stock0 - 4
    )
    assert.match(
      (await audit("?action=order.import&size=1")).items[0].summary,
      /주문 2건을 등록함/
    )
    const again = await daApply(
      "/api/admin/excel/orders/apply",
      r.body.token,
      "k-da-o4"
    )
    assert.deepEqual([again.status, again.body.code], [409, "UPLOAD_STALE"])
    // 거래처가 낸 주문은 createdBy null
    const plain = (await j("/api/admin/orders?size=100")).body.items.find(
      (o) => !done.body.orders.some((d) => d.id === o.id)
    )
    assert.equal(
      (await j(`/api/admin/orders/${plain.id}`)).body.createdBy,
      null
    )
    // 미리 보기 뒤 걸린 상품의 재고가 바뀌면 지남
    const p2 = await daUpload("/api/admin/excel/orders/preview", file)
    await send(
      "PATCH",
      "/api/admin/products/bx-0101",
      { stockQty: 300 },
      { "Idempotency-Key": "k-da-o5" }
    )
    const stale = await daApply(
      "/api/admin/excel/orders/apply",
      p2.body.token,
      "k-da-o6"
    )
    assert.deepEqual([stale.status, stale.body.code], [409, "UPLOAD_STALE"])
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 다 상품 올리기 반영도 만든 관리자만 — 다른 관리자 403 IMPORT_FORBIDDEN(바뀌지 않음) · 만든 관리자는 200", async () => {
    await send("POST", "/api/admin/review/reset")
    const exp = csvRows((await rawGet("/api/admin/excel/products")).text)
    const pvw = await send("POST", "/api/admin/excel/products/preview", {
      csv: toCsvText(
        exp.map((r) =>
          r[0] === "BX-0101" ? [...r.slice(0, 9), "25000", ...r.slice(10)] : r
        )
      ),
    })
    assert.equal(pvw.body.counts.update, 1)
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const r = await daApply(
        "/api/admin/excel/products/apply",
        pvw.body.token,
        "k-da-u1"
      )
      assert.deepEqual([r.status, r.body.code], [403, "IMPORT_FORBIDDEN"])
    })
    assert.equal((await j("/api/admin/products/bx-0101")).body.listPrice, 24000)
    const ok = await daApply(
      "/api/admin/excel/products/apply",
      pvw.body.token,
      "k-da-u2"
    )
    assert.equal(ok.status, 200)
    await send("POST", "/api/admin/review/reset")
  })
  // (다 끝)

  // 라 통계 · 감사 · 설정
  await test("1.10.0 라 통계 기간(13-①) — from · to로 칸을 단위 경계로 나눔(첫 칸 from · 끝 칸 to) · 둘 중 하나만 400 · 뒤집힘 400 · 오늘 뒤 400 · 일 93칸 400 · 월 36칸 200 · 37칸 400 · 거래처별도 그 기간", async () => {
    const day = (n) =>
      new Date(Date.now() + 9 * 3_600_000 - n * 86_400_000)
        .toISOString()
        .slice(0, 10)
    const today = day(0)
    const w = await j(`/api/admin/stats?unit=week&from=${day(20)}&to=${day(3)}`)
    assert.equal(w.status, 200)
    assert.equal(w.body.from, day(20))
    assert.equal(w.body.to, day(3))
    assert.equal(w.body.series[0].start, day(20))
    assert.equal(w.body.series.at(-1).end, day(3))
    for (const x of w.body.series.slice(1))
      assert.equal(
        new Date(`${x.start}T00:00:00Z`).getUTCDay(),
        1,
        `주 칸 첫날 ${x.start}은 월요일`
      )
    const d = await j(`/api/admin/stats?unit=day&from=${day(91)}&to=${today}`)
    assert.deepEqual([d.status, d.body.series.length], [200, 92])
    for (const [q, why] of [
      [`from=${day(3)}`, "하나만"],
      [`from=${day(1)}&to=${day(3)}`, "뒤집힘"],
      [`from=${day(3)}&to=${day(-1)}`, "오늘 뒤"],
      [`from=${day(92)}&to=${today}`, "일 93칸"],
      [`from=2026-1-01&to=${today}`, "날짜 꼴"],
    ]) {
      const r = await j(`/api/admin/stats?unit=day&${q}`)
      assert.equal(r.status, 400, `${why} → ${r.status}`)
    }
    const m36 = `${today.slice(0, 7)}-01`
    const back = (k) => {
      const [y, m] = m36.split("-").map(Number)
      return new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 10)
    }
    assert.equal(
      (await j(`/api/admin/stats?unit=month&from=${back(35)}&to=${today}`)).body
        .series.length,
      36
    )
    assert.equal(
      (await j(`/api/admin/stats?unit=month&from=${back(36)}&to=${today}`))
        .status,
      400
    )
    // 거래처별 구매도 그 기간 — 아무 결제도 없는 옛 기간이면 비고 0
    const old = await j(
      `/api/admin/stats?unit=month&from=${back(35)}&to=${back(30)}`
    )
    assert.deepEqual([old.body.accounts.length, old.body.totals.paid], [0, 0])
  })
  await test("1.10.0 라 통계 내려받기(13-② · 결정 ⑫) — 같은 매개변수 · UTF-8 BOM CSV(구간 줄 + 빈 줄 + 거래처별 표) · 운영자도 200 · 400은 통계와 같음 · 감사 기록 「통계 내려받기」(단위 · 기간)", async () => {
    const r = await rawGet("/api/admin/stats/export?unit=week")
    assert.equal(r.status, 200)
    assert.match(r.type, /text\/csv/)
    assert.ok(r.bom, "BOM")
    const rows = csvRows(r.text)
    assert.deepEqual(rows[0], [
      "구간 시작",
      "구간 끝",
      "결제",
      "환불",
      "순매출",
      "주문 수",
    ])
    assert.equal(
      rows.length,
      1 +
        12 +
        1 +
        1 +
        (await j("/api/admin/stats?unit=week")).body.accounts.length
    )
    assert.deepEqual(rows[14], ["거래처", "주문 수", "결제", "순매출"])
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      assert.equal(
        (await rawGet("/api/admin/stats/export?unit=day")).status,
        200
      )
      assert.equal(
        (await rawGet("/api/admin/stats/export?unit=day&from=2026-01-01"))
          .status,
        400
      )
    })
    assert.match(
      (await audit("?action=excel.stats&size=1")).items[0].summary,
      /^통계를 내려받음 — 일 · \d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}$/
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 라 감사 기록 대상(R29) — target=종류:id 정확히(account:acc-hanbit — 다른 대상 없음) · 꼴이 틀리면 400", async () => {
    await j("/api/admin/accounts/acc-hanbit")
    const r = await audit("?target=account:acc-hanbit")
    assert.ok(r.total >= 1)
    assert.ok(
      r.items.every(
        (x) => x.target?.type === "account" && x.target.id === "acc-hanbit"
      )
    )
    assert.equal((await audit("?target=account:acc-hanbi")).total, 0)
    assert.equal((await j("/api/admin/audit?target=acc-hanbit")).status, 400)
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 라 감사 기록 내려받기(R29 · 결정 ⑬) — 운영자 403 · 비밀번호 틀리면 422 password · 비밀번호가 글이 아니면 400(1.11.0 — 빈 본문은 다시 확인 창으로 · 「1.11.0 사」 줄) · 맞으면 CSV(거르기 그대로) · 감사 기록 「감사 기록 내려받기」에 거르기 조건", async () => {
    await j("/api/admin/accounts/acc-hanbit")
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      assert.equal(
        (
          await send("POST", "/api/admin/audit/export", {
            password: OPERATOR.password,
          })
        ).status,
        403
      )
    })
    const wrong = await send("POST", "/api/admin/audit/export", {
      password: "nope",
    })
    assert.deepEqual(
      [wrong.status, wrong.body.errors?.[0]?.field],
      [422, "password"]
    )
    assert.equal(
      (await send("POST", "/api/admin/audit/export", { password: 3 })).status,
      400
    )
    const r = await rawGet("/api/admin/audit/export", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        password: ACCOUNT.password,
        target: "account:acc-hanbit",
      }),
    })
    assert.equal(r.status, 200)
    assert.ok(r.bom, "BOM")
    const rows = csvRows(r.text)
    assert.deepEqual(rows[0], [
      "시각",
      "관리자",
      "관리자 이메일",
      "행동",
      "대상 종류",
      "대상 id",
      "대상",
      "요약",
    ])
    assert.ok(
      rows.length >= 2 &&
        rows.slice(1).every((x) => x[4] === "account" && x[5] === "acc-hanbit")
    )
    assert.match(
      (await audit("?action=excel.audit&size=1")).items[0].summary,
      /^감사 기록 \d+줄을 내려받음 — target=account:acc-hanbit$/
    )
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.10.0 라 설정 입금 계좌 은행(결정 ⑭) — banks 목록 · 목록 밖 이름 422(depositAccount.bank) · 「기타: 은행 이름」 200 · 30자 넘으면 422", async () => {
    const s0 = (await j("/api/admin/settings")).body
    assert.ok(s0.banks.includes("국민은행") && s0.banks.length >= 10)
    const acc = (bank) => ({ depositAccount: { ...s0.depositAccount, bank } })
    const bad = await send("PATCH", "/api/admin/settings", acc("대런은행"))
    assert.deepEqual(
      [bad.status, bad.body.errors?.[0]?.field],
      [422, "depositAccount.bank"]
    )
    const other = await send(
      "PATCH",
      "/api/admin/settings",
      acc("기타: 우리저축은행")
    )
    assert.deepEqual(
      [other.status, other.body.depositAccount.bank],
      [200, "기타: 우리저축은행"]
    )
    const ok1 = await send("PATCH", "/api/admin/settings", acc("신한은행"))
    assert.equal(ok1.status, 200)
    const long = await send(
      "PATCH",
      "/api/admin/settings",
      acc(`기타: ${"가".repeat(30)}`)
    )
    assert.equal(long.status, 422)
    await send("POST", "/api/admin/review/reset")
  })
  // (라 끝)

  // ── 1.11.0(계약 CC-51 · CHANGELOG.md) — 줄 이름은 「1.11.0 <묶음> …」 · 목을 바꾸면 줄 끝에 목 리셋 ───
  // 고정 데이터는 바꾸지 않는다 — 다시 요청 같은 새 상태는 줄 안에서 만든다(requote)
  if (!cookie) cookie = cookieOf(await login(ACCOUNT.email, ACCOUNT.password))
  // 가 같은 품목으로 다시 요청(거래처 동작은 scripts/lib/buyer.mjs — 목 도구 · 백엔드 판은 백엔드에 직접)
  await test("1.11.0 가 다시 요청 — 기한 지난 qt-04를 거래처가 다시 요청 → 새 견적(요청됨 · previousQuote qt-04 기한 지남 · 거절 사유 null) · qt-04 nextQuote(새 견적) · qt-04에 보내기 · 거절 409 QUOTE_CLOSED(quoteStatus expired · 「새 견적 Q…에서 처리하십시오」) · 새 견적은 보내기 200 / 거절한 qt-06 다시 요청 → previousQuote.rejectReason = 거절 사유 / 같은 견적 두 번째는 409 NOT_REQUOTABLE(nextQuoteId) · 진행 중(qt-02)도 NOT_REQUOTABLE", async () => {
    await send("POST", "/api/admin/review/reset")
    const qt04 = (await j("/api/admin/quotes/qt-04")).body
    assert.equal(qt04.status, "expired")
    assert.equal(qt04.previousQuote, null)
    assert.equal(qt04.nextQuote, null)
    const made = await buyerRequote(base, "qt-04", "라벨 단가 다시")
    assert.equal(made.status, 201, JSON.stringify(made.body))
    const fresh = await j(`/api/admin/quotes/${made.body.id}`)
    assert.equal(fresh.status, 200)
    assert.equal(fresh.body.status, "requested")
    assert.deepEqual(fresh.body.previousQuote, {
      id: "qt-04",
      number: qt04.number,
      status: "expired",
      rejectReason: null,
    })
    assert.equal(fresh.body.nextQuote, null)
    assert.deepEqual(
      fresh.body.lines.map((l) => [l.productId, l.quantity, l.quotedPackPrice]),
      [["lb-0601", 20, null]]
    )
    const old = (await j("/api/admin/quotes/qt-04")).body
    assert.deepEqual(old.nextQuote, {
      id: made.body.id,
      number: fresh.body.number,
      status: "requested",
    })
    const offerBody = {
      lines: [{ productId: "lb-0601", quotedPackPrice: 22000 }],
      validUntil: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    }
    const closed = await send(
      "POST",
      "/api/admin/quotes/qt-04/offer",
      offerBody,
      {
        "Idempotency-Key": "k-111-ga1",
      }
    )
    assert.equal(closed.status, 409)
    assert.equal(closed.body.code, "QUOTE_CLOSED")
    assert.equal(closed.body.quoteStatus, "expired")
    assert.equal(
      closed.body.detail,
      `거래처가 같은 품목으로 다시 요청했습니다. 새 견적 ${fresh.body.number}에서 처리하십시오.`
    )
    const rej = await send(
      "POST",
      "/api/admin/quotes/qt-04/reject",
      { reason: "다시 요청한 견적" },
      { "Idempotency-Key": "k-111-ga2" }
    )
    assert.equal(rej.status, 409)
    assert.equal(rej.body.code, "QUOTE_CLOSED")
    const sent = await send(
      "POST",
      `/api/admin/quotes/${made.body.id}/offer`,
      offerBody,
      { "Idempotency-Key": "k-111-ga3" }
    )
    assert.equal(sent.status, 200, JSON.stringify(sent.body))
    assert.equal(sent.body.previousQuote.id, "qt-04")
    // 거절한 견적 — 원래 견적의 거절 사유가 새 견적에
    const qt06 = (await j("/api/admin/quotes/qt-06")).body
    const again = await buyerRequote(base, "qt-06", null)
    assert.equal(again.status, 201, JSON.stringify(again.body))
    const second = (await j(`/api/admin/quotes/${again.body.id}`)).body
    assert.equal(second.previousQuote.status, "rejected")
    assert.equal(second.previousQuote.rejectReason, qt06.rejectReason)
    assert.ok(qt06.rejectReason)
    // 견적 하나에 한 번 · 진행 중 견적은 못 함
    const twice = await buyerRequote(base, "qt-04", null)
    assert.equal(twice.status, 409)
    assert.equal(twice.body.code, "NOT_REQUOTABLE")
    assert.equal(twice.body.nextQuoteId, made.body.id)
    const live = await buyerRequote(base, "qt-02", null)
    assert.equal(live.status, 409)
    assert.equal(live.body.code, "NOT_REQUOTABLE")
    await send("POST", "/api/admin/review/reset")
  })
  // 사 비밀번호 다시 확인 10분
  await test("1.11.0 사 다시 확인 10분 — 새 세션: 내 정보 reauthUntil null · 비밀번호 없이 주문 · 감사 내려받기 403 REAUTH_REQUIRED(「비밀번호를 다시 확인해 주십시오」 · 「확인하면 10분 동안 다시 묻지 않습니다.」) · 틀리면 422 password(창 안 열림) · 글 아님 400 · 맞으면 200 + reauthUntil 약 10분 뒤 · 창 안이면 비밀번호 없이 주문 · 감사 200 · 다른 세션은 따로(403) · 운영자는 비밀번호 없이도 403 FORBIDDEN(역할 먼저)", async () => {
    const mine = await loginCookie(ACCOUNT.email, ACCOUNT.password)
    await as(mine, async () => {
      assert.equal((await j("/api/admin/me")).body.reauthUntil, null)
      for (const u of ["/api/admin/excel/orders", "/api/admin/audit/export"]) {
        const r = await send("POST", u, {})
        assert.equal(r.status, 403, u)
        assert.equal(r.body.code, "REAUTH_REQUIRED")
        assert.equal(r.body.title, "비밀번호를 다시 확인해 주십시오")
        assert.equal(r.body.detail, "확인하면 10분 동안 다시 묻지 않습니다.")
      }
      const wrong = await send("POST", "/api/admin/excel/orders", {
        password: "nope",
      })
      assert.equal(wrong.status, 422)
      assert.equal((await j("/api/admin/me")).body.reauthUntil, null)
      assert.equal(
        (await send("POST", "/api/admin/excel/orders", { password: null }))
          .status,
        400
      )
      const before = Date.now()
      const right = await send("POST", "/api/admin/excel/orders", {
        password: ACCOUNT.password,
      })
      assert.equal(right.status, 200)
      const until = Date.parse((await j("/api/admin/me")).body.reauthUntil)
      assert.ok(
        until >= before + 9.5 * 60_000 && until <= Date.now() + 10 * 60_000,
        `reauthUntil ${new Date(until).toISOString()}`
      )
      assert.equal(
        (await send("POST", "/api/admin/excel/orders", {})).status,
        200
      )
      assert.equal(
        (await send("POST", "/api/admin/audit/export", {})).status,
        200
      )
    })
    const other = await loginCookie(ACCOUNT.email, ACCOUNT.password)
    await as(other, async () => {
      assert.equal(
        (await send("POST", "/api/admin/excel/orders", {})).status,
        403
      )
    })
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const r = await send("POST", "/api/admin/excel/orders", {})
      assert.equal(r.status, 403)
      assert.equal(r.body.code, "FORBIDDEN")
    })
  })
  // 아 사업자등록증 교체
  await test("1.11.0 아 등록증 교체 — 운영자 403 · multipart 아님 400 · 파일 · 사유 없음 422(file · reason) · 사진 아님 422 file(JPG · PNG) · 4MB 넘음 422 file · PNG 「새등록증.png」 + 사유 → 200 AccountDetail(bizCert 새 이름) · 열면 image/png · 감사 「사업자등록증 교체」(옛 이름 → 새 이름 — 사유) · 같은 키 한 번 · 가입 신청(승인 전) 404", async () => {
    await send("POST", "/api/admin/review/reset")
    const PNG = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ])
    const put = (id, { file, name = "새등록증.png", reason }, k) => {
      const fd = new FormData()
      if (file) fd.append("file", new Blob([file]), name)
      if (reason !== undefined) fd.append("reason", reason)
      return j(`/api/admin/accounts/${id}/biz-cert`, {
        method: "PUT",
        body: fd,
        headers: { "Idempotency-Key": k },
      })
    }
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () => {
      const r = await put(
        "acc-hanbit",
        { file: PNG, reason: "재발급본 받음" },
        "k-111-a0"
      )
      assert.equal(r.status, 403)
      assert.equal(r.body.code, "FORBIDDEN")
    })
    const json = await send(
      "PUT",
      "/api/admin/accounts/acc-hanbit/biz-cert",
      { reason: "재발급본 받음" },
      { "Idempotency-Key": "k-111-a1" }
    )
    assert.equal(json.status, 400)
    const none = await put("acc-hanbit", { reason: "x" }, "k-111-a2")
    assert.equal(none.status, 422)
    assert.deepEqual(
      none.body.errors.map((e) => e.field),
      ["file", "reason"]
    )
    assert.equal(
      none.body.errors[1].message,
      "수정 사유를 2-200자로 적어 주십시오(예: 사업자등록증 재발급본을 메일로 받음). 감사 기록에 남습니다."
    )
    const text = await put(
      "acc-hanbit",
      {
        file: new TextEncoder().encode("hello"),
        name: "a.png",
        reason: "재발급본 받음",
      },
      "k-111-a3"
    )
    assert.equal(text.status, 422)
    assert.match(text.body.errors[0].message, /^JPG · PNG 사진만/)
    const big = new Uint8Array(4 * 1_048_576 + 1)
    big.set(PNG)
    const huge = await put(
      "acc-hanbit",
      { file: big, reason: "재발급본 받음" },
      "k-111-a4"
    )
    assert.equal(huge.status, 422)
    assert.equal(huge.body.errors[0].field, "file")
    assert.match(huge.body.errors[0].message, /4MB/)
    const before = (await j("/api/admin/accounts/acc-hanbit")).body.bizCert
    const okr = await put(
      "acc-hanbit",
      { file: PNG, reason: "재발급본 받음" },
      "k-111-a5"
    )
    assert.equal(okr.status, 200, JSON.stringify(okr.body))
    assert.equal(okr.body.bizCert.name, "새등록증.png")
    const again = await put(
      "acc-hanbit",
      { file: PNG, reason: "재발급본 받음" },
      "k-111-a5"
    )
    assert.equal(again.status, 200)
    const opened = await rawGet("/api/admin/accounts/acc-hanbit/biz-cert")
    assert.equal(opened.status, 200)
    assert.match(opened.type ?? "", /^image\/png/)
    const rows = (await audit("?action=account.biz_cert_replace")).items
    assert.equal(rows.length, 1)
    assert.equal(rows[0].target.id, "acc-hanbit")
    assert.match(
      rows[0].summary,
      new RegExp(
        `^사업자등록증 ${before?.name ?? "\\(없음\\)"}\\(.+\\) → 새등록증\\.png\\(.+\\) — 사유: 재발급본 받음$`
      )
    )
    assert.equal(
      (
        await put(
          "acc-saebom",
          { file: PNG, reason: "재발급본 받음" },
          "k-111-a6"
        )
      ).status,
      404
    )
    await send("POST", "/api/admin/review/reset")
  })
  // 라 검색 칸 고르기 · 비교(백엔드 src/search.ts — 대소문자 · 띄어쓰기 · 하이픈 무시)
  await test("1.11.0 라 검색 비교 squash — 하이픈 없는 품번 bx0101 → BX-0101(상품 · 거래처 가격) · 띄어 쓴 상호 「한빛 물산」 → 한빛물산", async () => {
    const skus = async (u) => (await j(u)).body.items.map((r) => r.sku)
    assert.ok((await skus("/api/admin/products?q=bx0101")).includes("BX-0101"))
    assert.ok(
      (await skus("/api/admin/accounts/acc-hanbit/prices?q=bx0101")).includes(
        "BX-0101"
      )
    )
    assert.deepEqual(
      (
        await j("/api/admin/accounts?q=" + encodeURIComponent("한빛 물산"))
      ).body.items.map((r) => r.id),
      ["acc-hanbit"]
    )
  })
  await test("1.11.0 라 검색 칸 field — 상품 name · sku · spec(고른 칸만) · 거래처 가격도 · 거래처 company · bizNo(숫자 3자 이상) · manager · email(대소문자 무시) · 가입 신청도 · 기본 all · 목록 밖 400(「검색 칸(field)은 … 가운데 하나입니다.」) · q가 비면 보지 않음", async () => {
    const ids = async (u) => (await j(u)).body.items.map((r) => r.id)
    const total = async (u) => (await j(u)).body.total
    assert.ok(
      (await total(
        "/api/admin/products?field=name&q=" + encodeURIComponent("택배")
      )) > 0
    )
    assert.equal(
      await total(
        "/api/admin/products?field=spec&q=" + encodeURIComponent("택배")
      ),
      0
    )
    assert.equal(
      await total(
        "/api/admin/products?field=sku&q=" + encodeURIComponent("박스")
      ),
      0
    )
    assert.deepEqual(
      (await j("/api/admin/products?field=sku&q=bx0101")).body.items.map(
        (r) => r.sku
      ),
      ["BX-0101"]
    )
    assert.equal(
      await total("/api/admin/accounts/acc-hanbit/prices?field=name&q=0101"),
      0
    )
    assert.ok(
      (await total("/api/admin/accounts/acc-hanbit/prices?field=sku&q=0101")) >
        0
    )
    const bad = await j("/api/admin/products?field=foo&q=a")
    assert.equal(bad.status, 400)
    assert.equal(
      bad.body.detail,
      "검색 칸(field)은 all · name · sku · spec 가운데 하나입니다."
    )
    assert.equal(
      (await j("/api/admin/accounts/acc-hanbit/prices?field=foo")).status,
      400
    )
    const acc = (f, q) =>
      ids(`/api/admin/accounts?field=${f}&q=${encodeURIComponent(q)}`)
    assert.deepEqual(await acc("manager", "김하나"), ["acc-hanbit"])
    assert.deepEqual(await acc("company", "김하나"), [])
    assert.deepEqual(await acc("bizNo", "999810"), ["acc-hanbit"])
    assert.deepEqual(await acc("bizNo", "한빛"), [])
    assert.deepEqual(await acc("email", "HANBIT@"), ["acc-hanbit"])
    assert.deepEqual(await acc("company", "한빛"), ["acc-hanbit"])
    assert.deepEqual(await acc("all", "김하나"), ["acc-hanbit"])
    const badA = await j("/api/admin/accounts?field=phone&q=1")
    assert.equal(badA.status, 400)
    assert.equal(
      badA.body.detail,
      "검색 칸(field)은 all · company · bizNo · manager · email 가운데 하나입니다."
    )
    const sig = (f, q) =>
      ids(`/api/admin/signups?field=${f}&q=${encodeURIComponent(q)}`)
    assert.deepEqual(await sig("manager", "정새봄"), ["acc-saebom"])
    assert.deepEqual(await sig("company", "정새봄"), [])
    assert.equal((await j("/api/admin/signups?field=x")).status, 400)
    // q가 비면 field는 거르지 않는다
    assert.equal(
      await total("/api/admin/accounts?field=company"),
      await total("/api/admin/accounts")
    )
  })
  // 나 견적서 차수 기록
  await test("1.11.0 나 판마다 답(reply) — qt-07(목 데이터 2판 · 답 있음): 지금 판 reply = 견적의 답 · 앞 판 null / 「새 답」으로 다시 보내면 3판 reply 「새 답」 · 2판은 null(1.11.0 전 판은 마지막 판만 앎) / 답 없이 다시 보내면 4판 null · 3판 「새 답」 그대로", async () => {
    await send("POST", "/api/admin/review/reset")
    const reply0 = (await j("/api/admin/quotes/qt-07")).body
    assert.deepEqual(
      reply0.offers.map((v) => [v.no, v.reply]),
      [
        [2, reply0.reply],
        [1, null],
      ]
    )
    assert.ok(reply0.reply)
    const body = (reply) => ({
      lines: [
        { productId: "bd-0701", quotedPackPrice: 6400 },
        { productId: "fm-0501", quotedPackPrice: 27500 },
      ],
      validUntil: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      ...(reply === undefined ? {} : { reply }),
    })
    const post = (b, k) =>
      send("POST", "/api/admin/quotes/qt-07/offer", b, { "Idempotency-Key": k })
    const third = await post(body("새 답"), "k-111-na1")
    assert.equal(third.status, 200, JSON.stringify(third.body))
    assert.deepEqual(
      third.body.offers.map((v) => [v.no, v.reply]),
      [
        [3, "새 답"],
        [2, null],
        [1, null],
      ]
    )
    const fourth = await post(body(undefined), "k-111-na2")
    assert.deepEqual(
      fourth.body.offers.map((v) => [v.no, v.reply]),
      [
        [4, null],
        [3, "새 답"],
        [2, null],
        [1, null],
      ]
    )
    await send("POST", "/api/admin/review/reset")
  })
  // 다 주문 목록의 견적
  await test("1.11.0 다 주문 목록 quote — 견적에서 온 주문(or-15 ← qt-03)은 목록 줄에 quote { id · number }(상세와 같은 값) · 그 밖 null", async () => {
    const list = await j("/api/admin/orders?size=100")
    assert.equal(list.status, 200)
    const withQuote = list.body.items.filter((o) => o.quote !== null)
    assert.deepEqual(
      withQuote.map((o) => [o.id, o.quote.id]),
      [["or-15", "qt-03"]]
    )
    const detail = await j("/api/admin/orders/or-15")
    assert.deepEqual(withQuote[0].quote, detail.body.quote)
    assert.equal(
      withQuote[0].quote.number,
      (await j("/api/admin/quotes/qt-03")).body.number
    )
  })
  // 자 판매 상품 변경 미리 보기 수
  await test("1.11.0 자 영향 수 offeredCount — 한빛물산 「전체 − gl-0810」 그대로 = AccountSummary.offeredCount(24 — tp-0330은 다온에게만 공개) · 분류 tape만 → 4(공개 대상 「고른 거래처만」까지) · 다온 tape만 → 5 · 저장하면 상세 offeredCount가 미리 본 수와 같음", async () => {
    await send("POST", "/api/admin/review/reset")
    const impact = (id, q) => j(`/api/admin/accounts/${id}/pricing/impact?${q}`)
    const now = (await j("/api/admin/accounts/acc-hanbit")).body
    const same = await impact("acc-hanbit", "mode=all&except=gl-0810")
    assert.equal(same.status, 200)
    assert.equal(same.body.offeredCount, now.offeredCount)
    assert.equal(now.offeredCount, 24)
    const tape = await impact("acc-hanbit", "mode=categories&categories=tape")
    assert.equal(tape.body.offeredCount, 4)
    assert.equal(
      (await impact("acc-dawon", "mode=categories&categories=tape")).body
        .offeredCount,
      5
    )
    const saved = await send(
      "POST",
      "/api/admin/accounts/acc-hanbit/pricing",
      {
        offer: { mode: "categories", categories: ["tape"], except: [] },
        expectedPricingVersion: now.pricingVersion,
      },
      { "Idempotency-Key": "k-111-ja1" }
    )
    assert.equal(saved.status, 200, JSON.stringify(saved.body))
    assert.equal(saved.body.offeredCount, tape.body.offeredCount)
    await send("POST", "/api/admin/review/reset")
  })
  // (1.11.0 끝)

  // ── 1.12.0(계약 CC-52 · CHANGELOG.md) — 판정 표 이름 「1.12.0 <묶음> …」 ─────
  await test("1.12.0 가 견적 줄 사본 — qt-01 요청 뒤 BX-0103 품명 · 규격 · 포장을 바꿔도 상세 줄 · 목록 firstLineName은 요청 때 값 · 지금 상태(판매 중지 · 재고)는 지금 상품에서 · 다시 요청(qt-04)은 그 순간 값", async () => {
    const before = (await j("/api/admin/quotes/qt-01")).body
    const old = before.lines.find((l) => l.productId === "bx-0103")
    const ch = await send("PATCH", "/api/admin/products/bx-0103", {
      name: "바뀐 품명",
      spec: "바뀐 규격",
      stockQty: 0,
    })
    assert.equal(ch.status, 200, JSON.stringify(ch.body))
    const after = (await j("/api/admin/quotes/qt-01")).body
    const l = after.lines.find((x) => x.productId === "bx-0103")
    assert.deepEqual(
      [l.sku, l.name, l.spec, l.pack],
      [old.sku, old.name, old.spec, old.pack]
    )
    assert.equal(l.stockQty, 0, "재고는 지금 상품에서")
    assert.equal(after.lines.length, before.lines.length)
    const list = (await j("/api/admin/quotes?size=100")).body.items
    const row = list.find((x) => x.id === "qt-01")
    assert.equal(row.firstLineName, before.firstLineName ?? row.firstLineName)
    assert.notEqual(row.firstLineName, "바뀐 품명")
    await send("POST", "/api/admin/review/reset")
  })
  await test("1.12.0 라 주문 내려받기 상한 — 1만 건을 넘으면 422 from 「내려받을 주문이 N건입니다 — 한 번에 1만 건까지입니다. 기간을 좁혀 주십시오.」(목은 검토 상태 export_cap으로 상한 1) · 감사 excel.orders 남기지 않음 · 상태 없으면 200", async () => {
    const auditCount = async () =>
      (await j("/api/admin/audit?action=excel.orders&size=1")).body.total
    const before = await auditCount()
    // 상한 거절은 목에서만 — export_cap(상한 1)은 목 전용 검토 상태라 백엔드는 모른다(시드에 1만 건이 없어 200이 맞다).
    //   백엔드의 실제 1만 건 거절은 백엔드 시험(test/ — 10,001건 → 422 from)이 본다 · 백엔드 판은 「상태 없으면 200 · 감사 excel.orders」만
    //   (판별은 scripts/lib/buyer.mjs와 같다 — FLOW_BASE · API_BACKEND_URL)
    const backend =
      process.env.FLOW_BASE?.trim() || process.env.API_BACKEND_URL?.trim()
    if (backend)
      console.log(
        "  – 1.12.0 라 상한 거절(export_cap)은 목 전용 — 백엔드 판은 200 · 감사 쪽만 본다(1만 건 거절은 백엔드 시험)"
      )
    else {
      const r = await send(
        "POST",
        "/api/admin/excel/orders",
        { password: ACCOUNT.password },
        review("export_cap")
      )
      assert.equal(r.status, 422, JSON.stringify(r.body))
      assert.equal(r.body.code, "VALIDATION")
      assert.equal(r.body.errors[0].field, "from")
      assert.match(
        r.body.errors[0].message,
        /^내려받을 주문이 [\d,]+건입니다 — 한 번에 1만 건까지입니다\. 기간을 좁혀 주십시오\.$/
      )
      assert.equal(await auditCount(), before, "거절했는데 감사 기록이 남음")
    }
    const okr = await fetch(base + "/api/admin/excel/orders", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ password: ACCOUNT.password }),
    })
    assert.equal(okr.status, 200)
    assert.equal(await auditCount(), before + 1)
  })
  await test("1.12.0 다 내려받기 이름 — Content-Disposition 「이름-[거래처-][기간-]YYYY-MM-DD-HHmmss.csv」(만든 한국 시각 · filename* UTF-8): 상품 · 공급가 · 공급가 거래처(acc-hanbit → 「한빛물산」) · 주문 기간 · 감사 · 통계", async () => {
    const today = new Date(Date.now() + 9 * 3_600_000)
      .toISOString()
      .slice(0, 10)
    const nameOf = (h) =>
      decodeURIComponent(
        /filename\*=UTF-8''(.+)$/.exec(
          h.get("content-disposition") ?? ""
        )?.[1] ?? ""
      )
    const get = (url) => fetch(base + url, { headers: { cookie } })
    const post = (url, body) =>
      fetch(base + url, {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ password: ACCOUNT.password, ...body }),
      })
    const cases = [
      [await get("/api/admin/excel/products"), "상품"],
      [await get("/api/admin/excel/prices"), "공급가"],
      [
        await get("/api/admin/excel/prices?accountId=acc-hanbit"),
        "공급가-한빛물산",
      ],
      [
        await post("/api/admin/excel/orders", {
          from: "2026-10-01",
          to: "2026-10-31",
        }),
        "주문-2026-10-01_2026-10-31",
      ],
      [await post("/api/admin/audit/export", {}), "감사-기록"],
    ]
    for (const [r, head] of cases) {
      assert.equal(r.status, 200, head)
      const n = nameOf(r.headers)
      assert.ok(
        n.startsWith(`${head}-${today}-`) &&
          /-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/.test(n),
        `「${n}」(기대 ${head}-${today}-HHmmss.csv)`
      )
      assert.match(
        r.headers.get("content-disposition"),
        /^attachment; filename="[^"]+"; filename\*=UTF-8''/
      )
    }
    const st = await get("/api/admin/stats/export?unit=week")
    assert.match(
      nameOf(st.headers),
      new RegExp(
        `^통계-주-\\d{4}-\\d{2}-\\d{2}_\\d{4}-\\d{2}-\\d{2}-${today}-\\d{6}\\.csv$`
      )
    )
  })
  await test("1.12.0 마 자모 검색 — 상품 「박ㅅ · 밗 · ㅂ · 바 · 박스」 → 박스 품목(BX-0101 · BX-0103 · BX-0105 · BX-0210 · BX-0399) · 영문 · 숫자는 전과 같음(bx0101 · BX-0101 · 0101 → BX-0101) · 견적 · 주문 「한빛ㅁ」 → 한빛물산 · 문의 「박ㅅ」 · 공지 「택배 박ㅅ」 · 관리자 「김ㅎ」(자모 · 빈칸 무시 없이)", async () => {
    const boxes = ["BX-0101", "BX-0103", "BX-0105", "BX-0210", "BX-0399"]
    for (const q of ["박ㅅ", "밗", "바", "박스"]) {
      const r = await j(
        `/api/admin/products?size=100&q=${encodeURIComponent(q)}`
      )
      assert.equal(r.status, 200)
      const skus = r.body.items.map((x) => x.sku)
      for (const b of boxes)
        assert.ok(skus.includes(b), `「${q}」에 ${b} 없음 — ${skus}`)
    }
    const b = await j(
      `/api/admin/products?size=100&q=${encodeURIComponent("ㅂ")}`
    )
    assert.ok(
      b.body.items.some((x) => x.sku === "BX-0101"),
      "「ㅂ」에 BX-0101 없음"
    )
    for (const q of ["bx0101", "BX-0101", "0101"]) {
      const r = await j(
        `/api/admin/products?size=100&q=${encodeURIComponent(q)}`
      )
      assert.deepEqual(
        r.body.items.map((x) => x.sku),
        ["BX-0101"],
        `「${q}」`
      )
    }
    for (const path of ["/api/admin/quotes", "/api/admin/orders"]) {
      const r = await j(`${path}?size=100&q=${encodeURIComponent("한빛ㅁ")}`)
      assert.ok(r.body.total > 0, `${path} 「한빛ㅁ」 0건`)
      assert.ok(
        r.body.items.every((x) => x.companyName.startsWith("한빛")),
        path
      )
    }
    const iq = await j(`/api/admin/inquiries?q=${encodeURIComponent("박ㅅ")}`)
    assert.ok(
      iq.body.items.some((x) => x.subject.includes("박스")),
      "문의 「박ㅅ」"
    )
    const nt = await j(
      `/api/admin/notices?q=${encodeURIComponent("택배 박ㅅ")}`
    )
    assert.ok(
      nt.body.items.some((x) => x.title.includes("택배 박스")),
      "공지 「택배 박ㅅ」"
    )
    const st = await j(`/api/admin/staff?q=${encodeURIComponent("김ㅎ")}`)
    assert.ok(
      st.body.items.some((x) => x.name.startsWith("김하")),
      "관리자 「김ㅎ」"
    )
  })
  // (1.12.0 끝)

  // ── 1.13.0(계약 CC-53 · CHANGELOG.md) — 판정 표 이름 「1.13.0 <묶음> …」 ─────
  await test("1.13.0 가 상품별 가격 보기 — visible(판매 가능 · 판매 중지 아님) · discontinued · unoffered(판매 안 함 · 판매 중지 아님)는 겹치지 않고 합이 전체(한빛 · 다온) · visible에 판매 중지 없음 · 옛 값 offered · blocked 그대로 · 틀린 값 400 / 나 blockedBy — 한빛 GL-0810 restricted · TP-0330 audience · 판매 가능 null · 다온 분류 밖 out_of_category(계정 범위가 먼저)", async () => {
    for (const acc of ["acc-hanbit", "acc-dawon"]) {
      const get = async (only) =>
        (
          await j(
            `/api/admin/accounts/${acc}/prices?size=100${only ? `&only=${only}` : ""}`
          )
        ).body
      const all = await get("")
      const v = await get("visible")
      const d = await get("discontinued")
      const u = await get("unoffered")
      assert.equal(v.total + d.total + u.total, all.total, `${acc} 세 보기 합`)
      const ids = [...v.items, ...d.items, ...u.items].map((r) => r.productId)
      assert.equal(new Set(ids).size, ids.length, `${acc} 세 보기가 겹침`)
      assert.ok(
        v.items.every(
          (r) => r.offered && !r.discontinued && r.blockedBy === null
        )
      )
      assert.ok(d.items.every((r) => r.discontinued))
      assert.ok(
        u.items.every(
          (r) => !r.offered && !r.discontinued && r.blockedBy !== null
        )
      )
      assert.ok(
        all.items.every((r) => (r.blockedBy === null) === r.offered),
        `${acc} blockedBy ↔ offered`
      )
      assert.equal(
        (await get("offered")).total,
        all.items.filter((r) => r.offered).length
      )
      assert.equal(
        (await get("blocked")).total,
        all.items.filter((r) => !r.offered).length
      )
    }
    const row = async (acc, id) =>
      (await j(`/api/admin/accounts/${acc}/prices?size=100`)).body.items.find(
        (r) => r.productId === id
      )
    assert.equal((await row("acc-hanbit", "gl-0810")).blockedBy, "restricted")
    assert.equal((await row("acc-hanbit", "tp-0330")).blockedBy, "audience")
    assert.equal((await row("acc-hanbit", "bx-0101")).blockedBy, null)
    const dawon = (
      await j("/api/admin/accounts/acc-dawon/prices?only=unoffered&size=100")
    ).body.items
    assert.ok(
      dawon.length > 0 && dawon.every((r) => r.blockedBy === "out_of_category"),
      JSON.stringify(dawon.map((r) => r.blockedBy))
    )
    const bad = await j("/api/admin/accounts/acc-hanbit/prices?only=nope")
    assert.equal(bad.status, 400)
  })
  await test('1.13.0 다 상품 내려받기 이름에 검색어 — 「상품-[검색어-]YYYY-MM-DD-HHmmss.csv」 · 못 쓰는 글자(\\ / : * ? " < > |) 뺌 · 빈칸 하나로 · 20자까지 · 빈 검색어면 그대로 「상품-…」', async () => {
    const today = new Date(Date.now() + 9 * 3_600_000)
      .toISOString()
      .slice(0, 10)
    const nameOf = async (q) => {
      const r = await fetch(
        base +
          `/api/admin/excel/products${q === null ? "" : `?q=${encodeURIComponent(q)}`}`,
        { headers: { cookie } }
      )
      assert.equal(r.status, 200)
      return decodeURIComponent(
        /filename\*=UTF-8''(.+)$/.exec(
          r.headers.get("content-disposition") ?? ""
        )?.[1] ?? ""
      )
    }
    const re = (head) => new RegExp(`^${head}-${today}-\\d{6}\\.csv$`)
    assert.match(await nameOf("박스"), re("상품-박스"))
    assert.match(await nameOf('택배/박스:  "1호"?'), re("상품-택배박스 1호"))
    assert.match(
      await nameOf("가나다라마바사아자차카타파하가나다라마바사아"),
      re("상품-가나다라마바사아자차카타파하가나다라마바")
    )
    assert.match(await nameOf("   "), re("상품"))
    assert.match(await nameOf(null), re("상품"))
  })
  // (1.13.0 끝)

  // ── 1.14.0(계약 CC-55 · CHANGELOG.md · 데모 전환) — 판정 표 이름 「1.14.0 <묶음> …」 ─────
  await test("1.14.0 다 데모 체험 계정 막기(검토 상태 demo — 목은 데모 빌드처럼) — 체험 관리자(admin@example.com)의 비밀번호 바꾸기 · 체험 관리자를 대상으로 관리자 고치기(자기 자신 409보다 먼저) · 체험 거래처(acc-hanbit) 정지는 403 DEMO_LOCKED / 운영자가 체험 거래처 정지도 DEMO_LOCKED(역할 403보다 먼저) / 다른 관리자 고치기 · 다른 거래처 정지 · 데모가 아닐 때는 지금처럼(422 · 409)", async () => {
    const demo = review("demo")
    const locked = (r, what) => {
      assert.equal(
        r.status,
        403,
        `${what} ${r.status} ${JSON.stringify(r.body)}`
      )
      assert.equal(r.body.code, "DEMO_LOCKED", what)
    }
    locked(
      await send(
        "POST",
        "/api/admin/me/password",
        { current: "x", next: "y" },
        demo
      ),
      "체험 관리자 비밀번호"
    )
    locked(
      await send(
        "PATCH",
        "/api/admin/staff/U-1001",
        { role: "operator" },
        demo
      ),
      "체험 관리자 고치기"
    )
    locked(
      await send(
        "POST",
        "/api/admin/accounts/acc-hanbit/suspend",
        { reason: "데모 시험" },
        demo
      ),
      "체험 거래처 정지"
    )
    const op = await loginCookie(OPERATOR.email, OPERATOR.password)
    await as(op, async () =>
      locked(
        await send(
          "POST",
          "/api/admin/accounts/acc-hanbit/suspend",
          { reason: "데모 시험" },
          demo
        ),
        "운영자 · 체험 거래처 정지"
      )
    )
    // 다른 대상 · 데모 아님은 지금처럼(상태를 바꾸지 않는 거절로 잰다)
    assert.equal(
      (await send("PATCH", "/api/admin/staff/U-1002", { role: "nope" }, demo))
        .status,
      422
    )
    assert.equal(
      (
        await send(
          "POST",
          "/api/admin/accounts/acc-dawon/suspend",
          { reason: "x" },
          demo
        )
      ).status,
      422
    )
    assert.equal(
      (
        await send("POST", "/api/admin/me/password", {
          current: "wrong-pass",
          next: "abcd1234",
        })
      ).status,
      422
    )
    assert.equal(
      (await send("PATCH", "/api/admin/staff/U-1001", { role: "operator" }))
        .status,
      409
    )
  })
  // (1.14.0 끝)

  await test("목 리셋 → 관리자 14 · 가입 신청 2 · 거래처 할인율 · 이름 · 비밀번호 처음으로 · 세션은 남음", async () => {
    await send("POST", "/api/admin/review/reset")
    assert.equal((await j("/api/admin/signups")).body.total, 2)
    assert.equal(
      (await j("/api/admin/accounts/acc-hanbit")).body.discountRate,
      0.075
    )
    assert.equal((await j("/api/admin/staff")).body.total, 14)
    assert.equal((await j("/api/admin/me")).body.name, "김하늘")
    assert.equal((await login(ACCOUNT.email, ACCOUNT.password)).status, 204)
  })
  await test("로그아웃 204 · 쿠키 지움 → 같은 쿠키로 401", async () => {
    const r = await send("DELETE", "/api/admin/session")
    assert.equal(r.status, 204)
    assert.match(r.headers.getSetCookie()[0], /Max-Age=0/)
    assert.equal((await j("/api/admin/me")).status, 401)
  })
  await test("시험 로그인(검토 전용) → 204 + 쿠키 → /api/admin/me 200", async () => {
    cookie = null
    const r = await send("POST", "/api/admin/review/login", {})
    assert.equal(r.status, 204)
    cookie = cookieOf(r)
    assert.equal((await j("/api/admin/me")).status, 200)
  })
} finally {
  await stop()
}
console.log(`통과 ${n}/${all}`)
