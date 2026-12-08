// 목 감사 기록 — 쌓기(record)와 처음 기록(플랫폼 — 업무와 무관). 고치기 · 지우기는 없다(읽기만 — 계약 listAudit).
// 세션(로그인 · 실패 · 로그아웃) · 관리자 계정 · 내 계정 연산과 업무 목(화면 단위마다 — lib/mock/store.ts)이 record를 부른다.
//  - 최근 것이 앞(시각 내림차순 · 같은 시각은 id 내림차순)
//  - 조회(*.view)는 같은 사람이 같은 대상을 VIEW_DEDUPE_MS 안에 다시 열면 한 줄로 친다 — 쪽 제목(generateMetadata)과 본문이 같은 상세를
//    두 번 읽고, 저장 뒤 새로 그리기도 다시 읽어서 한 번 연 것이 여러 줄로 쌓이지 않게(목의 흉내 — 실제 백엔드는 요청마다 남겨도 된다)
//  - 처음 기록은 견본 계정의 로그인 · 로그아웃 · 실패 · 계정 일로 결정적으로 만든다(2026-09-21 ~ 2026-10-20 — 업무 행동은 화면 단위마다 더한다). 목 리셋이면 처음으로
import { guardBackendMode } from "@/lib/mock/guard"
import type { AuditAction, AuditEntry } from "@/lib/api/types"

export const VIEW_DEDUPE_MS = 30 * 60_000 // 30분(6차 #28 · 백엔드 src/admin/http.ts VIEW_DEDUPE_MS와 같다 · 전 10초)

type State = { entries: AuditEntry[]; seq: number }
const g = globalThis as unknown as { __adminMockAudit?: State }

function rng(seed: number) {
  let s = seed >>> 0
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32
}

const id = (n: number) => `L-${String(n).padStart(6, "0")}`
const kst = (t: number) =>
  new Date(t + 9 * 3600_000).toISOString().slice(0, 19) + "+09:00"

type Actor = { name: string; email: string }
const SEED_ACTORS: Actor[] = [
  { name: "김하늘", email: "admin@example.com" },
  { name: "박서준", email: "operator@example.com" },
  { name: "이도윤", email: "doyun@example.com" },
  { name: "윤서아", email: "seoa@example.com" },
  { name: "임하린", email: "harin@example.com" },
  { name: "신우진", email: "woojin@example.com" },
]

/** 처음 기록 — 로그인 · 로그아웃이 대부분, 계정 일 몇 줄(초대 · 비활성화 · 역할) · 로그인 실패 몇 줄 */
function seed(): AuditEntry[] {
  const r = rng(20261020)
  const start = Date.UTC(2026, 8, 21, 0) - 9 * 3600_000 // 2026-09-21 00:00 KST
  const out: Omit<AuditEntry, "id">[] = []
  for (let i = 0; i < 96; i++) {
    const actor = SEED_ACTORS[Math.floor(r() * SEED_ACTORS.length)]
    // 일하는 시간(8시 ~ 19시)에만
    const t =
      start +
      Math.floor(r() * 30) * 86_400_000 +
      (8 + Math.floor(r() * 11)) * 3600_000 +
      Math.floor(r() * 3600_000)
    const roll = r()
    if (roll < 0.55)
      out.push({
        at: kst(t),
        actor,
        action: "session.login",
        target: null,
        summary: "로그인",
      })
    else if (roll < 0.9)
      out.push({
        at: kst(t),
        actor,
        action: "session.logout",
        target: null,
        summary: "로그아웃",
      })
    else
      out.push({
        at: kst(t),
        actor: { name: actor.name, email: actor.email },
        action: "session.login_failed",
        target: null,
        summary: "비밀번호가 맞지 않음",
      })
  }
  const admin = SEED_ACTORS[0]
  const fixed: Omit<AuditEntry, "id">[] = [
    {
      at: at("2026-10-14", "10:30"),
      actor: admin,
      action: "admin.invite",
      target: { type: "admin", id: "U-1005", label: "정유나" },
      summary: "운영자로 초대함",
    },
    {
      at: at("2026-10-19", "16:12"),
      actor: admin,
      action: "admin.invite",
      target: { type: "admin", id: "U-1011", label: "송지아" },
      summary: "운영자로 초대함",
    },
    {
      at: at("2026-09-30", "18:05"),
      actor: admin,
      action: "admin.disable",
      target: { type: "admin", id: "U-1013", label: "조은비" },
      summary: "비활성화함(로그인 막음 · 세션 끝냄)",
    },
    {
      at: at("2026-10-02", "11:20"),
      actor: admin,
      action: "admin.role",
      target: { type: "admin", id: "U-1003", label: "최민서" },
      summary: "역할을 「운영자」에서 「최고 관리자」로 바꿈",
    },
    {
      at: at("2026-10-08", "09:41"),
      actor: { name: "(알 수 없음)", email: "unknown@example.com" },
      action: "session.login_failed",
      target: null,
      summary: "없는 아이디",
    },
  ]
  return [...out, ...fixed]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map((e, i) => ({ ...e, id: id(i + 1) }))
    .reverse()
}
function at(d: string, hm: string) {
  return `${d}T${hm}:00+09:00`
}

export function audit(): State {
  guardBackendMode("audit")
  g.__adminMockAudit ??= (() => {
    const entries = seed()
    return { entries, seq: entries.length + 1 }
  })()
  return g.__adminMockAudit
}

export function resetAudit() {
  g.__adminMockAudit = undefined
}

/** 한 줄 쌓기 — 맨 앞에. 조회는 같은 사람 · 같은 대상이 VIEW_DEDUPE_MS 안이면 건너뛴다 */
export function record(
  actor: Actor,
  action: AuditAction,
  target: AuditEntry["target"],
  summary: string
) {
  const s = audit()
  const now = Date.now()
  if (action.endsWith(".view")) {
    const last = s.entries.find(
      (e) =>
        e.action === action &&
        e.actor.email === actor.email &&
        e.target?.id === target?.id
    )
    if (last && now - Date.parse(last.at) < VIEW_DEDUPE_MS) return
  }
  s.entries.unshift({
    id: id(s.seq++),
    at: kst(now),
    actor: { name: actor.name, email: actor.email },
    action,
    target,
    summary,
  })
}
