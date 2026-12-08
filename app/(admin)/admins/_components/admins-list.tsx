"use client"

// 관리자 목록(브라우저 쪽) — 카드 안 툴바(검색 · 역할 · 상태 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 행 이름 → 상세(역할 바꾸기 · 비활성화는 상세에서 — 목록에서 바로 바꾸지 않는다)
import { SearchX } from "lucide-react"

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
import { AdminStatusBadge, roleText } from "@/components/platform/admin-status"
import type { Admin, AdminPage, AdminSort } from "@/lib/api/types"
import { admins } from "@/lib/copy/admins"
import { formatDateTime } from "@/lib/format"
import {
  ADMIN_SORT_DEFAULT,
  ADMIN_SORT_OPTIONS,
  ADMIN_STATUS_OPTIONS,
  ROLE_OPTIONS,
} from "@/lib/platform"

const C = admins.list

export type EmptyKind = "none" | "page"

const COLUMNS: Column<Admin>[] = [
  {
    id: "name",
    label: C.columns.name,
    rowHeader: true,
    sortable: true,
    cell: (r) => <CellLink href={`/admins/${r.id}`}>{r.name}</CellLink>,
  },
  {
    id: "email",
    label: C.columns.email,
    cell: (r) => <Truncate className="max-w-[16rem]">{r.email}</Truncate>,
  },
  { id: "role", label: C.columns.role, cell: (r) => roleText(r.role) },
  {
    id: "status",
    label: C.columns.status,
    cell: (r) => (
      <AdminStatusBadge status={r.status} className="align-middle" />
    ),
  },
  {
    id: "lastLoginAt",
    label: C.columns.lastLoginAt,
    sortable: true,
    cell: (r) =>
      r.lastLoginAt ? (
        <span className="tabular-nums">{formatDateTime(r.lastLoginAt)}</span>
      ) : (
        <span className="text-muted">{C.never}</span>
      ),
  },
]

const toSort = (s: AdminSort): TableSort => ({
  column: s.replace("-", ""),
  direction: s.startsWith("-") ? "descending" : "ascending",
})
const fromSort = (t: TableSort) =>
  `${t.direction === "descending" ? "-" : ""}${t.column}`

export function AdminsList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AdminPage
  query: { q?: string; role?: string; status?: string; sort: AdminSort }
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /admins로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({ sortDefault: ADMIN_SORT_DEFAULT })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({ state: null, q: null, role: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "page" ? (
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
          href: fake
            ? "/admins"
            : nav.hrefWith({ q: null, role: null, status: null }),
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
          label={C.role}
          value={query.role}
          options={ROLE_OPTIONS}
          onChange={(v) => nav.go({ role: v })}
        />
        <FilterPick
          label={C.status}
          value={query.status}
          options={ADMIN_STATUS_OPTIONS}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={ADMIN_SORT_OPTIONS}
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
        onClearAll={() => clear(["q", "role", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={C.table}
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
          unit={C.unit}
        />
      )}
    </>
  )
}
