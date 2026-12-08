"use client"

// 공지 목록(브라우저 쪽) — 카드 안 툴바(검색) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김. 행 제목 → 고치기 화면
import { Chip } from "@heroui/react"
import { Megaphone, Pin, SearchX } from "lucide-react"

import {
  CellLink,
  DataTable,
  EmptyBlock,
  type Column,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import { Toolbar, ToolbarSearch } from "@/components/kit/toolbar"
import type { Notice, NoticePage } from "@/lib/api/types"
import { notices } from "@/lib/copy/notices"
import { formatDateTime } from "@/lib/format"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<Notice>[] = [
  {
    id: "title",
    label: notices.list.columns.title,
    rowHeader: true,
    cell: (r) => (
      <span className="flex min-w-0 items-center gap-2">
        {r.pinned && (
          <Chip
            size="sm"
            variant="soft"
            color="accent"
            className="shrink-0 rounded-full font-semibold"
          >
            <Pin aria-hidden className="size-3.5" />
            {notices.list.pinned}
          </Chip>
        )}
        <CellLink href={`/notices/${r.id}`} title={r.title}>
          {r.title}
        </CellLink>
      </span>
    ),
  },
  {
    id: "publishedAt",
    label: notices.list.columns.publishedAt,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.publishedAt)}
      </span>
    ),
  },
]

export function NoticesList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: NoticePage
  query: { q?: string }
  conds: Cond[]
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav()
  const clear = () => nav.go(fake ? { state: null, q: null } : { q: null })
  const empty =
    emptyKind === "first" ? (
      <EmptyBlock
        icon={Megaphone}
        {...notices.list.empty.first}
        action={{ label: notices.list.write, href: "/notices/new" }}
      />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={notices.list.empty.page}
        action={{ label: notices.list.empty.firstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={notices.list.empty.none}
        action={{
          label: notices.list.empty.reset,
          href: fake ? "/notices" : nav.hrefWith({ q: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={notices.list.toolbar}>
        <ToolbarSearch
          label={notices.list.search}
          placeholder={notices.list.searchPlaceholder}
          value={query.q}
          onSubmit={(v) => nav.go({ q: v })}
          onClear={() => nav.go({ q: null })}
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        unit={notices.list.unit}
        onRemove={clear}
        onClearAll={clear}
      />
      <div className="min-w-0">
        <DataTable
          label={notices.list.table}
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
          unit={notices.list.unit}
        />
      )}
    </>
  )
}
