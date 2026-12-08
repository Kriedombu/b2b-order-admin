"use client"

// 문의 목록(브라우저 쪽) — 카드 안 툴바(검색 · 상태 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 행 제목 → 상세(답변은 상세에서 — 본문 · 붙은 상품 · 주문을 보고)
import { MessageSquare, SearchX } from "lucide-react"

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
import { StatusBadge } from "@/components/kit/status-badge"
import {
  FilterPick,
  SortMenu,
  Toolbar,
  ToolbarSearch,
} from "@/components/kit/toolbar"
import type {
  AdminInquiry,
  AdminInquiryPage,
  AdminInquirySort,
} from "@/lib/api/types"
import {
  LIST_DEFAULTS,
  INQUIRY_SORT_DEFAULT,
  INQUIRY_SORT_OPTIONS,
  INQUIRY_STATUS_LABEL,
  INQUIRY_STATUS_OPTIONS,
  INQUIRY_TONES,
} from "@/lib/b2b"
import { inquiries } from "@/lib/copy/inquiries"
import { formatDateTime } from "@/lib/format"

const C = inquiries.list

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AdminInquiry>[] = [
  {
    id: "subject",
    label: C.columns.subject,
    rowHeader: true,
    cell: (r) => (
      <CellLink href={`/inquiries/${r.id}`} title={r.subject}>
        {r.subject}
      </CellLink>
    ),
  },
  {
    id: "companyName",
    label: C.columns.companyName,
    cell: (r) => <Truncate className="max-w-[11rem]">{r.companyName}</Truncate>,
  },
  {
    id: "about",
    label: C.columns.about,
    cell: (r) =>
      r.product ? (
        <span className="whitespace-nowrap tabular-nums">
          {C.aboutProduct(r.product.sku)}
        </span>
      ) : r.order ? (
        <span className="whitespace-nowrap tabular-nums">
          {C.aboutOrder(r.order.number)}
        </span>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  {
    id: "createdAt",
    label: C.columns.createdAt,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.createdAt)}
      </span>
    ),
  },
  {
    id: "status",
    label: C.columns.status,
    cell: (r) => (
      <StatusBadge
        status={INQUIRY_STATUS_LABEL[r.status]}
        map={INQUIRY_TONES}
      />
    ),
  },
]

export function InquiriesList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AdminInquiryPage
  query: { q?: string; status?: string; sort: AdminInquirySort }
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /inquiries로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({
    sortDefault: INQUIRY_SORT_DEFAULT,
    defaults: LIST_DEFAULTS.inquiries,
  })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({ state: null, q: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={MessageSquare} {...C.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={C.empty.page}
        action={{ label: C.empty.firstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={C.empty.none}
        action={{
          label: C.empty.reset,
          href: fake ? "/inquiries" : nav.hrefWith({ q: null, status: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={C.toolbar}>
        <ToolbarSearch
          label={C.search}
          placeholder={C.searchPlaceholder}
          value={query.q}
          onSubmit={(v) => nav.go({ q: v })}
          onClear={() => nav.go({ q: null })}
        />
        <FilterPick
          label={C.status}
          value={query.status}
          options={INQUIRY_STATUS_OPTIONS}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={INQUIRY_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        unit={C.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={C.table}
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
          unit={C.unit}
        />
      )}
    </>
  )
}
