"use client"

// 주문 목록(브라우저 쪽) — 카드 안 툴바(검색 · 상태 · 수단 · 주문일 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 주문일은 고르기(오늘 · 최근 7일 · 최근 30일) → from · to(lib/period.ts). 행 주문번호 → 상세(처리는 상세에서)
import { PackageSearch, SearchX } from "lucide-react"

import {
  CellLink,
  DataTable,
  EmptyBlock,
  Truncate,
  type Column,
  type TableSort,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import {
  FilterPick,
  SortMenu,
  Toolbar,
  ToolbarSearch,
} from "@/components/kit/toolbar"
import { OrderBadge, PaymentBadge } from "@/components/trade/badges"
import type {
  AdminOrderPage,
  AdminOrderSort,
  AdminOrderSummary,
} from "@/lib/api/types"
import {
  ORDER_SORT_DEFAULT,
  ORDER_SORT_OPTIONS,
  orderStatusOptions,
  isPaymentMethod,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_OPTIONS,
} from "@/lib/b2b"
import { orders } from "@/lib/copy/orders"
import { formatDateTime, formatWon } from "@/lib/format"
import { PERIODS, periodRange } from "@/lib/period"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AdminOrderSummary>[] = [
  {
    id: "number",
    label: orders.list.columns.number,
    rowHeader: true,
    // 견적에서 온 주문이면 번호 옆에 「견적 주문」 → 그 견적 상세(1.11.0 · 다 — 번호는 상세의 「전환 현황」에서)
    cell: (r) =>
      r.quote ? (
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <CellLink href={`/orders/${r.id}`} className="tabular-nums">
            {r.number}
          </CellLink>
          <CellLink
            href={`/quotes/${encodeURIComponent(r.quote.id)}`}
            label={orders.list.quoteOrderLabel(r.number, r.quote.number)}
            // 줄 높이 24px — 누를 자리(WCAG 2.5.8)
            className="text-sm leading-6 whitespace-nowrap"
          >
            {orders.list.quoteOrder}
          </CellLink>
        </span>
      ) : (
        <CellLink href={`/orders/${r.id}`} className="tabular-nums">
          {r.number}
        </CellLink>
      ),
  },
  {
    id: "companyName",
    label: orders.list.columns.companyName,
    cell: (r) => <Truncate className="max-w-[11rem]">{r.companyName}</Truncate>,
  },
  {
    id: "placedAt",
    label: orders.list.columns.placedAt,
    sortable: true,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.placedAt)}
      </span>
    ),
  },
  {
    id: "firstLineName",
    label: orders.list.columns.firstLineName,
    cell: (r) => (
      <span className="flex min-w-0 items-baseline gap-1">
        <Truncate className="max-w-[12rem]">{r.firstLineName}</Truncate>
        {r.lineCount > 1 && (
          <span className="shrink-0 text-xs whitespace-nowrap text-muted">
            {orders.list.moreLines(r.lineCount - 1)}
          </span>
        )}
      </span>
    ),
  },
  {
    id: "total",
    label: orders.list.columns.total,
    numeric: true,
    sortable: true,
    cell: (r) => formatWon(r.total),
  },
  // 결제는 두 열(6차 고침 28 — 전: 한 칸에 수단 글 위 · 상태 칩 아래라 칩이 주문 상태 칩과 다른 높이). 상태 이름은 판단 가(무통장 「입금 대기」 · 카드 「결제 대기」)
  {
    id: "paymentMethod",
    label: orders.list.columns.paymentMethod,
    cell: (r) => (
      <span className="whitespace-nowrap">
        {PAYMENT_METHOD_LABEL[r.payment.method]}
      </span>
    ),
  },
  {
    id: "paymentStatus",
    label: orders.list.columns.paymentStatus,
    cell: (r) => (
      <PaymentBadge status={r.payment.status} method={r.payment.method} />
    ),
  },
  {
    id: "status",
    label: orders.list.columns.status,
    cell: (r) => <OrderBadge status={r.status} method={r.payment.method} />,
  },
]

const toSort = (s: AdminOrderSort): TableSort => ({
  column: s.replace("-", ""),
  direction: s.startsWith("-") ? "descending" : "ascending",
})
const fromSort = (t: TableSort) =>
  `${t.direction === "descending" ? "-" : ""}${t.column}`

export function OrdersList({
  data,
  query,
  period,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AdminOrderPage
  query: { q?: string; status?: string; method?: string; sort: AdminOrderSort }
  /** 고른 기간(오늘 · 7 · 30) — 손으로 고친 날짜면 없음 */
  period?: string
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /orders로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({ sortDefault: ORDER_SORT_DEFAULT })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({
          state: null,
          q: null,
          accountId: null,
          status: null,
          method: null,
          from: null,
          to: null,
        })
      : nav.go(
          Object.fromEntries(
            keys.flatMap((k) => k.split(",")).map((k) => [k, null])
          )
        )

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={PackageSearch} {...orders.list.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={orders.list.empty.page}
        action={{ label: orders.list.empty.firstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={orders.list.empty.none}
        action={{
          label: orders.list.empty.reset,
          href: fake
            ? "/orders"
            : nav.hrefWith({
                q: null,
                accountId: null,
                status: null,
                method: null,
                from: null,
                to: null,
              }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={orders.list.toolbar.label}>
        <ToolbarSearch
          label={orders.list.toolbar.search}
          placeholder={orders.list.toolbar.searchPlaceholder}
          value={query.q}
          onSubmit={(v) => nav.go({ q: v })}
          onClear={() => nav.go({ q: null })}
        />
        <FilterPick
          label={orders.list.toolbar.status}
          value={query.status}
          options={orderStatusOptions(
            isPaymentMethod(query.method) ? query.method : undefined
          )}
          onChange={(v) => nav.go({ status: v })}
        />
        <FilterPick
          label={orders.list.toolbar.method}
          value={query.method}
          options={PAYMENT_METHOD_OPTIONS}
          onChange={(v) => nav.go({ method: v })}
        />
        <FilterPick
          label={orders.list.toolbar.placedAt}
          value={period}
          options={PERIODS}
          onChange={(v) =>
            nav.go(v ? periodRange(v) : { from: null, to: null })
          }
        />
        <SortMenu
          value={query.sort}
          options={ORDER_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        unit={orders.list.unit}
        onRemove={clear}
        onClearAll={() =>
          clear(["q", "accountId", "status", "method", "from", "to"])
        }
      />
      <div className="min-w-0">
        <DataTable
          label={orders.list.region}
          columns={COLUMNS}
          rows={data.items}
          loading={loading}
          sort={toSort(query.sort)}
          onSortChange={(t) => nav.go({ sort: fromSort(t) })}
          empty={empty}
        />
      </div>
      {!loading && data.total > 0 && (
        <ListPagination
          page={data.page}
          size={data.size}
          total={data.total}
          unit={orders.list.unit}
        />
      )}
    </>
  )
}
