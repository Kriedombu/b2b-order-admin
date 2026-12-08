// 목 플랫폼 연산 — 관리자 계정(listAdmins · getAdmin · inviteAdmin · resendInvite · updateAdmin) · 감사 기록(listAudit) · 내 계정(updateMe · changePassword).
// 계약(contract/openapi.yaml) 그대로 흉내 낸다(플랫폼 — 업무와 무관). 꼴은 견본 목(lib/mock/service.ts)과 같다:
//  - 모든 연산은 권한 문이 먼저 — 세션이 없으면 401, 관리자 계정 · 감사 기록은 역할에 권한이 없으면 403(enter · lib/platform.ts)
//  - 목록 계약 꼴 { items, page, size, total } · 정렬 끝에 늘 id · size 상한 100
//  - 명령은 Idempotency-Key(초대는 필수) — 같은 키 · 같은 본문이면 처음 결과 그대로(once)
//  - 바꾼 일은 감사 기록에 쌓인다(record)
//  - 검토 상태(?state= — 검토 모드에서만): error → 500 / none → 거른 결과 없음 / long → 긴 이름
import { REVIEW_MODE } from "@/components/review/mode"
import type {
  Admin,
  AdminDetail,
  AdminPage,
  AdminQuery,
  AdminRejected,
  AuditEntry,
  AuditPage,
  AuditQuery,
  FieldError,
  Me,
  Problem,
} from "@/lib/api/types"
import {
  ADMIN_STATUSES,
  AUDIT_ACTIONS,
  isAdminSort,
  isAdminStatus,
  isAuditAction,
  isRole,
  NAME_MAX,
  PAGE_MAX,
  INVITE_HOURS,
  PAGE_SIZE,
  passwordProblem,
  ROLE_LABEL,
  ROLES,
} from "@/lib/platform"
import { ADMIN } from "@/lib/admin"
import { toCsv } from "@/lib/csv"

import {
  accounts,
  byEmail,
  byId,
  dropInvites,
  issueInvite,
  toAdmin,
  type Account,
  toMe,
} from "./accounts"
import { audit, record } from "./audit"
import { once, ok, okFile, problem, type MockResponse } from "./http"
import { sendMail } from "./mails"
import { dropSessions, enter, passReauth, reauthUntilOf } from "./session"
import { hasText } from "@/lib/mock/search"
import { DEMO_ADMIN_EMAIL, demoLocked } from "@/lib/mock/demo"

// ── 검토 상태 ────────────────────────────────────────────────────────

const STATES = ["error", "none", "long"] as const
export type PlatformState = (typeof STATES)[number] | undefined

/** 화면 상태 글 → 목이 흉내 낼 상태(검토 모드가 아니면 늘 없음) */
export function platformState(raw: string | null | undefined): PlatformState {
  if (!REVIEW_MODE || !raw) return undefined
  return STATES.find((s) => s === raw)
}

const failure = () =>
  problem(
    500,
    "INTERNAL",
    "잠시 문제가 생겼습니다",
    "서버에서 처리하지 못했습니다. 잠시 뒤 다시 시도해 주십시오."
  )

export const LONG_NAME = "아주긴이름을가진관리자계정의표시이름시험용"
export const LONG_EMAIL =
  "a.very.long.administrator.address.for.layout@subsidiary.example.com"

const badRequest = (detail: string) =>
  problem(400, "BAD_REQUEST", "요청이 올바르지 않습니다", detail)
const invalid = (errors: FieldError[]) =>
  problem(
    422,
    "VALIDATION",
    "입력을 확인해 주십시오",
    `고칠 칸이 ${errors.length}개 있습니다. 칸마다 적힌 이유를 보고 고친 뒤 다시 저장해 주십시오.`,
    { errors }
  )
