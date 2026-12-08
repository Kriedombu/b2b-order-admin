// 상품 상세(M05) — 연결층 getProduct · listCategories로 읽고 상호작용(구역 고치기 · 기본가 바꾸기 · 판매 중지)은 _components/product-detail.tsx.
// 없는 id는 셸 안 404. 빵부스러기 마지막 칸은 품번. 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 품명 · 규격 · 설명
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { PRODUCT_DETAIL_STATES } from "@/lib/admin"
import { getProduct, listCategories } from "@/lib/api/server-biz"
import { products } from "@/lib/copy/products"

import { audienceAccounts } from "../_components/audience-accounts"
import { ProductDetailView } from "../_components/product-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getProduct(id)
  return {
    title: products.detailTitle(r.ok ? `${r.data.sku} ${r.data.name}` : id),
  }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const st = reviewState(PRODUCT_DETAIL_STATES, sp.state)
  if (st === "loading") return <DetailSkeleton what={products.what} />
  const [r, c, accounts] = await Promise.all([
    getProduct(id, st),
    listCategories(),
    audienceAccounts(),
  ])
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: "/products", label: products.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={r.data.sku} />
      <ProductDetailView
        key={`${id}:${st}`}
        product={r.data}
        categories={c.ok ? c.data : []}
        accounts={accounts}
        review={st}
      />
    </>
  )
}
