"use client"

// 가입 신청 목록(브라우저 쪽) — 카드 안 툴바(검색 · 상태 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 행 상호 → 상세(승인 · 반려는 상세에서 — 서류를 보지 않고 목록에서 바로 정하지 않는다)
import { Chip } from "@heroui/react"
import { Inbox, SearchX } from "lucide-react"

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
import { StatusBadge } from "@/components/kit/status-badge"
import {
  FilterPick,
  SortMenu,
  Toolbar,
  ToolbarSearch,
} from "@/components/kit/toolbar"
import type { SignupPage, SignupSort, SignupSummary } from "@/lib/api/types"
import {
  LIST_DEFAULTS,
  formatBizNo,
  SIGNUP_SORT_DEFAULT,
  SIGNUP_SORT_OPTIONS,
  SIGNUP_STATUS_LABEL,
  SIGNUP_STATUS_OPTIONS,
  SIGNUP_TONES,
  DEALER_FIELD_OPTIONS,
} from "@/lib/b2b"
import { signups } from "@/lib/copy/signups"
import { b2b } from "@/lib/copy/b2b"
import { dealerLocal } from "@/lib/search"
import { formatDateTime } from "@/lib/format"

export type EmptyKind = "first" | "none" | "page"

/** 다시 신청 표시 — 반려 뒤 고쳐 다시 낸 건(A2) */
export function ResubmittedChip() {
  return (
    <Chip
      size="sm"
      variant="soft"
      color="accent"
      className="rounded-full font-semibold whitespace-nowrap"
    >
      {signups.resubmitted}
    </Chip>
  )
}

const COLUMNS: Column<SignupSummary>[] = [
  {
    id: "companyName",
    label: signups.fields.companyName,
    rowHeader: true,
    cell: (r) => <CellLink href={`/signups/${r.id}`}>{r.companyName}</CellLink>,
  },
  {
    id: "bizNo",
    label: signups.fields.bizNo,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatBizNo(r.bizNo)}
      </span>
    ),
  },
  {
    id: "managerName",
    label: signups.fields.manager,
    cell: (r) => <Truncate className="max-w-[10rem]">{r.managerName}</Truncate>,
  },
  {
    id: "appliedAt",
    label: signups.fields.appliedAt,
    sortable: true,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.appliedAt)}
      </span>
    ),
  },
  {
    id: "status",
    label: signups.fields.status,
    cell: (r) => (
      <span className="inline-flex flex-wrap items-center gap-1.5 align-middle">
        <StatusBadge
          status={SIGNUP_STATUS_LABEL[r.status]}
          map={SIGNUP_TONES}
        />
        {r.resubmitted && <ResubmittedChip />}
      </span>
    ),
  },
]

const toSort = (s: SignupSort): TableSort => ({
  column: s.replace("-", ""),
  direction: s.startsWith("-") ? "descending" : "ascending",
})
const fromSort = (t: TableSort) =>
  `${t.direction === "descending" ? "-" : ""}${t.column}`

export function SignupsList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: SignupPage
  query: { q?: string; field?: string; status?: string; sort: SignupSort }
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /signups로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({
    sortDefault: SIGNUP_SORT_DEFAULT,
    defaults: LIST_DEFAULTS.signups,
  })
  // 입력할 때마다 거르기(1.11.0 · 라) — 첫 페이지에 다 들면 브라우저에서 · 넘으면 0.3초 뒤 서버(주소 replace)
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
      ? nav.go({ state: null, q: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={Inbox} {...signups.list.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={signups.list.empty.page}
        action={{
          label: signups.list.empty.pageAction,
          href: nav.hrefWith({}),
        }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={signups.list.empty.none}
        action={{
          label: signups.filter.reset,
          href: fake ? "/signups" : nav.hrefWith({ q: null, status: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={signups.list.toolbar.label}>
        <ToolbarSearch
          label={signups.list.toolbar.search}
          placeholder={signups.list.toolbar.placeholder}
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
          label={signups.fields.status}
          value={query.status}
          options={SIGNUP_STATUS_OPTIONS}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={SIGNUP_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={inst.total}
        loading={loading}
        unit={signups.list.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={signups.list.region}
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
          unit={signups.list.unit}
        />
      )}
    </>
  )
}
