"use client"

// 통계(브라우저 쪽) — 단위 고르기(일 · 주 · 월 — 링크 · 지금 고른 것 aria-current) → 창 전체 요약(결제 · 환불 · 순매출 · 주문 수) → 차트 둘(결제 합계 · 주문 수 — 인라인 SVG ·
// 글 요약 · 키보드로 값 읽기) → 거래처별 구매 표(정렬 — 주소에 남음). 창에 주문이 없으면 빈 상태
import { useState, type FormEvent } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { Button, Card } from "@heroui/react"
import { ChartNoAxesColumn, Download } from "lucide-react"

import { DownloadLink } from "@/components/kit/button-link"
import { DateInput, Ko } from "@/components/kit/form-fields"
import { ChartFrame } from "@/components/kit/charts/frame"
import { SvgBars } from "@/components/kit/charts/svg"
import {
  CellLink,
  DataTable,
  EmptyBlock,
  type Column,
  type TableSort,
} from "@/components/kit/data-table"
import { useListNav } from "@/components/kit/list-nav"
import { FilterPick, Toolbar, ToolbarSearch } from "@/components/kit/toolbar"
import { Panel } from "@/components/kit/panel"
import type { AdminStats, StatsAccountSort } from "@/lib/api/types"
import {
  josa,
  STATS_SORT_DEFAULT,
  STATS_UNIT_LABEL,
  STATS_UNITS,
} from "@/lib/b2b"
import { b2b } from "@/lib/copy/b2b"
import { stats } from "@/lib/copy/stats"
import { formatNumber, formatWon } from "@/lib/format"
import {
  kstDay,
  STATS_CUSTOM,
  STATS_PERIODS,
  statsPeriodOf,
  statsRange,
  statsRangeProblem,
} from "@/lib/period"
import { cn } from "@/lib/utils"

