// 목 세션 — 로그인 흉내(계약 createSession · deleteSession · getMe) + 권한 문(enter). 도메인과 무관하다: 견본 항목(lib/mock/service.ts)을 지워도
// 실제 백엔드를 잇기 전까지 이것으로 로그인한다. 백엔드가 생기면 lib/api/server.ts와 app/api/admin/{session,me,staff,audit}를 백엔드로 돌리고
// lib/mock/{session,accounts,audit,admins}.ts를 지운다.
//  - 세션 쿠키 값은 무작위 토큰 — 서버 메모리의 세션표에 있어야 로그인이다(손으로 만든 쿠키로는 들어오지 못한다)
//  - 세션은 계정 id를 가리킨다 — 계정이 비활성화되면 그 세션들을 지운다(dropSessions). 이름 · 역할을 바꾸면 다음 요청부터 새 값
//  - 같은 아이디(이메일 · 대소문자 무시)로 MAX_ATTEMPTS번 틀리면 LOCK_MS 동안 잠근다(429 + Retry-After). 없는 아이디도 같은 401(아이디가 있는지 드러내지 않는다)
//  - 비밀번호가 맞아도 비활성 계정이면 403 ACCOUNT_DISABLED. 초대된 계정은 첫 로그인에 활성으로
//  - 초대 수락(acceptInvite — 1.3.0): 초대 메일 링크의 토큰으로 비밀번호를 정한다. 로그인하지 않는다(세션은 createSession 하나로만 생긴다)
//  - 견본 계정은 검토 모드(개발 서버 · 검토 빌드)에서만 열린다 — 일반 빌드는 어떤 비밀번호도 401(템플릿을 그대로 배포해도 알려진 비밀번호로 들어오지 못한다 · 사용자 웹 backlog 55와 같은 생각)
//  - 로그인 · 실패 · 로그아웃은 감사 기록에 쌓인다(lib/mock/audit.ts)
// 라우트 핸들러와 서버 화면은 번들이 달라도 한 프로세스다 — 같은 표를 보도록 globalThis에 둔다. 목 리셋(POST /api/admin/review/reset)은 세션을 지우지 않는다(검토하던 사람이 쫓겨나지 않게) — 틀린 횟수 · 계정표 · 감사 기록만 처음으로
import { guardBackendMode } from "@/lib/mock/guard"
import { randomBytes } from "node:crypto"

import { REVIEW_MODE } from "@/components/review/mode"
import { SESSION_COOKIE } from "@/lib/api/session"
import type { LoginInput, Me } from "@/lib/api/types"
import {
  can,
  INVITE_HOURS,
  passwordProblem,
  PERMISSION_NOTE,
  type Permission,
} from "@/lib/platform"

import {
  byEmail,
  byId,
  dropInvites,
  findInvite,
  resetAccounts,
  SAMPLE_LOGINS,
  toMe,
  type Account,
} from "./accounts"
import { record, resetAudit } from "./audit"
import { invalid } from "./biz"
import { ok, problem, resetRemembered, type MockResponse } from "./http"
import { resetMails } from "./mails"

export const MAX_ATTEMPTS = 5
export const LOCK_MS = 5 * 60_000
const REMEMBER_S = 30 * 24 * 3600
/** 「로그인 유지」를 끄면 브라우저를 닫을 때까지 — 서버 쪽 세션은 12시간 */
const SESSION_MS = 12 * 3600_000

type Session = {
  accountId: string
  expiresAt: number
  /** 비밀번호 다시 확인 창이 끝나는 때(ms · 1.11.0 · 사 — 세션마다 · 백엔드 admin_sessions.reauth_until_ms) */
  reauthUntil?: number
}
type Attempt = { fails: number; lockedUntil: number }
type State = { sessions: Map<string, Session>; attempts: Map<string, Attempt> }

const g = globalThis as unknown as { __adminMockSession?: State }
function state(): State {
  guardBackendMode("session")
  g.__adminMockSession ??= { sessions: new Map(), attempts: new Map() }
  return g.__adminMockSession
}

