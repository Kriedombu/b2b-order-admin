"use client"

// 거래처의 상품별 가격 표(M03 · MA04) — 기본가 · 상품별 공급가 · 지금 이 거래처에게 보이는 가격과 근거 · 판매 여부. 품번순 고정.
// 거르기(검색 · 보기 — 거래처에 보임 / 판매 중지 / 판매 안 함(겹치지 않음 · 1.13.0 · 7차 10) / 상품별 공급가 있음)는 주소 쿼리(q · only · page) = API 쿼리. 거래처 화면에는 근거가 보이지 않는다(담당자만)
// 행 행동(⋯): 공급가 정하기 · 고치기 · 지우기 · 판매 막기 · 열기(판매 막기 · 열기는 「전체 상품」 거래처만 — 「분류만」 거래처는 판매 상품 바꾸기에서 분류를 고른다)
import { Chip } from "@heroui/react"
import { SearchX } from "lucide-react"

import {
  DataTable,
  EmptyBlock,
  RowMenu,
  Truncate,
  type Column,
  type RowMenuItem,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import {
  useInstantSearch,
  useSearchField,
} from "@/components/kit/instant-search"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import { FilterPick, Toolbar, ToolbarSearch } from "@/components/kit/toolbar"
import type {
  AccountOffer,
  AccountPriceFilter,
  AccountPricePage,
  AccountPriceRow,
} from "@/lib/api/types"
import {
  PRICE_FILTER_LABEL,
  PRICE_FILTER_OPTIONS,
  PRICE_SOURCE_LABEL,
  PRODUCT_FIELD_LABEL,
  PRODUCT_FIELD_OPTIONS,
  searchCondLabel,
} from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"
import { b2b } from "@/lib/copy/b2b"
import { productLocal } from "@/lib/search"
import { formatWon } from "@/lib/format"

const BASE_COLUMNS: Column<AccountPriceRow>[] = [
  {
    id: "sku",
    label: accounts.prices.columns.sku,
    rowHeader: true,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">{r.sku}</span>
    ),
  },
  {
    id: "name",
    label: accounts.prices.columns.product,
    cell: (r) => (
      <span className="flex min-w-0 flex-col">
        <Truncate className="max-w-[14rem]">{r.name}</Truncate>
        <span className="truncate text-xs text-muted">{r.spec}</span>
      </span>
    ),
  },
  {
    id: "listPrice",
    label: accounts.fields.listPrice,
    numeric: true,
    cell: (r) => formatWon(r.listPrice),
  },
  {
    id: "contractPrice",
    label: accounts.fields.contractPrice,
    numeric: true,
    cell: (r) =>
      r.contractPrice == null ? (
        <span className="text-muted">—</span>
      ) : (
        formatWon(r.contractPrice)
      ),
  },
  {
    id: "price",
    label: accounts.prices.columns.price,
    numeric: true,
    cell: (r) => (
      <span className={r.offered ? "font-semibold" : "text-muted"}>
        {formatWon(r.price.packPrice)}
      </span>
    ),
  },
  {
    id: "source",
    label: accounts.prices.columns.source,
    cell: (r) => (
      <span className="whitespace-nowrap">{PRICE_SOURCE_LABEL[r.source]}</span>
    ),
  },
  {
    id: "offered",
    label: accounts.prices.columns.offered,
    cell: (r) => (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <Chip
          size="sm"
          variant="soft"
          color={r.offered ? "success" : "default"}
          className="rounded-full font-semibold whitespace-nowrap"
        >
          {r.offered ? accounts.prices.offered : accounts.prices.notOffered}
        </Chip>
        {/* 판매 안 함인 까닭(1.13.0 · 7차 10 — 판매 제한 · 분류 밖 · 공개 대상 밖) */}
        {r.blockedBy && (
          <Chip
            size="sm"
            variant="soft"
            color="default"
            className="rounded-full whitespace-nowrap"
          >
            {accounts.prices.blockedBy[r.blockedBy]}
          </Chip>
        )}
        {r.discontinued && (
          <Chip
            size="sm"
            variant="soft"
            color="warning"
            className="rounded-full font-semibold whitespace-nowrap"
          >
            {accounts.prices.discontinued}
          </Chip>
        )}
      </span>
    ),
  },
]

