"use client"

// 상품 목록(브라우저 쪽) — 카드 안 툴바(검색 · 분류 · 재고 · 판매 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 숫자 열(기본가 · MOQ · 단위 · 재고 수)은 오른쪽 정렬. 행 품번 → 상세(고치는 곳)
import { PackageOpen, SearchX } from "lucide-react"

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
import type {
  AdminProduct,
  AdminProductPage,
  AdminProductSort,
} from "@/lib/api/types"
import {
  PRODUCT_SORT_DEFAULT,
  PRODUCT_SORT_OPTIONS,
  SALE_OPTIONS,
  STOCK_OPTIONS,
  PRODUCT_FIELD_OPTIONS,
} from "@/lib/b2b"
import { products } from "@/lib/copy/products"
import { b2b } from "@/lib/copy/b2b"
import { productLocal } from "@/lib/search"
import { formatNumber, formatWon } from "@/lib/format"

import { FlagChips, SaleChip, StockChip } from "./badges"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AdminProduct>[] = [
  {
    id: "sku",
    label: products.fields.sku,
    rowHeader: true,
    sortable: true,
    cell: (r) => <CellLink href={`/products/${r.id}`}>{r.sku}</CellLink>,
  },
  {
    id: "name",
    label: products.fields.product,
    sortable: true,
    cell: (r) => (
      <span className="flex min-w-0 flex-col">
        <Truncate className="max-w-[13rem]">{r.name}</Truncate>
        <span className="truncate text-xs text-muted">{r.spec}</span>
      </span>
    ),
  },
  {
    id: "categoryName",
    label: products.fields.category,
    cell: (r) => <span className="whitespace-nowrap">{r.categoryName}</span>,
  },
  {
    id: "listPrice",
    label: products.fields.listPrice,
    numeric: true,
    sortable: true,
    cell: (r) => formatWon(r.listPrice),
  },
  { id: "moq", label: "MOQ", numeric: true, cell: (r) => formatNumber(r.moq) },
  {
    id: "step",
    label: products.fields.stepShort,
    numeric: true,
    cell: (r) => formatNumber(r.step),
  },
  {
    id: "stockQty",
    label: products.fields.stock,
    numeric: true,
    sortable: true,
    cell: (r) => formatNumber(r.stockQty),
  },
  {
    // 상태 — 판매 중지면 그 배지를 먼저, 그리고 재고 수준(열 둘을 하나로 — 1280에서 표가 카드 폭 안에 들게)
    id: "status",
    label: products.fields.status,
    cell: (r) => (
      <span className="flex flex-col items-start gap-1">
        {r.discontinued && <SaleChip discontinued />}
        <StockChip level={r.stockLevel} />
      </span>
    ),
  },
  {
    id: "flags",
    label: products.fields.flags,
    cell: (r) => <FlagChips p={r} />,
  },
]

const toSort = (s: AdminProductSort): TableSort => ({
  column: s.replace("-", ""),
  direction: s.startsWith("-") ? "descending" : "ascending",
})
const fromSort = (t: TableSort) =>
  `${t.direction === "descending" ? "-" : ""}${t.column}`

export function ProductsList({
  data,
  query,
  categories,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AdminProductPage
  query: {
    q?: string
    field?: string
    category?: string
    stock?: string
    sale?: string
    sort: AdminProductSort
  }
  categories: { id: string; label: string }[]
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /products로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav({ sortDefault: PRODUCT_SORT_DEFAULT })
  // 입력할 때마다 거르기(1.11.0 · 라) — 첫 페이지에 다 들면 브라우저에서 · 넘으면 0.3초 뒤 서버(주소 replace)
  // 검색 칸 고르기(6차 #29) — 검색어가 비었으면 칸만(주소 · 불러오기 없음) · 검색할 때 함께 싣는다
  const sf = useSearchField(query.field)
  const inst = useInstantSearch({
    rows: data.items,
    total: data.total,
    size: data.size,
    currentQ: query.q,
    localMatch: productLocal(sf.field),
    onServer: (v) => nav.go({ q: v, ...sf.patch() }, { replace: true }),
  })
  const clear = (keys: string[]) =>
    fake
      ? nav.go({
          state: null,
          q: null,
          category: null,
          stock: null,
          sale: null,
        })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock
        icon={PackageOpen}
        {...products.list.empty.first}
        action={{ label: products.create, href: "/products/new" }}
      />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={products.list.empty.page}
        action={{
          label: products.list.empty.firstPage,
          href: nav.hrefWith({}),
        }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={products.list.empty.none}
        action={{
          label: products.list.empty.reset,
          href: fake
            ? "/products"
            : nav.hrefWith({
                q: null,
                category: null,
                stock: null,
                sale: null,
              }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={products.list.toolbar}>
        <ToolbarSearch
          label={products.list.search}
          placeholder={products.list.searchPlaceholder}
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
            options: PRODUCT_FIELD_OPTIONS,
            value: sf.value,
            onChange: (f, q) =>
              sf.change(f, q, (patch) => {
                inst.cancel()
                nav.go(patch, { replace: true })
              }),
          }}
        />
        <FilterPick
          label={products.fields.category}
          value={query.category}
          options={categories}
          onChange={(v) => nav.go({ category: v })}
        />
        <FilterPick
          label={products.fields.stock}
          value={query.stock}
          options={STOCK_OPTIONS}
          onChange={(v) => nav.go({ stock: v })}
        />
        <FilterPick
          label={products.fields.sale}
          value={query.sale}
          options={SALE_OPTIONS}
          onChange={(v) => nav.go({ sale: v })}
        />
        <SortMenu
          value={query.sort}
          options={PRODUCT_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={inst.total}
        loading={loading}
        unit={products.list.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "category", "stock", "sale"])}
      />
      <div className="min-w-0">
        <DataTable
          label={products.list.label}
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
          unit={products.list.unit}
        />
      )}
    </>
  )
}