const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "관리자를 찾을 수 없습니다",
    `${id} 관리자가 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )

/** 쪽 · 쪽 크기 검사 — 틀리면 400 문구, 맞으면 [쪽, 깎은 크기] */
function paging(q: {
  page?: number
  size?: number
}): [number, number] | string {
  const page = q.page ?? 1
  const size = q.size ?? PAGE_SIZE
  if (!Number.isInteger(page) || page < 1)
    return "쪽(page)은 1 이상의 정수입니다."
  if (!Number.isInteger(size) || size < 1)
    return "쪽 크기(size)는 1 이상의 정수입니다."
  return [page, Math.min(PAGE_MAX, size)]
}

// ── 관리자 계정 ──────────────────────────────────────────────────────

const recentOf = (email: string) =>
  audit()
    .entries.filter((e) => e.actor.email === email)
    .slice(0, 10)
const detail = (a: Admin): AdminDetail => ({ ...a, recent: recentOf(a.email) })

/** GET /admins */
export function listAdmins(
  cookie: string | undefined,
  query: AdminQuery,
  st?: PlatformState
): MockResponse<AdminPage> {
  const e = enter(cookie, "admins")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, role, status, sort = "name" } = query
  if (role !== undefined && !isRole(role))
    return badRequest(`역할(role)은 ${ROLES.join(" · ")} 가운데 하나입니다.`)
  if (status !== undefined && !isAdminStatus(status))
    return badRequest(
      `상태(status)는 ${ADMIN_STATUSES.join(" · ")} 가운데 하나입니다.`
    )
  if (!isAdminSort(sort))
    return badRequest(
      "정렬(sort)은 name · -name · lastLoginAt · -lastLoginAt 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = [...accounts().accounts.values()].map(toAdmin)
  if (st === "none") rows = []
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 3 === 1 ? { ...r, name: LONG_NAME, email: LONG_EMAIL } : r
    )
  if (q) rows = rows.filter((r) => hasText(q, r.name) || r.email.includes(q))
  if (role) rows = rows.filter((r) => r.role === role)
  if (status) rows = rows.filter((r) => r.status === status)
  const dir = sort.startsWith("-") ? -1 : 1
  rows.sort((a, b) => {
    // 로그인한 적 없음(null)은 방향과 무관하게 맨 뒤
    let c = 0
    if (sort.endsWith("lastLoginAt")) {
      if (a.lastLoginAt === b.lastLoginAt) c = 0
      else if (a.lastLoginAt === null) return 1
      else if (b.lastLoginAt === null) return -1
      else c = Date.parse(a.lastLoginAt) - Date.parse(b.lastLoginAt)
    } else c = a.name.localeCompare(b.name, "ko")
    return c * dir || a.id.localeCompare(b.id)
  })
  return ok({
    items: rows.slice((page - 1) * size, page * size),
    page,
    size,
    total: rows.length,
  })
}

/** GET /admins/{id} */
export function getAdmin(
  cookie: string | undefined,
  id: string,
  st?: PlatformState
): MockResponse<AdminDetail> {
  const e = enter(cookie, "admins")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const a = byId(id)
  if (!a) return notFound(id)
  const d = detail(toAdmin(a))
  return ok(st === "long" ? { ...d, name: LONG_NAME, email: LONG_EMAIL } : d)
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** POST /admins — 201 AdminDetail · 400 · 409 EMAIL_TAKEN · 422 */
export function inviteAdmin(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: PlatformState
): MockResponse<AdminDetail, Problem> {
  const e = enter(cookie, "admins")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!key)
    return problem(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "요청 키가 없습니다",
      "초대는 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
    )
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("초대할 사람을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  const d = { name: b.name, email: b.email, role: b.role }
  return once(`invite:${e.me.id}`, key, d, () => {
    const errors: FieldError[] = []
    const name = typeof d.name === "string" ? d.name.trim() : ""
    const email =
      typeof d.email === "string" ? d.email.trim().toLowerCase() : ""
    if (!name) errors.push({ field: "name", message: "이름을 입력하십시오." })
    else if (name.length > NAME_MAX)
      errors.push({
        field: "name",
        message: `이름은 ${NAME_MAX}자까지입니다. 줄여 주십시오.`,
      })
    if (!email)
      errors.push({ field: "email", message: "이메일을 입력하십시오." })
    else if (!EMAIL.test(email))
      errors.push({
        field: "email",
        message: "이메일은 name@example.com 꼴로 입력하십시오.",
      })
    if (!isRole(d.role))
      errors.push({ field: "role", message: "역할을 선택하십시오." })
    if (errors.length) return invalid(errors)
    if (byEmail(email))
      return problem(
        409,
        "EMAIL_TAKEN",
        "이미 등록된 이메일입니다",
        `${email}은 이미 관리자 목록에 있습니다(비활성 계정 포함). 목록에서 그 계정을 찾아 다시 활성화하거나 다른 이메일을 쓰십시오.`
      )
    const s = accounts()
    const now = new Date().toISOString()
    const a = {
      id: `U-${1000 + s.seq++}`,
      name,
      email,
      role: d.role as Admin["role"],
      status: "invited" as const,
      lastLoginAt: null,
      createdAt: now,
      password: null,
    }
    s.accounts.set(a.id, a)
    mailInvite(e.me, a, false)
    record(
      e.me,
      "admin.invite",
      { type: "admin", id: a.id, label: a.name },
      `${ROLE_LABEL[a.role]}(으)로 초대함`
    )
    return ok(detail(toAdmin(a)), 201)
  })
}

/** 초대 메일 — 새 토큰(앞서 보낸 링크는 못 씀)을 링크 조각(#token=)에 싣는다. 받는 곳은 목 메일함(lib/mock/mails.ts) */
function mailInvite(by: Account, a: Account, again: boolean) {
  const token = issueInvite(a.id)
  sendMail({
    to: a.email,
    subject: `[${ADMIN.name}] 관리자로 초대되었습니다`,
    body:
      (again
        ? "다시 보낸 초대 메일입니다 — 앞서 받은 링크는 쓸 수 없습니다.\n"
        : "") +
      `${by.name}님이 ${a.name}님을 「${ROLE_LABEL[a.role]}」(으)로 초대했습니다. ${INVITE_HOURS}시간 안에 이 링크에서 비밀번호를 정해 주십시오: /invite#token=${token}`,
  })
}

