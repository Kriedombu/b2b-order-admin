// 기간 고르기 — 「오늘 · 최근 7일 · 최근 30일」 ↔ 주소의 from · to(YYYY-MM-DD · 한국 시간 · 둘 다 포함). 감사 기록 툴바가 쓴다(서버 · 브라우저)
import { common } from "@/lib/copy/common"

const TZ_MS = 9 * 3600_000
const DAY = 86_400_000

/** 한국 시간 오늘(또는 now에서 days일 전) — YYYY-MM-DD */
export function kstDay(daysAgo = 0, now = Date.now()) {
  return new Date(now + TZ_MS - daysAgo * DAY).toISOString().slice(0, 10)
}

export const PERIODS = [
  { id: "1", label: common.period.today },
  { id: "7", label: common.period.last7 },
  { id: "30", label: common.period.last30 },
] as const

/** 고른 기간 → { from, to } */
export function periodRange(id: string, now = Date.now()) {
  const n = Number(id)
  return { from: kstDay(n - 1, now), to: kstDay(0, now) }
}

/** 주소의 from · to가 어느 기간과 같은가(아니면 undefined — 손으로 고친 날짜) */
export function periodOf(from?: string, to?: string, now = Date.now()) {
  return PERIODS.find((p) => {
    const r = periodRange(p.id, now)
    return r.from === from && r.to === to
  })?.id
}

// ── 통계 기간(1.10.0 · 13-① · 결정 ⑪) — 단위마다 미리 정한 기간 + 직접 입력 · 칸 수 상한 일 92 · 주 53 · 월 36 ──
type Unit = "day" | "week" | "month"
const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
const addMonths = (d: string, n: number) => {
  const [y, m] = d.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10)
}
/** 단위마다 미리 정한 기간 — 첫 것이 기본 창(주소에 from · to 없음) */
export const STATS_PERIODS: Record<Unit, { id: string; label: string }[]> = {
  day: [
    { id: "14", label: common.period.stats.day14 },
    { id: "30", label: common.period.last30 },
    { id: "90", label: common.period.stats.day90 },
  ],
  week: [
    { id: "12", label: common.period.stats.week12 },
    { id: "26", label: common.period.stats.week26 },
    { id: "52", label: common.period.stats.week52 },
  ],
  month: [
    { id: "12", label: common.period.stats.month12 },
    { id: "24", label: common.period.stats.month24 },
    { id: "36", label: common.period.stats.month36 },
  ],
}
export const STATS_CUSTOM = "custom"
/** 칸 수 상한(계약 adminGetStats · 백엔드 MAX_BUCKETS와 같은 값) */
export const STATS_MAX = { day: 92, week: 53, month: 36 } as const
const STATS_MAX_TEXT = common.period.max

/** 미리 정한 기간 → { from, to } — 일 n일 · 주 이번 주 월요일부터 n주 · 달 이번 달 1일부터 n달 */
export function statsRange(unit: Unit, n: number, now = Date.now()) {
  const to = kstDay(0, now)
  if (unit === "day") return { from: kstDay(n - 1, now), to }
  if (unit === "week") {
    const dow = new Date(`${to}T00:00:00Z`).getUTCDay()
    return { from: addDays(to, -((dow + 6) % 7) - 7 * (n - 1)), to }
  }
  return { from: addMonths(`${to.slice(0, 7)}-01`, -(n - 1)), to }
}

/** 주소의 from · to가 어느 미리 정한 기간인가 — 없으면 기본(첫 것) · 손으로 고른 날짜면 STATS_CUSTOM */
export function statsPeriodOf(
  unit: Unit,
  from?: string | null,
  to?: string | null,
  now = Date.now()
) {
  if (!from && !to) return STATS_PERIODS[unit][0].id
  return (
    STATS_PERIODS[unit].find((p) => {
      const r = statsRange(unit, Number(p.id), now)
      return r.from === from && r.to === to
    })?.id ?? STATS_CUSTOM
  )
}

/** 직접 입력한 기간 판정 — 틀리면 글(서버 400과 같은 규칙) */
export function statsRangeProblem(
  unit: Unit,
  from: string,
  to: string,
  now = Date.now()
): string | null {
  if (!from || !to) return common.period.needBoth
  if (from > to) return common.period.reversed
  if (to > kstDay(0, now)) return common.period.future
  let n = 0
  if (unit === "day") n = (Date.parse(to) - Date.parse(from)) / DAY + 1
  else
    for (let s = from; s <= to && n <= STATS_MAX[unit]; n++) {
      const dow = new Date(`${s}T00:00:00Z`).getUTCDay()
      const e =
        unit === "week"
          ? addDays(s, 6 - ((dow + 6) % 7))
          : addDays(addMonths(`${s.slice(0, 7)}-01`, 1), -1)
      s = addDays(e, 1)
    }
  return n > STATS_MAX[unit]
    ? common.period.tooLong(STATS_MAX_TEXT[unit])
    : null
}
