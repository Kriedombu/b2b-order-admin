// 상품 폼 값 — 서버 쪽(만들기 화면의 검토 상태 값)과 폼(브라우저)이 같이 쓴다. "use client" 파일에 두지 않는다(서버에서 값이 참조가 된다)
import { products } from "@/lib/copy/products"

export type ProductValues = {
  sku: string
  name: string
  categoryId: string
  spec: string
  material: string
  description: string
  packPer: number | null
  packUnit: string
  moq: number | null
  step: number | null
  listPrice: number | null
  stockQty: number | null
  lowStock: number | null
  flags: string[]
  /** 판매 중지로 등록(1.10.0 · 마-03 — 기본 꺼짐) */
  discontinued: boolean
  /** 공개 대상(1.10.0 · 요청서 2) — 기본 「전체」(결정 ③) */
  audience: "all" | "selected"
  audienceIds: string[]
}

export const EMPTY_PRODUCT: ProductValues = {
  sku: "",
  name: "",
  categoryId: "",
  spec: "",
  material: "",
  description: "",
  packPer: null,
  packUnit: products.form.defaultPackUnit,
  moq: 1,
  step: 1,
  listPrice: null,
  stockQty: 0,
  lowStock: 0,
  flags: ["returnable"],
  discontinued: false,
  audience: "all",
  audienceIds: [],
}
