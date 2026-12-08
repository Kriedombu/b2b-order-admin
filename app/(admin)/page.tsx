// 첫 화면 — 대시보드(R05 · R36 · MA21 · MA14). 연결층 getDashboard로 읽는다(서버 컴포넌트).
//  - 처리할 일: 가입 대기 · 견적 요청 · 무통장 입금 대기 · 송장 대기 · 취소 요청 · 반품 요청 · 답변 대기 문의 — 칸 전체가 그 조건의 목록 링크(숫자 타일)
//    할 일이 있으면 주의 색 배지, 없으면 회색 · 모두 0이면 「모두 처리했습니다」
//  - 매출: 오늘 · 이번 달 — 결제 합계 · 환불(처리한 날) · 순매출 · 결제 건수(결제일 기준 · 부가세 포함 — MA14). 기간별 통계 · 차트는 통계 화면(M11)
//  - 검토 상태(?state=): empty(처리할 일 0) · loading · error
import { Card } from "@heroui/react"
import { CircleCheck } from "lucide-react"

import { PageHead } from "@/components/kit/page-head"
import { Panel } from "@/components/kit/panel"
import { StatTiles } from "@/components/kit/stat-tiles"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { DASHBOARD_STATES } from "@/lib/admin"
import { getDashboard } from "@/lib/api/server-biz"
import type { SalesFigure } from "@/lib/api/types"
import { TODO_LABEL } from "@/lib/b2b"
import { formatNumber, formatWon } from "@/lib/format"
import { dashboard } from "@/lib/copy/dashboard"

export const metadata = { title: dashboard.title }

// id는 글이 아니라 고정 이름으로(W8 N12 — 「sales-이번 달」은 빈칸 때문에 aria-labelledby가 id 둘로 읽혔다)
function Sales({
  id,
  title,
  f,
}: {
  id: string
  title: string
  f: SalesFigure
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h3 id={id} className="text-sm font-semibold text-muted">
        {title}
      </h3>
      <p className="text-[30px] leading-[38px] font-bold tabular-nums">
        {formatWon(f.net)}
        <span className="ms-1 text-sm font-normal text-muted">
          {dashboard.sales.net}
        </span>
      </p>
      <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm tabular-nums">
        <dt className="text-muted">{dashboard.sales.paid}</dt>
        <dd>
          {formatWon(f.paid)}{" "}
          <span className="text-muted">
            {dashboard.sales.count(formatNumber(f.count))}
          </span>
        </dd>
        <dt className="text-muted">{dashboard.sales.refunded}</dt>
        <dd>
          {f.refunded ? `− ${formatWon(f.refunded)}` : dashboard.sales.zero}
        </dd>
      </dl>
    </section>
  )
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(DASHBOARD_STATES, (await searchParams).state)
  const head = (
    <PageHead title={dashboard.title} description={dashboard.description} />
  )
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        {head}
        <Card
          role="region"
          aria-busy="true"
          aria-label={dashboard.todo.loading}
        >
          <div className="h-[220px] animate-pulse rounded-(--radius) bg-surface-secondary" />
        </Card>
      </div>
    )
  const r = await getDashboard(st)
  if (!r.ok)
    return (
      <div className="flex flex-col gap-5">
        {head}
        <Card role="region" aria-label={dashboard.todo.title}>
          <CardProblem problem={r.problem} />
        </Card>
      </div>
    )
  const d = r.data
  const left = d.todo.reduce((n, t) => n + t.count, 0)
  return (
    <div className="flex flex-col gap-5">
      {head}
      <section aria-labelledby="todo-head" className="flex flex-col gap-3">
        <h2 id="todo-head" className="text-base font-semibold">
          {dashboard.todo.title}
          <span className="ms-2 text-sm font-normal text-muted tabular-nums">
            {left
              ? dashboard.todo.count(formatNumber(left))
              : dashboard.todo.none}
          </span>
        </h2>
        {left === 0 && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-(--radius) bg-success-soft px-4 py-3 text-sm font-medium text-success-soft-foreground"
          >
            <CircleCheck aria-hidden className="size-4" />
            {dashboard.todo.allDone}
          </p>
        )}
        <StatTiles
          label={dashboard.todo.title}
          tiles={d.todo.map((t) => ({
            id: t.key,
            label: TODO_LABEL[t.key].label,
            count: t.count,
            href: t.href,
            tone: t.count ? "warning" : "default",
          }))}
        />
      </section>
      <Panel title={dashboard.sales.title} titleId="sales-head">
        <div className="grid gap-6 sm:grid-cols-2">
          <Sales
            id="sales-today"
            title={dashboard.sales.today}
            f={d.sales.today}
          />
          <Sales
            id="sales-month"
            title={dashboard.sales.month}
            f={d.sales.month}
          />
        </div>
        <p className="mt-3 text-xs text-muted">{dashboard.sales.note}</p>
      </Panel>
    </div>
  )
}
