"use client"

// 거래처 목록(브라우저 쪽) — 카드 안 툴바(검색 · 등급 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 상태(거래 중 · 정지 — 1.10.0 · 8-①)는 배지 열 + 「상태」 필터. 숫자 열(할인율 · 상품별 공급가 수)은 오른쪽 정렬. 행 상호 → 상세(가격을 바꾸는 곳)
import { Building, SearchX } from "lucide-react"

import {
  CellLink,
  DataTable,
  EmptyBlock,
  Truncate,
  type Column,
  type TableSort,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import {
  useInstantSearch,
  useSearchField,
} from "@/components/kit/instant-search"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import {
  FilterPick,
  SortMenu,
  Toolbar,
  ToolbarSearch,
} from "@/components/kit/toolbar"
import { StatusBadge } from "@/components/kit/status-badge"
import type { AccountPage, AccountSort, AccountSummary } from "@/lib/api/types"
import {
  ACCOUNT_SORT_DEFAULT,
  ACCOUNT_SORT_OPTIONS,
  DEALER_STATUS_LABEL,
  DEALER_STATUS_OPTIONS,
  DEALER_TONES,
  formatBizNo,
  formatPercent,
  offerText,
  DEALER_FIELD_OPTIONS,
} from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"
import { b2b } from "@/lib/copy/b2b"
import { dealerLocal } from "@/lib/search"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AccountSummary>[] = [
  {
    id: "companyName",
    label: accounts.fields.companyName,
    rowHeader: true,
    sortable: true,
    cell: (r) => (
      <CellLink href={`/accounts/${r.id}`}>{r.companyName}</CellLink>
    ),
  },
  {
    id: "status",
    label: accounts.fields.status,
    cell: (r) => (
      <StatusBadge status={DEALER_STATUS_LABEL[r.status]} map={DEALER_TONES} />
    ),
  },
  {
    id: "bizNo",
    label: accounts.fields.bizNo,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatBizNo(r.bizNo)}
      </span>
    ),
  },
  {
    id: "managerName",
    label: accounts.fields.manager,
    cell: (r) => <Truncate className="max-w-[10rem]">{r.managerName}</Truncate>,
  },
  {
    id: "grade",
    label: accounts.fields.grade,
    cell: (r) => <span className="whitespace-nowrap">{r.gradeName}</span>,
  },
  {
    id: "discountRate",
    label: accounts.fields.discountRate,
    numeric: true,
    cell: (r) => formatPercent(r.discountRate),
  },
  {
    id: "contractPriceCount",
    label: accounts.fields.contractPrice,
    numeric: true,
    cell: (r) => accounts.count(r.contractPriceCount),
  },
  {
    id: "offer",
    label: accounts.fields.offer,
    cell: (r) => (
      <span className="whitespace-nowrap">
        {offerText(r.offer)}
        <span className="ms-1 text-muted tabular-nums">
          {accounts.list.offeredCount(r.offeredCount)}
        </span>
      </span>
    ),
  },
]

const toSort = (s: AccountSort): TableSort => ({
  column: s.replace("-", ""),
  direction: s.startsWith("-") ? "descending" : "ascending",
})
const fromSort = (t: TableSort) =>
  `${t.direction === "descending" ? "-" : ""}${t.column}`

export function AccountsList({
  data,
  query,
  grades,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AccountPage
  query: {
    q?: string
    field?: string
    grade?: string
    status?: string
    sort: AccountSort
  }
  grades: { id: string; label: string }[]
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /accounts로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({ sortDefault: ACCOUNT_SORT_DEFAULT })
  // 입력할 때마다 거르기(1.11.0 · 라) — 거래처는 몇 곳뿐이라 보통 첫 페이지에 다 든다(상호 · 사업자등록번호 · 담당자는 브라우저에서)
  // 검색 칸 고르기(6차 #29) — 검색어가 비었으면 칸만(주소 · 불러오기 없음) · 검색할 때 함께 싣는다
  const sf = useSearchField(query.field)
  const inst = useInstantSearch({
    rows: data.items,
    total: data.total,
    size: data.size,
    currentQ: query.q,
    localMatch: dealerLocal(sf.field),
    onServer: (v) => nav.go({ q: v, ...sf.patch() }, { replace: true }),
  })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({ state: null, q: null, grade: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock
        icon={Building}
        {...accounts.list.empty.first}
        action={{ label: accounts.list.empty.firstAction, href: "/signups" }}
      />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={accounts.list.empty.page}
        action={{
          label: accounts.list.empty.pageAction,
          href: nav.hrefWith({}),
        }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={accounts.list.empty.none}
        action={{
          label: accounts.filter.reset,
          href: fake
            ? "/accounts"
            : nav.hrefWith({ q: null, grade: null, status: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={accounts.list.toolbar.label}>
        <ToolbarSearch
          label={accounts.list.toolbar.search}
          placeholder={accounts.list.toolbar.placeholder}
          value={query.q}
          onSubmit={(v) => {
            inst.cancel()
            nav.go({ q: v, ...sf.patch() })
          }}
          onClear={() => {
            inst.cancel()
            nav.go({ q: null })
          }}
          instant={inst.onInput}
          fields={{
            label: b2b.searchField.label,
            options: DEALER_FIELD_OPTIONS,
            value: sf.value,
            onChange: (f, q) =>
              sf.change(f, q, (patch) => {
                inst.cancel()
                nav.go(patch, { replace: true })
              }),
          }}
        />
        <FilterPick
          label={accounts.fields.grade}
          value={query.grade}
          options={grades}
          onChange={(v) => nav.go({ grade: v })}
        />
        <FilterPick
          label={accounts.fields.status}
          value={query.status}
          options={DEALER_STATUS_OPTIONS}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={ACCOUNT_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={inst.total}
        loading={loading}
        unit={accounts.list.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "grade", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={accounts.list.region}
          columns={COLUMNS}
          rows={inst.rows}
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
          unit={accounts.list.unit}
        />
      )}
    </>
  )
}