export type PriceAction = "set" | "clear" | "block" | "open"

/** 행 행동 — 지금 상태에서 할 수 있는 것만(MA08과 같은 생각) */
export function priceActions(
  r: AccountPriceRow,
  mode: AccountOffer["mode"]
): RowMenuItem[] {
  const out: RowMenuItem[] = []
  if (r.offered)
    out.push({
      id: "set",
      label:
        r.contractPrice == null
          ? accounts.prices.actions.set
          : accounts.prices.actions.edit,
    })
  if (r.contractPrice != null)
    out.push({
      id: "clear",
      label: accounts.prices.actions.clear,
      danger: true,
    })
  if (mode === "all")
    out.push(
      r.offered
        ? { id: "block", label: accounts.prices.actions.block, danger: true }
        : { id: "open", label: accounts.prices.actions.open }
    )
  return out
}

export function PricesTable({
  data,
  query,
  mode,
  onAction,
}: {
  data: AccountPricePage
  query: { q?: string; field?: string; only?: AccountPriceFilter }
  /** 판매 가능 상품을 정한 방식 — 행 행동이 다르다 */
  mode: AccountOffer["mode"]
  onAction: (
    row: AccountPriceRow,
    action: PriceAction,
    opener: HTMLElement | null
  ) => void
}) {
  const columns: Column<AccountPriceRow>[] = [
    ...BASE_COLUMNS,
    {
      id: "actions",
      label: accounts.prices.columns.actions,
      cell: (r) => {
        const items = priceActions(r, mode)
        return items.length ? (
          <RowMenu
            label={accounts.prices.rowMenu(r.sku, r.name)}
            items={items}
            onAction={(id, opener) => onAction(r, id as PriceAction, opener)}
          />
        ) : (
          <span className="text-xs whitespace-nowrap text-muted">
            {accounts.prices.byCategory}
          </span>
        )
      },
    },
  ]
  const nav = useListNav()
  // 입력할 때마다 거르기(1.11.0 · 라) — 상품이 한 페이지(50)에 다 들면 브라우저에서 · 넘으면 0.3초 뒤 서버(주소 replace)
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
  const conds: Cond[] = [
    query.q
      ? [
          {
            key: "q",
            label: searchCondLabel(
              query.q,
              query.field &&
                PRODUCT_FIELD_LABEL[
                  query.field as keyof typeof PRODUCT_FIELD_LABEL
                ],
              accounts.filter.search
            ),
          },
        ]
      : [],
    query.only
      ? [
          {
            key: "only",
            label: accounts.filter.view(PRICE_FILTER_LABEL[query.only]),
          },
        ]
      : [],
  ].flat()
  const clear = (keys: string[]) =>
    nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  return (
    <>
      <Toolbar label={accounts.prices.toolbar.label}>
        <ToolbarSearch
          label={accounts.prices.toolbar.search}
          placeholder={accounts.prices.toolbar.placeholder}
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
          label={accounts.prices.toolbar.view}
          value={query.only}
          options={PRICE_FILTER_OPTIONS}
          onChange={(v) => nav.go({ only: v })}
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={inst.total}
        loading={false}
        unit={accounts.prices.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "only"])}
      />
      <div className="min-w-0">
        <DataTable
          label={accounts.detail.prices.title}
          columns={columns}
          rows={inst.rows.map((r) => ({ ...r, id: r.productId }))}
          loading={false}
          empty={
            <EmptyBlock
              icon={SearchX}
              title={accounts.prices.empty}
              action={{
                label: accounts.filter.reset,
                href: nav.hrefWith({ q: null, only: null }),
              }}
            />
          }
        />
      </div>
      {data.total > data.size && (
        <ListPagination
          page={data.page}
          size={data.size}
          total={data.total}
          unit={accounts.prices.unit}
        />
      )}
    </>
  )
}
