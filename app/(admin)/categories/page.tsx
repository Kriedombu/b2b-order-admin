// 분류(M05) — 거래처 화면의 분류 칩 · 판매 가능 상품(고른 분류만)의 단위. 서버 컴포넌트: 연결층 listCategories로 읽고
// 더하기 · 고치기 · 자리 옮기기 · 지우기는 _components/categories-view.tsx. 검토 상태(?state=): loading · error
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { CATEGORY_STATES } from "@/lib/admin"
import { listCategories } from "@/lib/api/server-biz"
import { CATEGORIES_DESCRIPTION } from "@/lib/b2b"
import { categories } from "@/lib/copy/categories"

import { CategoriesView } from "./_components/categories-view"

export const metadata = { title: categories.title }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(CATEGORY_STATES, (await searchParams).state)
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        <CategoriesView categories={[]} loading />
      </div>
    )
  const r = await listCategories(st)
  return (
    <div className="flex flex-col gap-5">
      {r.ok ? (
        <CategoriesView categories={r.data} />
      ) : (
        <>
          <PageHead
            title={categories.title}
            description={CATEGORIES_DESCRIPTION}
          />
          <Card role="region" aria-label={categories.region}>
            <CardProblem problem={r.problem} />
          </Card>
        </>
      )}
    </div>
  )
}