/** POST /admins/{id}/invite — 초대 메일 다시 보내기. 200 AdminDetail · 404 · 409 NOT_INVITED(초대됨이 아님) */
export function resendInvite(
  cookie: string | undefined,
  id: string,
  key: string | null,
  st?: PlatformState
): MockResponse<AdminDetail, Problem> {
  const e = enter(cookie, "admins")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  return once<AdminDetail, Problem>(
    `resend:${id}:${e.me.id}`,
    key,
    null,
    () => {
      const a = byId(id)
      if (!a) return notFound(id)
      if (a.status !== "invited")
        return problem(
          409,
          "NOT_INVITED",
          "초대됨 계정이 아닙니다",
          a.status === "active"
            ? `${a.name}님은 이미 비밀번호를 정하고 로그인한 계정입니다. 비밀번호를 잊었으면 「비활성화」 뒤 「다시 활성화」로 초대됨으로 돌려 다시 보내십시오.`
            : `${a.name}님은 비활성 계정입니다. 「다시 활성화」로 초대됨으로 돌린 뒤 다시 보내십시오.`
        )
      mailInvite(e.me, a, true)
      record(
        e.me,
        "admin.invite",
        { type: "admin", id: a.id, label: a.name },
        "초대 메일을 다시 보냄 — 앞서 보낸 링크는 못 씀"
      )
      return ok(detail(toAdmin(a)))
    }
  )
}

/** PATCH /admins/{id} — 200 AdminDetail · 404 · 409 SELF_LOCKOUT · 422 */
export function updateAdmin(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: PlatformState,
  demo = false
): MockResponse<AdminDetail, AdminRejected | Problem> {
  // 데모 체험 관리자를 대상으로(1.14.0 · 다 — 401 다음 · 역할 403 · 400보다 먼저)
  if (demo) {
    const s0 = enter(cookie)
    if (s0.fail) return s0.fail
    if (byId(id)?.email === DEMO_ADMIN_EMAIL) return demoLocked()
  }
  const e = enter(cookie, "admins")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("바꿀 칸(role · status)을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  const d = { role: b.role, status: b.status }
  return once(`admin:${id}:${e.me.id}`, key, d, () => {
    const a = byId(id)
    if (!a) return notFound(id)
    const errors: FieldError[] = []
    if (d.role !== undefined && !isRole(d.role))
      errors.push({ field: "role", message: "역할을 선택하십시오." })
    if (
      d.status !== undefined &&
      d.status !== "active" &&
      d.status !== "disabled"
    )
      errors.push({
        field: "status",
        message:
          "상태는 active(다시 활성화) · disabled(비활성화) 가운데 하나입니다.",
      })
    if (errors.length) return invalid(errors)
    const self = a.id === e.me.id
    if (
      self &&
      (d.status === "disabled" || (d.role !== undefined && d.role !== a.role))
    )
      return problem(
        409,
        "SELF_LOCKOUT",
        "자기 계정은 바꿀 수 없습니다",
        "자기 역할을 내리거나 자기 계정을 비활성화하면 관리자 계정을 다룰 사람이 없어질 수 있습니다. 다른 최고 관리자에게 요청하십시오."
      )
    const target = { type: "admin", id: a.id, label: a.name }
    if (d.role !== undefined && d.role !== a.role) {
      const from = ROLE_LABEL[a.role]
      a.role = d.role as Admin["role"]
      record(
        e.me,
        "admin.role",
        target,
        `역할을 「${from}」에서 「${ROLE_LABEL[a.role]}」로 바꿈`
      )
    }
    if (d.status === "disabled" && a.status !== "disabled") {
      a.status = "disabled"
      dropSessions(a.id)
      // 안 쓴 초대 링크도 못 쓰게 — 다시 활성화해도 옛 링크는 살아나지 않는다(다시 보내기로 새 링크)
      dropInvites(a.id)
      record(
        e.me,
        "admin.disable",
        target,
        "비활성화함(로그인 막음 · 세션 끝냄)"
      )
    }
    if (d.status === "active" && a.status === "disabled") {
      a.status = a.lastLoginAt ? "active" : "invited"
      record(
        e.me,
        "admin.enable",
        target,
        a.status === "active" ? "다시 활성화함" : "다시 활성화함(초대됨으로)"
      )
    }
    return ok(detail(toAdmin(a)))
  })
}

// ── 감사 기록 ────────────────────────────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/
const kstDate = (iso: string) =>
  new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10)

