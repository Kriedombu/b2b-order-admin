// 통계(M11 · R36 · MA14) — 단위(일 · 주 · 월)마다 정한 창의 매출 · 주문 수 · 거래처별 구매.
// 서버 컴포넌트: 주소 쿼리(unit · sort — API 쿼리와 같은 이름)를 걸러 연결층 getStats로 읽는다. 차트 · 표는 _components/stats-view.tsx
// 매출 기준은 대시보드와 같다(결제일 기준 · 환불은 처리한 날 · 순매출). 검토 상태(?state=): empty(창에 주문 0) · loading · error
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { STATS_STATES } from "@/lib/admin"
import { getStats } from "@/lib/api/server-biz"
import { isStatsSort, isStatsUnit, STATS_SORT_DEFAULT } from "@/lib/b2b"
import { stats } from "@/lib/copy/stats"

import { StatsView } from "./_components/stats-view"

export const metadata = { title: stats.page.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(STATS_STATES, sp.state)
  const unit = one(sp.unit)
  const sort = one(sp.sort)
  const query = {
    unit: isStatsUnit(unit) ? unit : "day",
    sort: isStatsSort(sort) ? sort : STATS_SORT_DEFAULT,
    // 고른 기간(1.10.0 · 13-① — 둘 다 · 한국 날짜) — 틀리면 서버가 400(카드 안 글)
    from: one(sp.from),
    to: one(sp.to),
  } as const
  const head = (
    <PageHead title={stats.page.title} description={stats.page.description} />
  )
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        {head}
        <Card role="region" aria-busy="true" aria-label={stats.page.loading}>
          <div className="h-[360px] animate-pulse rounded-(--radius) bg-surface-secondary" />
        </Card>
      </div>
    )
  const r = await getStats(query, st)
  return (
    <div className="flex flex-col gap-5">
      {head}
      {r.ok ? (
        <StatsView data={r.data} sort={query.sort} />
      ) : (
        <Card role="region" aria-label={stats.page.title}>
          <CardProblem problem={r.problem} />
        </Card>
      )}
    </div>
  )
}
