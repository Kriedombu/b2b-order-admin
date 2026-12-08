// 상품 · 재고 목록(M05 · R20 · R21) — 꼴은 거래처 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · category · stock · sale · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listProducts로 읽는다. 분류 거르기의 보기는 listCategories.
// 상호작용은 _components/products-list.tsx. 검토 상태(?state=): empty · none · loading · error · long · many
import { Card } from "@heroui/react"
import { Plus } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { PRODUCT_LIST_STATES } from "@/lib/admin"
import { listCategories, listProducts } from "@/lib/api/server-biz"
import type { AdminProductPage, ProductQuery } from "@/lib/api/types"
import {
  isProductSort,
  isSaleFilter,
  isStockLevel,
  PRODUCT_SORT_DEFAULT,
  SALE_LABEL,
  STOCK_LABEL,
  isProductField,
  PRODUCT_FIELD_LABEL,
  searchCondLabel,
} from "@/lib/b2b"
import { products } from "@/lib/copy/products"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { ProductsCsvLink } from "./_components/products-csv-link"
import { ProductsList, type EmptyKind } from "./_components/products-list"

export const metadata = { title: products.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AdminProductPage = {
  items: [],
  page: 1,
  size: PAGE_SIZE,
  total: 0,
}
// 검토 상태 none — 보이기용 걸린 조건(풀면 /products)
const FAKE_CONDS: Cond[] = [
  { key: "stock", label: products.list.conds.stock(STOCK_LABEL.out) },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(PRODUCT_LIST_STATES, sp.state)
  const c = await listCategories()
  const cats = c.ok ? c.data : []
  const category = one(sp.category)
  const stock = one(sp.stock)
  const sale = one(sp.sale)
  const sort = one(sp.sort)
  const field = one(sp.field)
  const query = {
    q: one(sp.q)?.slice(0, 50),
    // 검색 칸(1.11.0 · 라 — 전체는 주소에서 뺀다)
    field: isProductField(field) && field !== "all" ? field : undefined,
    category: cats.some((x) => x.id === category) ? category : undefined,
    stock: isStockLevel(stock) ? stock : undefined,
    sale: isSaleFilter(sale) ? sale : undefined,
    sort: isProductSort(sort) ? sort : PRODUCT_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies ProductQuery
  const loading = st === "loading"
  const r = await listProducts(query, st)

  const catName = cats.find((x) => x.id === query.category)?.name
  const conds: Cond[] = [
    query.q
      ? [
          {
            key: "q",
            label: searchCondLabel(
              query.q,
              query.field && PRODUCT_FIELD_LABEL[query.field],
              products.list.conds.q
            ),
          },
        ]
      : [],
    catName
      ? [{ key: "category", label: products.list.conds.category(catName) }]
      : [],
    query.stock
      ? [
          {
            key: "stock",
            label: products.list.conds.stock(STOCK_LABEL[query.stock]),
          },
        ]
      : [],
    query.sale
      ? [
          {
            key: "sale",
            label: products.list.conds.sale(SALE_LABEL[query.sale]),
          },
        ]
      : [],
  ].flat()
  const fake = st === "none" && conds.length === 0
  const shown = fake ? FAKE_CONDS : conds
  let emptyKind: EmptyKind | undefined
  if (r.ok && r.data.items.length === 0)
    emptyKind =
      r.data.total > 0 ? "page" : shown.length === 0 ? "first" : "none"

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title={products.title}
        description={products.list.description}
        actions={
          <>
            {/* 지금 거르기 그대로 CSV(MA13) — 올리기 양식과 같은 머리 줄 · 누르면 알림 · 검색 칸 안내는 단추 바로 아래(7차 #11) */}
            <ProductsCsvLink
              href={`/api/admin/excel/products?${new URLSearchParams(
                Object.entries({
                  q: query.q,
                  category: query.category,
                  stock: query.stock,
                  sale: query.sale,
                }).filter((e): e is [string, string] => !!e[1])
              )}`}
              fieldNote={!!(query.q && query.field)}
            />
            <ButtonLink href="/products/new">
              <Plus aria-hidden />
              {products.create}
            </ButtonLink>
          </>
        }
      />
      <Card role="region" aria-label={products.list.label} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <ProductsList
            data={loading ? EMPTY : r.data}
            query={query}
            categories={cats.map((x) => ({ id: x.id, label: x.name }))}
            conds={shown}
            fake={fake}
            emptyKind={emptyKind}
            loading={loading}
          />
        )}
      </Card>
    </div>
  )
}