/** GET /audit — 최근 것부터 */
export function listAudit(
  cookie: string | undefined,
  query: AuditQuery,
  st?: PlatformState
): MockResponse<AuditPage> {
  const e = enter(cookie, "audit")
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { actor, action, target, from, to } = query
  // 대상 「종류:id」 정확히(1.10.0 · R29 — 이름(label)으로는 찾지 않는다)
  if (target !== undefined && !TARGET_RE.test(target))
    return badRequest(
      "대상(target)은 「종류:id」 꼴입니다(예 account:acc-hanbit · order:or-12)."
    )
  if (action !== undefined && !isAuditAction(action))
    return badRequest(
      `행동(action)은 ${AUDIT_ACTIONS.join(" · ")} 가운데 하나입니다.`
    )
  for (const [k, v] of [
    ["from", from],
    ["to", to],
  ] as const)
    if (v !== undefined && !(DATE.test(v) && !Number.isNaN(Date.parse(v))))
      return badRequest(`날짜(${k})는 2026-10-21 꼴입니다.`)
  if (from && to && from > to)
    return badRequest(
      "시작 날짜(from)가 끝 날짜(to)보다 늦습니다. 날짜를 바꿔 주십시오."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg

  let rows = st === "none" ? [] : audit().entries
  if (actor)
    rows = rows.filter((r) => r.actor.email === actor.trim().toLowerCase())
  if (action) rows = rows.filter((r) => r.action === action)
  if (target)
    rows = rows.filter(
      (r) => r.target && `${r.target.type}:${r.target.id}` === target
    )
  if (from) rows = rows.filter((r) => kstDate(r.at) >= from)
  if (to) rows = rows.filter((r) => kstDate(r.at) <= to)
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 3 === 0
        ? {
            ...r,
            actor: { name: LONG_NAME, email: LONG_EMAIL },
            summary: `${r.summary} — 바뀐 값이 아주 길 때 표 칸이 깨지지 않는지 보는 줄(「이름 · 담당 · 날짜 · 금액 · 메모」 칸을 한꺼번에 고침)`,
          }
        : r
    )
  return ok({
    items: rows.slice((page - 1) * size, page * size),
    page,
    size,
    total: rows.length,
  })
}

const TARGET_RE = /^[a-z_]+:.+$/
/** 감사 기록 내려받기 상한(백엔드 src/admin/platform.ts AUDIT_EXPORT_MAX와 같은 값) */
const AUDIT_EXPORT_MAX = 10_000

