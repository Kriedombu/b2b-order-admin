"use client"

// 견적 목록(브라우저 쪽) — 카드 안 툴바(검색 · 상태 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 행 견적 번호 → 상세(견적서는 상세에서 쓴다 — 품목 · 지금 가격을 보고)
import { FileQuestion, SearchX } from "lucide-react"

import {
  CellLink,
  DataTable,
  EmptyBlock,
  Truncate,
  type Column,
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
import { QuoteBadge } from "@/components/trade/badges"
import type {
  AdminQuotePage,
  AdminQuoteSort,
  AdminQuoteSummary,
} from "@/lib/api/types"
import {
  LIST_DEFAULTS,
  QUOTE_SORT_DEFAULT,
  QUOTE_SORT_OPTIONS,
  QUOTE_STATUS_OPTIONS,
} from "@/lib/b2b"
import { quotes } from "@/lib/copy/quotes"
import { formatDate, formatDateTime, formatWon } from "@/lib/format"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AdminQuoteSummary>[] = [
  {
    id: "number",
    label: quotes.list.columns.number,
    rowHeader: true,
    cell: (r) => (
      <CellLink href={`/quotes/${r.id}`} className="tabular-nums">
        {r.number}
      </CellLink>
    ),
  },
  {
    id: "companyName",
    label: quotes.list.columns.companyName,
    cell: (r) => <Truncate className="max-w-[11rem]">{r.companyName}</Truncate>,
  },
  {
    id: "requestedAt",
    label: quotes.list.columns.requestedAt,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.requestedAt)}
      </span>
    ),
  },
  {
    id: "firstLineName",
    label: quotes.list.columns.firstLineName,
    cell: (r) => (
      <span className="flex min-w-0 items-baseline gap-1">
        <Truncate className="max-w-[12rem]">{r.firstLineName}</Truncate>
        {r.lineCount > 1 && (
          <span className="shrink-0 text-xs whitespace-nowrap text-muted">
            {quotes.list.moreLines(r.lineCount - 1)}
          </span>
        )}
      </span>
    ),
  },
  {
    id: "total",
    label: quotes.list.columns.total,
    numeric: true,
    cell: (r) =>
      r.total === null ? (
        <span className="text-muted">—</span>
      ) : (
        formatWon(r.total)
      ),
  },
  {
    id: "validUntil",
    label: quotes.list.columns.validUntil,
    cell: (r) =>
      r.validUntil ? (
        <span className="whitespace-nowrap tabular-nums">
          {quotes.until(formatDate(Date.parse(r.validUntil) - 1))}
        </span>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  {
    // 주문으로 전환한 때(1.10.0 · 마-06 — 계약 AdminQuoteSummary.convertedAt)
    id: "convertedAt",
    label: quotes.list.columns.convertedAt,
    cell: (r) =>
      r.convertedAt ? (
        <span className="whitespace-nowrap tabular-nums">
          {formatDateTime(r.convertedAt)}
        </span>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  {
    id: "status",
    label: quotes.list.columns.status,
    // 주문으로 바꾼 견적은 그 주문으로(W8 R11 화면 몫). 전환한 주문의 상태는 목록 계약에 칸이 없어(1.10.0 AdminQuoteSummary — orderId · convertedAt뿐) 상세 「전환 현황」에서 본다
    cell: (r) =>
      r.orderId ? (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <QuoteBadge status={r.status} />
          <CellLink
            href={`/orders/${encodeURIComponent(r.orderId)}`}
            label={quotes.list.viewOrderLabel(r.number)}
          >
            {quotes.list.viewOrder}
          </CellLink>
        </span>
      ) : (
        <QuoteBadge status={r.status} />
      ),
  },
]

export function QuotesList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AdminQuotePage
  query: { q?: string; status?: string; sort: AdminQuoteSort }
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /quotes로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({
    sortDefault: QUOTE_SORT_DEFAULT,
    defaults: LIST_DEFAULTS.quotes,
  })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({ state: null, q: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={FileQuestion} {...quotes.list.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={quotes.list.empty.page}
        action={{ label: quotes.list.empty.firstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={quotes.list.empty.none}
        action={{
          label: quotes.list.empty.reset,
          href: fake ? "/quotes" : nav.hrefWith({ q: null, status: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={quotes.list.toolbar.label}>
        <ToolbarSearch
          label={quotes.list.toolbar.search}
          placeholder={quotes.list.toolbar.searchPlaceholder}
          value={query.q}
          onSubmit={(v) => nav.go({ q: v })}
          onClear={() => nav.go({ q: null })}
        />
        <FilterPick
          label={quotes.list.toolbar.status}
          value={query.status}
          options={QUOTE_STATUS_OPTIONS}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={QUOTE_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        unit={quotes.list.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={quotes.list.region}
          columns={COLUMNS}
          rows={data.items}
          loading={loading}
          empty={empty}
        />
      </div>
      {!loading && data.total > 0 && (
        <ListPagination
          page={data.page}
          size={data.size}
          total={data.total}
          unit={quotes.list.unit}
        />
      )}
    </>
  )
}
