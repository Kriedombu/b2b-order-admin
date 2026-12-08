// 목 관리자 계정 — 계정표(플랫폼 — 업무와 무관). 세션(lib/mock/session.ts) · 관리자 계정 연산(lib/mock/admins.ts)이 같은 표를 본다.
// 실제 백엔드가 생기면 이 파일을 지운다(lib/mock/session.ts 머리말과 같이).
//  - 견본 계정 열넷(결정적). 비밀번호를 아는 것은 둘 — 최고 관리자 admin@example.com · 운영자 operator@example.com — 검토 모드에서만 열린다
//    (일반 빌드는 어떤 비밀번호도 401 · lib/mock/session.ts). 초대한 계정은 비밀번호가 없다 — 초대 메일 링크(토큰)로 정한다(1.3.0 · acceptInvite)
//  - 초대 토큰: 계정마다 살아 있는 것은 하나(새로 만들면 앞 것을 지움) · 한 번만 · INVITE_HOURS 시간. 목은 토큰 글 그대로를 표에 둔다(백엔드는 해시만)
//    만료는 **실제 시계**(Date.now)로 잰다 — 백엔드는 시험 시계(검토 모드에서 옮길 수 있음)라, 시계를 옮기면 백엔드만 만료된다. 72시간 만료는 판정 표가 재지 않고 백엔드 시험(시계)이 잰다(W6 재검토 AR-06)
//  - 라우트 핸들러와 서버 화면이 같은 표를 보도록 globalThis에 둔다. 목 리셋이면 처음으로
import { randomBytes } from "node:crypto"

import { guardBackendMode } from "@/lib/mock/guard"
import type { Admin, AdminRole, AdminStatus, Me } from "@/lib/api/types"
import { INVITE_HOURS } from "@/lib/platform"

export type Account = Admin & {
  /** 검토 모드에서만 맞춰 볼 견본 비밀번호(없으면 로그인할 수 없다) */
  password: string | null
}

/** 견본 계정 — 검토 막대(로그인 쪽)에 보인다 */
export const SAMPLE_LOGINS = [
  { email: "admin@example.com", password: "admin1234", role: "super_admin" },
  { email: "operator@example.com", password: "operator1234", role: "operator" },
] as const satisfies readonly {
  email: string
  password: string
  role: AdminRole
}[]

const at = (d: string, hm = "09:00") => `${d}T${hm}:00+09:00`

type Seed = [
  name: string,
  email: string,
  role: AdminRole,
  status: AdminStatus,
  lastLogin: string | null,
  created: string,
]
const SEEDS: Seed[] = [
  [
    "김하늘",
    "admin@example.com",
    "super_admin",
    "active",
    at("2026-10-20", "08:52"),
    at("2025-03-02"),
  ],
  [
    "박서준",
    "operator@example.com",
    "operator",
    "active",
    at("2026-10-20", "09:14"),
    at("2025-03-02"),
  ],
  [
    "최민서",
    "minseo@example.com",
    "super_admin",
    "active",
    at("2026-10-17", "17:40"),
    at("2025-04-11"),
  ],
  [
    "이도윤",
    "doyun@example.com",
    "operator",
    "active",
    at("2026-10-19", "13:05"),
    at("2025-05-20"),
  ],
  [
    "정유나",
    "yuna@example.com",
    "operator",
    "invited",
    null,
    at("2026-10-14", "10:30"),
  ],
  [
    "한지우",
    "jiwoo@example.com",
    "operator",
    "disabled",
    at("2026-08-29", "18:21"),
    at("2025-06-03"),
  ],
  [
    "윤서아",
    "seoa@example.com",
    "operator",
    "active",
    at("2026-10-18", "11:47"),
    at("2025-07-15"),
  ],
  [
    "장도현",
    "dohyeon@example.com",
    "operator",
    "active",
    at("2026-10-16", "15:02"),
    at("2025-08-01"),
  ],
  [
    "임하린",
    "harin@example.com",
    "operator",
    "active",
    at("2026-10-20", "10:26"),
    at("2025-09-09"),
  ],
  [
    "강민재",
    "minjae@example.com",
    "operator",
    "active",
    at("2026-10-11", "09:33"),
    at("2025-11-24"),
  ],
  [
    "송지아",
    "jia@example.com",
    "operator",
    "invited",
    null,
    at("2026-10-19", "16:12"),
  ],
  [
    "배준호",
    "junho@example.com",
    "operator",
    "active",
    at("2026-10-15", "14:58"),
    at("2026-01-05"),
  ],
  [
    "조은비",
    "eunbi@example.com",
    "operator",
    "disabled",
    at("2026-07-30", "09:11"),
    at("2026-02-17"),
  ],
  [
    "신우진",
    "woojin@example.com",
    "operator",
    "active",
    at("2026-10-20", "07:59"),
    at("2026-04-28"),
  ],
]

function build(): Account[] {
  return SEEDS.map(
    ([name, email, role, status, lastLoginAt, createdAt], i) => ({
      id: `U-${1001 + i}`,
      name,
      email,
      role,
      status,
      lastLoginAt,
      createdAt,
      password: SAMPLE_LOGINS.find((s) => s.email === email)?.password ?? null,
    })
  )
}

/** 초대 토큰 — 한 번 쓰면 used(그 뒤 TOKEN_USED) */
type Invite = { accountId: string; expiresAt: number; used: boolean }
type State = {
  accounts: Map<string, Account>
  seq: number
  invites: Map<string, Invite>
}
const g = globalThis as unknown as { __adminMockAccounts?: State }

export function accounts(): State {
  guardBackendMode("accounts")
  g.__adminMockAccounts ??= (() => {
    const list = build()
    return {
      accounts: new Map(list.map((a) => [a.id, a])),
      seq: list.length + 1,
      invites: new Map(),
    }
  })()
  return g.__adminMockAccounts
}

export function resetAccounts() {
  g.__adminMockAccounts = undefined
}

export const byEmail = (email: string) =>
  [...accounts().accounts.values()].find(
    (a) => a.email === email.trim().toLowerCase()
  )
export const byId = (id: string) => accounts().accounts.get(id)

export const toMe = ({ id, name, email, role }: Account): Me => ({
  id,
  name,
  email,
  role,
  // 비밀번호 다시 확인 창(1.11.0 · 고침 26) — 세션마다라 계정에는 없다(세션을 아는 쪽이 채운다)
  reauthUntil: null,
})
/** 계정 → 계약 Admin(비밀번호를 빼고) */
export const toAdmin = (a: Account): Admin => ({
  id: a.id,
  name: a.name,
  email: a.email,
  role: a.role,
  status: a.status,
  lastLoginAt: a.lastLoginAt,
  createdAt: a.createdAt,
})

/** 새 초대 토큰 — 그 계정의 앞 토큰은 모두 지운다(다시 보내기 · 앞서 보낸 링크는 TOKEN_EXPIRED) */
export function issueInvite(accountId: string): string {
  dropInvites(accountId)
  const token = randomBytes(24).toString("base64url")
  accounts().invites.set(token, {
    accountId,
    expiresAt: Date.now() + INVITE_HOURS * 3600_000,
    used: false,
  })
  return token
}

/** 그 계정의 토큰을 모두 지운다(비활성화 · 다시 보내기). keep은 남길 토큰(방금 쓴 것 — TOKEN_USED로 답하려고) */
export function dropInvites(accountId: string, keep?: string) {
  for (const [token, v] of accounts().invites)
    if (v.accountId === accountId && token !== keep)
      accounts().invites.delete(token)
}

export const findInvite = (token: string) => accounts().invites.get(token)