/** POST /admin/audit/export — 최고 관리자 · 비밀번호 다시 확인 · 목록 거르기 그대로 · 1만 줄까지 · 감사 excel.audit(거르기 조건 — 1.10.0 · R29 · 결정 ⑬) */
export function exportAudit(
  cookie: string | undefined,
  body: unknown
): MockResponse<string> {
  const e = enter(cookie, "audit")
  if (e.fail) return e.fail
  const b = (body ?? {}) as Record<string, unknown>
  // 비밀번호 다시 확인 10분(1.11.0 · 사) — 창 안이면 비밀번호 없이
  const denied = passReauth(cookie, e.me, b.password)
  if (denied) return denied
  const str = (v: unknown) => (typeof v === "string" ? v : undefined)
  const filter = {
    actor: str(b.actor),
    action: str(b.action),
    target: str(b.target),
    from: str(b.from),
    to: str(b.to),
  }
  const items: AuditEntry[] = []
  for (let page = 1; ; page++) {
    const r = listAudit(cookie, { ...filter, page, size: 100 } as AuditQuery)
    if (!r.ok) return r as MockResponse<never>
    items.push(...r.body.items)
    if (page * 100 >= r.body.total) break
  }
  if (items.length > AUDIT_EXPORT_MAX)
    return invalid([
      {
        field: "from",
        message: `내려받을 기록이 ${items.length.toLocaleString("ko-KR")}줄입니다 — 한 번에 1만 줄까지입니다. 기간을 좁혀 주십시오.`,
      },
    ])
  const said = Object.entries(filter)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${v}`)
    .join(" · ")
  record(
    e.me,
    "excel.audit",
    { type: "audit", id: "export", label: "감사 기록 내려받기" },
    `감사 기록 ${items.length}줄을 내려받음${said ? ` — ${said}` : ""}`
  )
  return okFile(
    toCsv([
      [
        "시각",
        "관리자",
        "관리자 이메일",
        "행동",
        "대상 종류",
        "대상 id",
        "대상",
        "요약",
      ],
      ...items.map((x) => [
        x.at,
        x.actor.name,
        x.actor.email,
        x.action,
        x.target?.type ?? "",
        x.target?.id ?? "",
        x.target?.label ?? "",
        x.summary,
      ]),
    ]),
    // 기간을 보냈으면 파일 이름에 기간(6차 고침 24 · 백엔드와 같다)
    filter.from && filter.to
      ? `${filter.from.slice(0, 10)}_${filter.to.slice(0, 10)}`
      : undefined
  )
}

// ── 내 계정 ──────────────────────────────────────────────────────────

/** PATCH /me — 이름 */
export function updateMe(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: PlatformState
): MockResponse<Me, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("바꿀 이름(name)을 JSON 객체로 보내 주십시오.")
  const raw = (body as Record<string, unknown>).name
  return once(`me:${e.me.id}`, key, { name: raw }, () => {
    const name = typeof raw === "string" ? raw.trim() : ""
    if (!name)
      return invalid([{ field: "name", message: "이름을 입력하십시오." }])
    if (name.length > NAME_MAX)
      return invalid([
        {
          field: "name",
          message: `이름은 ${NAME_MAX}자까지입니다. 줄여 주십시오.`,
        },
      ])
    if (name !== e.me.name) {
      const from = e.me.name
      e.me.name = name
      record(
        e.me,
        "me.update",
        { type: "admin", id: e.me.id, label: name },
        `이름을 「${from}」에서 「${name}」로 바꿈`
      )
    }
    return ok({ ...toMe(e.me), reauthUntil: reauthUntilOf(cookie) })
  })
}

/** POST /me/password — 204 · 422(current · next) */
export function changePassword(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: PlatformState,
  demo = false
): MockResponse<null, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  // 데모 체험 관리자(1.14.0 · 다 — 401 다음 · 다른 거절보다 먼저)
  if (demo && e.me.email === DEMO_ADMIN_EMAIL) return demoLocked()
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "지금 비밀번호(current)와 새 비밀번호(next)를 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const d = { current: b.current, next: b.next }
  return once<null, Problem>(`password:${e.me.id}`, key, d, () => {
    const errors: FieldError[] = []
    const current = typeof d.current === "string" ? d.current : ""
    const next = typeof d.next === "string" ? d.next : ""
    if (!current)
      errors.push({
        field: "current",
        message: "지금 비밀번호를 입력하십시오.",
      })
    else if (
      !REVIEW_MODE ||
      e.me.password === null ||
      current !== e.me.password
    )
      errors.push({
        field: "current",
        message: "지금 비밀번호가 맞지 않습니다. 다시 입력하십시오.",
      })
    if (!next)
      errors.push({ field: "next", message: "새 비밀번호를 입력하십시오." })
    else if (passwordProblem(next))
      errors.push({
        field: "next",
        message: `새 ${passwordProblem(next)}`,
      })
    else if (next === current)
      errors.push({
        field: "next",
        message: "지금 비밀번호와 다른 비밀번호를 넣어 주십시오.",
      })
    if (errors.length) return invalid(errors)
    e.me.password = next
    dropSessions(e.me.id, cookie)
    record(
      e.me,
      "me.password",
      { type: "admin", id: e.me.id, label: e.me.name },
      "비밀번호를 바꿈(다른 세션 끝냄)"
    )
    return { status: 204, ok: true, body: null }
  })
}
