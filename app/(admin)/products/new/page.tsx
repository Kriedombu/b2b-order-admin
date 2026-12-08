// 상품 만들기(M05) — 폼은 _components/product-form.tsx(브라우저)가 그린다. 분류 고르기의 보기는 listCategories.
// 검토 상태(?state=): invalid → 틀린 값을 미리 채우고 처음부터 요약 + 칸 오류 · error → 저장이 500
import type { Metadata } from "next"

import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { PRODUCT_CREATE_STATES } from "@/lib/admin"
import { listCategories } from "@/lib/api/server-biz"
import type { FieldError } from "@/lib/api/types"
import { products } from "@/lib/copy/products"

import { audienceAccounts } from "../_components/audience-accounts"
import { ProductForm } from "../_components/product-form"
import { EMPTY_PRODUCT, type ProductValues } from "../_components/values"

export const metadata: Metadata = { title: products.create }

const INVALID: ProductValues = {
  ...EMPTY_PRODUCT,
  sku: "bx-01",
  packPer: 10,
  moq: 3,
  step: 2,
  listPrice: 5000,
}
// 틀린 값의 칸 오류 — 목(POST /admin/products 422)이 같은 값에 돌려주는 글 그대로(검토 보기용 — 화면은 목을 부르지 않는다)
const INVALID_ERRORS: FieldError[] = [
  { field: "sku", message: products.form.reviewErrors.sku },
  { field: "name", message: products.form.reviewErrors.name },
  { field: "spec", message: products.form.reviewErrors.spec },
  { field: "categoryId", message: products.form.reviewErrors.categoryId },
  { field: "moq", message: products.form.reviewErrors.moq },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, c, accounts] = await Promise.all([
    searchParams,
    listCategories(),
    audienceAccounts(),
  ])
  const st = reviewState(PRODUCT_CREATE_STATES, sp.state)
  return (
    <>
      <SetCrumb label={products.form.crumb} />
      <ProductForm
        key={st ?? "base"}
        initial={st === "invalid" ? INVALID : EMPTY_PRODUCT}
        errors={st === "invalid" ? INVALID_ERRORS : undefined}
        categories={
          c.ok ? c.data.map((x) => ({ id: x.id, label: x.name })) : []
        }
        accounts={accounts}
        review={st}
      />
    </>
  )
}
