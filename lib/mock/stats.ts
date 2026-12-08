// 목 통계(M11 · R36 · MA14) — 계약 adminGetStats
//  - 창: day 최근 14일 · week 최근 12주(월요일 시작) · month 최근 12개월(그달 1일 시작) — 한국 날짜
//  - 매출은 결제일 기준(paidAt — 무통장 입금 확인일 · 카드 결제 승인일 · 부가세 포함) · 환불은 처리한 날(refundedAt) · 순매출 = 결제 − 환불.
//    주문 수는 주문일 기준(취소 포함 — 들어온 주문). 대시보드(lib/mock/dashboard.ts)와 같은 기준
//  - 거래처별 구매는 창 전체 — 주문 수 · 결제 합계 · 순매출 · 정렬
//  - 검토 상태: empty(창에 주문 0) · error
//  - 1.10.0(13-① · 13-② · 결정 ⑪ · ⑫): from · to(둘 다 · 한국 날짜 · 둘 다 포함)로 창을 고른다 — 칸은 단위 경계(주 월요일 · 달 1일)로 나누고
//    첫 칸은 from에서 · 끝 칸은 to에서 자른다 · 칸 수 최대 일 92 · 주 53 · 월 36. 내려받기(CSV — 구간 줄 + 거래처별 표 · 운영자도 · 감사 excel.stats).
//    판정 · 글은 백엔드 src/admin/overview.ts(windowOf · exportStats)와 같게
import type { AdminStats, SalesFigure } from "@/lib/api/types"
import { isStatsSort, isStatsUnit, STATS_UNIT_LABEL } from "@/lib/b2b"
import { toCsv } from "@/lib/csv"

import { record } from "./audit"
import { badRequest, failure, type BizState } from "./biz"
import { ok, okFile, type MockResponse } from "./http"
import { enter } from "./session"
import { state } from "./store"

const KST = 9 * 3_600_000
const DAY = 86_400_000
/** 시각 → 한국 날짜 YYYY-MM-DD */
const kstDay = (ms: number) => new Date(ms + KST).toISOString().slice(0, 10)
/** 날짜 + n일 */
const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
/** 날짜 + n달(1일 기준) */
const addMonths = (d: string, n: number) => {
  const [y, m] = d.split("-").map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  return t.toISOString().slice(0, 10)
}

/** 창의 칸들 — [첫날, 끝날](오래된 것부터 · 마지막 칸 끝날은 오늘) */
function buckets(unit: AdminStats["unit"], today: string): [string, string][] {
  const out: [string, string][] = []
  if (unit === "day")
    for (let i = 13; i >= 0; i--) {
      const d = addDays(today, -i)
      out.push([d, d])
    }
  else if (unit === "week") {
    // 이번 주 월요일(일요일 = 0)
    const dow = new Date(`${today}T00:00:00Z`).getUTCDay()
    const monday = addDays(today, -((dow + 6) % 7))
    for (let i = 11; i >= 0; i--) {
      const s = addDays(monday, -7 * i)
      const e = addDays(s, 6)
      out.push([s, e > today ? today : e])
    }
  } else {
    const first = `${today.slice(0, 7)}-01`
    for (let i = 11; i >= 0; i--) {
      const s = addMonths(first, -i)
      const e = addDays(addMonths(s, 1), -1)
      out.push([s, e > today ? today : e])
    }
  }
  return out
}

/** 칸 수 상한(1.10.0 · 결정 ⑪ — 일 92일 · 주 1년 · 월 3년) */
export const STATS_MAX_BUCKETS = { day: 92, week: 53, month: 36 } as const
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const TOO_LONG = {
  day: "일 단위는 92일",
  week: "주 단위는 53주",
  month: "월 단위는 36개월",
} as const

/** 고른 창의 칸들 — 단위 경계(주 월요일 · 달 1일)로 나누고 첫 칸은 from에서, 끝 칸은 to에서 자른다 */
function rangeBuckets(
  unit: AdminStats["unit"],
  from: string,
  to: string
): [string, string][] {
  const out: [string, string][] = []
  if (unit === "day") {
    for (let d = from; d <= to; d = addDays(d, 1)) out.push([d, d])
    return out
  }
  let s = from
  while (s <= to) {
    let e: string
    if (unit === "week") {
      const dow = new Date(`${s}T00:00:00Z`).getUTCDay()
      e = addDays(s, 6 - ((dow + 6) % 7))
    } else e = addDays(addMonths(`${s.slice(0, 7)}-01`, 1), -1)
    out.push([s, e > to ? to : e])
    s = addDays(e, 1)
  }
  return out
}

/** 단위 · 창 판정 — 틀리면 400 글 */
function windowOf(
  unit: AdminStats["unit"],
  today: string,
  from: string | undefined,
  to: string | undefined
): [string, string][] | string {
  if (from === undefined && to === undefined) return buckets(unit, today)
  if (from === undefined || to === undefined)
    return "기간(from · to)은 둘 다 보내거나 둘 다 빼 주십시오."
  if (
    !DAY_RE.test(from) ||
    !DAY_RE.test(to) ||
    Number.isNaN(Date.parse(from)) ||
    Number.isNaN(Date.parse(to))
  )
    return "기간(from · to)은 YYYY-MM-DD입니다."
  if (from > to) return "기간 첫날(from)이 끝날(to)보다 늦습니다."
  if (to > today) return "기간 끝날(to)은 오늘까지입니다."
  const days = (Date.parse(to) - Date.parse(from)) / DAY + 1
  const long = `기간이 너무 깁니다 — ${TOO_LONG[unit]}까지입니다.`
  if (days > 3 * 366 + 31) return long
  const bs = rangeBuckets(unit, from, to)
  if (bs.length > STATS_MAX_BUCKETS[unit]) return long
  return bs
}