/** 목 리셋 — 틀린 횟수 · 잠금 · 계정표 · 감사 기록 · 멱등 키를 처음으로. 세션은 남긴다 */
export function resetPlatform() {
  state().attempts.clear()
  resetAccounts()
  resetAudit()
  resetRemembered()
  resetMails()
}

/** 쿠키 값 → 로그인한 계정(없거나 지난 세션 · 비활성 계정이면 null) */
export function sessionAccount(cookie: string | undefined): Account | null {
  if (!cookie) return null
  const s = state().sessions.get(cookie)
  if (!s) return null
  const a = byId(s.accountId)
  if (s.expiresAt < Date.now() || !a || a.status === "disabled") {
    state().sessions.delete(cookie)
    return null
  }
  return a
}

/** 쿠키 값 → 로그인한 사람(없으면 null) — 이 세션의 다시 확인 창까지(AdminMe.reauthUntil) */
export function resolveSession(cookie: string | undefined): Me | null {
  const a = sessionAccount(cookie)
  return a ? { ...toMe(a), reauthUntil: reauthUntilOf(cookie) } : null
}

// ── 비밀번호 다시 확인 10분(1.11.0 · 사 — 고침 26 · 백엔드 src/admin/platform.ts passReauth와 같은 규칙 · 글) ──
const REAUTH_MS = 10 * 60_000

/** 이 세션의 다시 확인 창이 끝나는 때 — 없거나 지났으면 null */
export function reauthUntilOf(cookie: string | undefined): string | null {
  const until = cookie ? state().sessions.get(cookie)?.reauthUntil : undefined
  return until !== undefined && Date.now() < until
    ? new Date(until).toISOString()
    : null
}

/** 내려받기의 비밀번호 다시 확인 — 통과면 null. password가 맞으면 이 세션에 10분 창을 열고, 없으면 창 안일 때만 통과(아니면 403 REAUTH_REQUIRED) ·
 *  글이 아니면 400 · 틀리면 422 password(창을 열지 않음). 역할 403은 부르는 쪽이 먼저(enter) */
export function passReauth(
  cookie: string | undefined,
  me: Account,
  password: unknown
): MockResponse<never> | null {
  if (password === undefined)
    return reauthUntilOf(cookie)
      ? null
      : problem(
          403,
          "REAUTH_REQUIRED",
          "비밀번호를 다시 확인해 주십시오",
          "확인하면 10분 동안 다시 묻지 않습니다."
        )
  if (typeof password !== "string")
    return problem(
      400,
      "BAD_REQUEST",
      "요청이 올바르지 않습니다",
      "비밀번호(password)는 글로 보내 주십시오."
    )
  if (password !== me.password)
    return invalid([
      {
        field: "password",
        message:
          "비밀번호가 맞지 않습니다. 지금 로그인한 계정의 비밀번호를 다시 넣어 주십시오.",
      },
    ]) as MockResponse<never>
  const s = cookie ? state().sessions.get(cookie) : undefined
  if (s) s.reauthUntil = Date.now() + REAUTH_MS
  return null
}

/** 그 계정의 세션을 모두 지운다(비활성화) — keep은 남길 쿠키(비밀번호 바꾼 이 세션) */
export function dropSessions(accountId: string, keep?: string) {
  for (const [token, s] of state().sessions)
    if (s.accountId === accountId && token !== keep)
      state().sessions.delete(token)
}

export const unauthorized = () =>
  problem(
    401,
    "UNAUTHORIZED",
    "로그인이 필요합니다",
    "로그인하지 않았거나 로그인이 끝났습니다. 다시 로그인해 주십시오."
  )

export const forbidden = (need: Permission) =>
  problem(
    403,
    "FORBIDDEN",
    "이 기능을 쓸 권한이 없습니다",
    PERMISSION_NOTE[need]
  )

/** 권한 문 — 세션 → 사람, 아니면 401. need가 있으면 역할이 그 권한을 가져야 한다(아니면 403) */
export function enter(
  cookie: string | undefined,
  need?: Permission
): { me: Account; fail?: undefined } | { fail: MockResponse<never> } {
  const me = sessionAccount(cookie)
  if (!me) return { fail: unauthorized() }
  if (need && !can(me.role, need)) return { fail: forbidden(need) }
  return { me }
}