type Row = AdminStats["accounts"][number] & { id: string }
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`
/** 칸 이름 — 축(짧게) · 툴팁(길게) */
function labelOf(unit: AdminStats["unit"], start: string, end: string) {
  if (unit === "day") return { label: md(start), range: start }
  if (unit === "week") return { label: md(start), range: `${start} ~ ${end}` }
  return {
    label: stats.format.month(Number(start.slice(5, 7))),
    range: `${start.slice(0, 7)}`,
  }
}
const won = (v: number) => formatWon(v)
const wonAxis = (v: number) =>
  v >= 10_000
    ? stats.format.tenThousand(formatNumber(Math.round(v / 10_000)))
    : formatNumber(v)

const COLUMNS: Column<Row>[] = [
  {
    id: "companyName",
    label: stats.terms.company,
    rowHeader: true,
    sortable: true,
    cell: (r) => (
      <CellLink href={`/accounts/${r.accountId}`}>{r.companyName}</CellLink>
    ),
  },
  {
    id: "orders",
    label: stats.columns.orders,
    numeric: true,
    sortable: true,
    cell: (r) => stats.format.count(formatNumber(r.orders)),
  },
  {
    id: "paid",
    label: stats.terms.paidTotal,
    numeric: true,
    cell: (r) => formatWon(r.paid),
  },
  {
    id: "net",
    label: stats.terms.net,
    numeric: true,
    sortable: true,
    cell: (r) => <span className="font-semibold">{formatWon(r.net)}</span>,
  },
]
const toSort = (s: StatsAccountSort): TableSort =>
  s === "companyName"
    ? { column: "companyName", direction: "ascending" }
    : { column: s.slice(1), direction: "descending" }
/** 표 머리를 누르면 — 상호는 오름차순만 · 숫자는 내림차순만(큰 것부터가 쓸모 있는 쪽) */
const fromSort = (t: TableSort): StatsAccountSort =>
  t.column === "companyName"
    ? "companyName"
    : t.column === "orders"
      ? "-orders"
      : "-net"

export function StatsView({
  data: d,
  sort,
}: {
  data: AdminStats
  sort: StatsAccountSort
}) {
  const nav = useListNav({ sortDefault: STATS_SORT_DEFAULT })
  // 거래처 검색(W8 R28) — 받은 줄을 화면에서 거른다(계약에 검색 칸 없음) · 주소 q에 남음 · 띄어쓰기 · 하이픈 · 대소문자는 보지 않음
  const q = nav.params.get("q")?.trim() || undefined
  const norm = (v: string) => v.replace(/[\s-]/g, "").toLowerCase()
  const accounts = q
    ? d.accounts.filter((a) => norm(a.companyName).includes(norm(q)))
    : d.accounts
  const w = STATS_UNIT_LABEL[d.unit]
  // 고른 기간(1.10.0 · 13-①) — 주소에 from · to가 있으면 그 날짜가 창의 이름
  const pickedFrom = nav.params.get("from")
  const pickedTo = nav.params.get("to")
  const period = statsPeriodOf(d.unit, pickedFrom, pickedTo)
  const windowText =
    pickedFrom || pickedTo
      ? (STATS_PERIODS[d.unit].find((p) => p.id === period)?.label ??
        `${d.from} ~ ${d.to}`)
      : w.window
  const [custom, setCustom] = useState(false)
  const [range, setRange] = useState({ from: d.from, to: d.to })
  const [rangeError, setRangeError] = useState<string | null>(null)
  const applyRange = (ev: FormEvent) => {
    ev.preventDefault()
    const why = statsRangeProblem(d.unit, range.from, range.to)
    setRangeError(why)
    if (why) return
    setCustom(false)
    nav.go({ from: range.from, to: range.to }, { keepPage: true })
  }
  // 내려받기 — 지금 단위 · 기간 · 정렬 그대로(13-② · 운영자도 · 결정 ⑫)
  const exportHref = `/api/admin/stats/export?${new URLSearchParams(
    Object.entries({
      unit: d.unit,
      sort,
      from: pickedFrom ?? "",
      to: pickedTo ?? "",
    }).filter(([, v]) => v)
  ).toString()}`
  const empty = d.orders === 0 && d.totals.paid === 0 && d.totals.refunded === 0
  const points = d.series.map((x) => ({
    ...labelOf(d.unit, x.start, x.end),
    paid: x.paid,
    orders: x.orders,
  }))
  const best = d.series.reduce((m, x) => (x.paid > m.paid ? x : m), d.series[0])

  return (
    <div className="flex flex-col gap-5">
      <nav
        aria-label={stats.nav.label}
        className="flex flex-wrap items-center gap-2"
      >
        {STATS_UNITS.map((u) => (
          <Link
            key={u}
            scroll={false}
            // 단위를 바꾸면 기간을 푼다(일 90일을 월로 그대로 두면 뜻이 달라진다)
            href={nav.hrefWith({
              unit: u === "day" ? null : u,
              from: null,
              to: null,
            })}
            aria-current={u === d.unit ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center rounded-(--radius) border px-3 text-sm font-medium outline-none focus-visible:shadow-[0_0_0_2px_var(--focus)]",
              u === d.unit
                ? "border-accent bg-accent-soft text-accent-soft-foreground"
                : "border-[var(--field-border)] bg-background hover:bg-default"
            )}
          >
            {STATS_UNIT_LABEL[u].label}
            <span className="ms-1 text-xs font-normal text-muted">
              {STATS_UNIT_LABEL[u].window}
            </span>
            <NavPending />
          </Link>
        ))}
        <FilterPick
          label={stats.nav.period}
          value={custom ? STATS_CUSTOM : period}
          options={[
            ...STATS_PERIODS[d.unit],
            { id: STATS_CUSTOM, label: stats.nav.custom },
          ]}
          onChange={(v) => {
            if (!v) return
            if (v === STATS_CUSTOM) {
              setRange({ from: d.from, to: d.to })
              setRangeError(null)
              setCustom(true)
              return
            }
            setCustom(false)
            const first = v === STATS_PERIODS[d.unit][0].id
            nav.go(
              first ? { from: null, to: null } : statsRange(d.unit, Number(v)),
              { keepPage: true }
            )
          }}
        />
        <span className="text-sm text-muted tabular-nums sm:ms-auto">
          {d.from} ~ {d.to}
        </span>
        <DownloadLink href={exportHref} size="sm">
          <Download aria-hidden className="size-4" />
          {stats.nav.download}
        </DownloadLink>
      </nav>
      {custom && (
        <Card className="gap-3">
          <Ko>
            <form
              aria-label={stats.custom.form}
              noValidate
              onSubmit={applyRange}
              onKeyDown={(e) => e.key === "Escape" && setCustom(false)}
              className="flex flex-wrap items-start gap-3"
            >
              <div className="w-44">
                <DateInput
                  id="stats-from"
                  label={stats.custom.from}
                  value={range.from}
                  onChange={(v) => setRange((r) => ({ ...r, from: v }))}
                />
              </div>
              <div className="w-44">
                <DateInput
                  id="stats-to"
                  label={stats.custom.to}
                  value={range.to}
                  onChange={(v) => setRange((r) => ({ ...r, to: v }))}
                  help={stats.custom.toHelp(kstDay())}
                />
              </div>
              <div className="flex gap-2 self-end pb-0.5">
                <Button type="submit" size="sm">
                  {stats.custom.apply}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => setCustom(false)}
                >
                  {stats.custom.close}
                </Button>
              </div>
              <p className="w-full text-sm text-muted">{stats.custom.limits}</p>
              {rangeError && (
                <p role="alert" className="w-full text-sm text-danger">
                  {rangeError}
                </p>
              )}
            </form>
          </Ko>
        </Card>
      )}

      <Card role="region" aria-label={stats.summary.label(windowText)}>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            [
              stats.terms.paidTotal,
              formatWon(d.totals.paid),
              stats.format.count(formatNumber(d.totals.count)),
            ],
            [
              stats.summary.refunded,
              d.totals.refunded
                ? `− ${formatWon(d.totals.refunded)}`
                : stats.summary.refundedZero,
              stats.summary.refundedHint,
            ],
            [stats.terms.net, formatWon(d.totals.net), stats.summary.netHint],
            [
              stats.terms.orderCount,
              stats.format.count(formatNumber(d.orders)),
              stats.summary.ordersHint,
            ],
          ].map(([k, v, hint]) => (
            <div key={k} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="text-xl font-bold tabular-nums">{v}</dd>
              <dd className="text-xs text-muted">{hint}</dd>
            </div>
          ))}
        </dl>
        {/* 환불 기준(1.10.0 · R27 — 결제 목록의 「환불 완료」(무통장만)와 다를 수 있다) */}
        <p className="mt-3 text-sm text-muted">{stats.summary.refundNote}</p>
      </Card>

      {empty ? (
        <Card role="region" aria-label={stats.charts.region}>
          <EmptyBlock
            icon={ChartNoAxesColumn}
            {...stats.charts.empty(windowText)}
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={stats.terms.paidTotal}>
            <ChartFrame
              title={stats.charts.withWindow(
                stats.charts.paidTitle(w.label),
                windowText
              )}
              text={stats.charts.paidText(
                labelOf(d.unit, best.start, best.end).range,
                formatWon(best.paid),
                formatWon(d.totals.paid)
              )}
              descId="chart-paid-desc"
            >
              <SvgBars
                data={points.map((p) => ({
                  label: p.label,
                  range: p.range,
                  value: p.paid,
                }))}
                title={stats.charts.paidTitle(w.label)}
                descId="chart-paid-desc"
                name={stats.terms.paidTotal}
                format={won}
                axis={wonAxis}
              />
            </ChartFrame>
          </Panel>
          <Panel title={stats.terms.orderCount}>
            <ChartFrame
              title={stats.charts.withWindow(
                stats.charts.ordersTitle(w.label),
                windowText
              )}
              text={stats.charts.ordersText(windowText, formatNumber(d.orders))}
              descId="chart-orders-desc"
            >
              <SvgBars
                data={points.map((p) => ({
                  label: p.label,
                  range: p.range,
                  value: p.orders,
                }))}
                title={stats.charts.ordersTitle(w.label)}
                descId="chart-orders-desc"
                name={stats.terms.orderCount}
                format={(v) => stats.format.count(formatNumber(v))}
                integer
              />
            </ChartFrame>
          </Panel>
        </div>
      )}

      <Card role="region" aria-label={stats.terms.byAccount} className="gap-4">
        <Card.Header>
          <Card.Title>{stats.terms.byAccount}</Card.Title>
          <Card.Description>
            {stats.accounts.description(windowText)}
          </Card.Description>
        </Card.Header>
        <Toolbar label={stats.accounts.toolbar}>
          <ToolbarSearch
            label={stats.accounts.search}
            placeholder={stats.accounts.placeholder}
            value={q}
            onSubmit={(v) => nav.go({ q: v }, { keepPage: true })}
            onClear={() => nav.go({ q: null }, { keepPage: true })}
          />
          {q && (
            <p role="status" className="text-sm text-muted tabular-nums">
              {stats.accounts.filtered(
                formatNumber(d.accounts.length),
                formatNumber(accounts.length)
              )}
            </p>
          )}
        </Toolbar>
        <div className="min-w-0">
          <DataTable
            label={stats.terms.byAccount}
            columns={COLUMNS}
            rows={accounts.map((a) => ({ ...a, id: a.accountId }))}
            loading={false}
            sort={toSort(sort)}
            onSortChange={(t) => nav.go({ sort: fromSort(t) })}
            empty={
              <EmptyBlock
                icon={ChartNoAxesColumn}
                title={
                  q
                    ? stats.accounts.noMatch(josa(`「${q}」`, b2b.josa.gwa))
                    : stats.accounts.empty(windowText)
                }
              />
            }
          />
        </div>
      </Card>
    </div>
  )
}