type StatsQuery = { unit?: string; sort?: string; from?: string; to?: string }

/** GET /admin/stats */
export function getStats(
  cookie: string | undefined,
  query: StatsQuery,
  st?: BizState
): MockResponse<AdminStats> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { unit = "day", sort = "-net" } = query
  if (!isStatsUnit(unit))
    return badRequest("단위(unit)는 day · week · month 가운데 하나입니다.")
  if (!isStatsSort(sort))
    return badRequest(
      "정렬(sort)은 -net · -orders · companyName 가운데 하나입니다."
    )
  const bs = windowOf(unit, kstDay(Date.now()), query.from, query.to)
  if (typeof bs === "string") return badRequest(bs)
  const from = bs[0][0]
  const today = bs[bs.length - 1][1]
  const s = state()
  const orders = st === "empty" ? [] : s.orders
  const day = (iso: string | null) => (iso ? kstDay(Date.parse(iso)) : null)
  const inRange = (d: string | null, a: string, b: string) =>
    d !== null && d >= a && d <= b

  const figure = (a: string, b: string) => {
    const paidRows = orders.filter((o) => inRange(day(o.payment.paidAt), a, b))
    const paid = paidRows.reduce((n, o) => n + o.totals.total, 0)
    const refunded = orders
      .filter((o) => inRange(day(o.payment.refundedAt), a, b))
      .reduce((n, o) => n + o.totals.total, 0)
    return {
      paid,
      refunded,
      net: paid - refunded,
      count: paidRows.length,
      orders: orders.filter((o) => inRange(day(o.placedAt), a, b)).length,
    }
  }
  const series = bs.map(([a, b]) => {
    const f = figure(a, b)
    return {
      start: a,
      end: b,
      paid: f.paid,
      refunded: f.refunded,
      net: f.net,
      orders: f.orders,
    }
  })
  const all = figure(from, today)
  const totals: SalesFigure = {
    paid: all.paid,
    refunded: all.refunded,
    net: all.net,
    count: all.count,
  }

  const byAccount = new Map<
    string,
    { orders: number; paid: number; refunded: number }
  >()
  const acc = (id: string) => {
    const v = byAccount.get(id) ?? { orders: 0, paid: 0, refunded: 0 }
    byAccount.set(id, v)
    return v
  }
  for (const o of orders) {
    if (inRange(day(o.placedAt), from, today)) acc(o.accountId).orders++
    if (inRange(day(o.payment.paidAt), from, today))
      acc(o.accountId).paid += o.totals.total
    if (inRange(day(o.payment.refundedAt), from, today))
      acc(o.accountId).refunded += o.totals.total
  }
  const accounts = [...byAccount].map(([id, v]) => ({
    accountId: id,
    companyName: s.accounts.find((a) => a.id === id)?.company.name ?? id,
    orders: v.orders,
    paid: v.paid,
    net: v.paid - v.refunded,
  }))
  accounts.sort((a, b) =>
    sort === "companyName"
      ? a.companyName.localeCompare(b.companyName, "ko")
      : sort === "-orders"
        ? b.orders - a.orders || b.net - a.net
        : b.net - a.net || b.orders - a.orders
  )
  return ok({
    unit,
    from,
    to: today,
    series,
    totals,
    orders: all.orders,
    accounts,
  })
}

/** GET /admin/stats/export — 같은 매개변수 · 같은 계산 · CSV(구간 줄 + 빈 줄 + 거래처별 표) · 운영자도 · 감사 excel.stats(단위 · 기간) */
export function exportStats(
  cookie: string | undefined,
  query: StatsQuery
): MockResponse<string> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  const r = getStats(cookie, query)
  if (!r.ok) return r as MockResponse<never>
  const b = r.body
  record(
    e.me,
    "excel.stats",
    { type: "stats", id: "export", label: "통계 내려받기" },
    `통계를 내려받음 — ${STATS_UNIT_LABEL[b.unit].label} · ${b.from} ~ ${b.to}`
  )
  return okFile(
    toCsv([
      ["구간 시작", "구간 끝", "결제", "환불", "순매출", "주문 수"],
      ...b.series.map((x) => [
        x.start,
        x.end,
        x.paid,
        x.refunded,
        x.net,
        x.orders,
      ]),
      [],
      ["거래처", "주문 수", "결제", "순매출"],
      ...b.accounts.map((a) => [a.companyName, a.orders, a.paid, a.net]),
    ]),
    // 파일 이름에 단위 · 실제로 쓴 기간(6차 고침 24 · 백엔드와 같다 — 통계-일-2026-10-15_2026-11-14.csv)
    `${STATS_UNIT_LABEL[b.unit].label}-${b.from.slice(0, 10)}_${b.to.slice(0, 10)}`
  )
}