/** GET /me */
export function getMe(cookie: string | undefined): MockResponse<Me> {
  const me = resolveSession(cookie)
  return me ? ok(me) : unauthorized()
}

function cookieFor(token: string | null, remember: boolean, secure: boolean) {
  const base = `${SESSION_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax`
  const age =
    token === null ? "; Max-Age=0" : remember ? `; Max-Age=${REMEMBER_S}` : ""
  return base + age + (secure ? "; Secure" : "")
}

function startSession(a: Account, remember: boolean, secure: boolean) {
  const token = randomBytes(24).toString("base64url")
  state().sessions.set(token, {
    accountId: a.id,
    expiresAt: Date.now() + (remember ? REMEMBER_S * 1000 : SESSION_MS),
  })
  a.lastLoginAt = new Date().toISOString()
  if (a.status === "invited") a.status = "active"
  return cookieFor(token, remember, secure)
}

/** 비밀번호가 맞는가 — 검토 모드에서만 견본 비밀번호를 맞춰 본다(일반 빌드는 늘 틀림) */
const passwordOk = (a: Account | undefined, pw: unknown): a is Account =>
  REVIEW_MODE && !!a && a.password !== null && a.password === pw

/** POST /session — 204 + Set-Cookie · 401(remaining) · 403 비활성 · 429(retryAfter) · 400(본문 모양) */
export function createSession(
  body: unknown,
  secure: boolean
): MockResponse<null> {
  const b = (body ?? {}) as Partial<Record<keyof LoginInput, unknown>>
  if (typeof b.email !== "string" || typeof b.password !== "string")
    return problem(
      400,
      "BAD_REQUEST",
      "요청이 올바르지 않습니다",
      "아이디(email)와 비밀번호(password)를 글로 보내 주십시오."
    )
  const email = b.email.trim().toLowerCase()
  const now = Date.now()
  const att = state().attempts.get(email) ?? { fails: 0, lockedUntil: 0 }
  const account = byEmail(email)
  const failed = (summary: string) =>
    record(
      { email, name: account?.name ?? "(알 수 없음)" },
      "session.login_failed",
      null,
      summary
    )
  const locked = () => {
    const retryAfter = Math.max(1, Math.ceil((att.lockedUntil - now) / 1000))
    return {
      ...problem(
        429,
        "TOO_MANY_ATTEMPTS",
        "로그인을 잠시 막았습니다",
        `비밀번호를 ${MAX_ATTEMPTS}번 잘못 입력했습니다. ${Math.ceil(retryAfter / 60)}분 뒤 다시 시도하거나, 비밀번호를 잊었으면 최고 관리자에게 문의해 주십시오.`,
        { retryAfter }
      ),
      headers: { "retry-after": String(retryAfter) },
    }
  }
  if (att.lockedUntil > now) {
    failed("잠긴 동안 시도함")
    return locked()
  }

  if (passwordOk(account, b.password)) {
    if (account.status === "disabled") {
      failed("비활성 계정")
      return problem(
        403,
        "ACCOUNT_DISABLED",
        "사용이 중지된 계정입니다",
        "이 계정은 비활성화되어 로그인할 수 없습니다. 다시 쓰려면 최고 관리자에게 요청하십시오."
      )
    }
    state().attempts.delete(email)
    const cookie = startSession(account, b.remember === true, secure)
    record(account, "session.login", null, "로그인")
    return {
      status: 204,
      ok: true,
      body: null,
      headers: { "set-cookie": cookie },
    }
  }
  // 잠금이 풀린 뒤 첫 실패는 1번째부터 다시 센다(잠글 때 fails를 0으로 둔다)
  att.fails += 1
  att.lockedUntil = 0
  if (att.fails >= MAX_ATTEMPTS) {
    att.lockedUntil = now + LOCK_MS
    att.fails = 0
    state().attempts.set(email, att)
    failed(`비밀번호가 맞지 않음 — ${MAX_ATTEMPTS}번째, 잠시 잠금`)
    return locked()
  }
  state().attempts.set(email, att)
  failed(account ? "비밀번호가 맞지 않음" : "없는 아이디")
  return problem(
    401,
    "INVALID_CREDENTIALS",
    "아이디 또는 비밀번호가 맞지 않습니다",
    `입력한 값을 확인한 뒤 다시 시도해 주십시오. ${MAX_ATTEMPTS - att.fails}번 더 틀리면 잠시 로그인할 수 없습니다.`,
    { remaining: MAX_ATTEMPTS - att.fails }
  )
}

/** DELETE /session — 세션을 지우고 쿠키를 비운다(세션이 없어도 204) */
export function deleteSession(
  cookie: string | undefined,
  secure: boolean
): MockResponse<null> {
  const a = sessionAccount(cookie)
  if (a) record(a, "session.logout", null, "로그아웃")
  if (cookie) state().sessions.delete(cookie)
  return {
    status: 204,
    ok: true,
    body: null,
    headers: { "set-cookie": cookieFor(null, false, secure) },
  }
}

/** 시험 로그인(검토 전용 · 계약 밖) — 그 이메일(없으면 첫 견본 계정)의 세션 쿠키. 없는 이메일 · 비활성 계정이면 null. 감사 기록에 쌓지 않는다 */
export function reviewLogin(email: string | undefined, secure: boolean) {
  const a = byEmail(email ?? SAMPLE_LOGINS[0].email)
  return a && a.status !== "disabled" ? startSession(a, false, secure) : null
}

/** 검토 막대에 보일 견본 계정 안내(검토 모드에서만 — 아니면 null) */
export function reviewAccountNote(): string | null {
  if (!REVIEW_MODE) return null
  const [sup, op] = SAMPLE_LOGINS
  return `견본 계정 — 최고 관리자 ${sup.email} / ${sup.password} · 운영자 ${op.email} / ${op.password} · 초대한 계정은 초대 메일 링크로 비밀번호를 정한다(관리자 상세의 검토 막대 「초대 링크 열기」)`
}

/** POST /invites/accept — 초대 메일 링크의 토큰으로 비밀번호를 정한다. 204(세션 없음) · 400 · 409 TOKEN_USED · TOKEN_EXPIRED · 422 password
 *  검사 순서: 본문 꼴 → 토큰(링크가 죽었으면 칸을 고쳐도 소용없다) → 비밀번호 규칙. 쓰면 그 계정의 다른 토큰도 지운다 */
export function acceptInvite(body: unknown): MockResponse<null> {
  const b = (body ?? {}) as { token?: unknown; password?: unknown }
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof b.token !== "string" ||
    typeof b.password !== "string"
  )
    return problem(
      400,
      "BAD_REQUEST",
      "요청이 올바르지 않습니다",
      "초대 링크의 토큰(token)과 새 비밀번호(password)를 글로 보내 주십시오."
    )
  const inv = findInvite(b.token)
  const a = inv ? byId(inv.accountId) : undefined
  if (inv?.used)
    return problem(
      409,
      "TOKEN_USED",
      "이미 쓴 초대 링크입니다",
      "이 링크로 비밀번호를 이미 정했습니다. 정한 비밀번호로 로그인하십시오."
    )
  if (!inv || !a || inv.expiresAt < Date.now() || a.status !== "invited")
    return problem(
      409,
      "TOKEN_EXPIRED",
      "쓸 수 없는 초대 링크입니다",
      `초대 링크는 보낸 때부터 ${INVITE_HOURS}시간 동안, 가장 최근에 받은 메일의 것만 쓸 수 있습니다. 최고 관리자에게 초대 메일을 다시 보내 달라고 요청하십시오.`
    )
  const wrong = passwordProblem(b.password)
  if (wrong || b.password.length > 128)
    return invalid([
      {
        field: "password",
        message: wrong ?? "비밀번호는 128자까지입니다. 줄여 주십시오.",
      },
    ])
  a.password = b.password
  inv.used = true
  dropInvites(a.id, b.token)
  record(
    a,
    "admin.accept",
    { type: "admin", id: a.id, label: a.name },
    "초대 링크로 비밀번호를 정함"
  )
  return { status: 204, ok: true, body: null }
}
