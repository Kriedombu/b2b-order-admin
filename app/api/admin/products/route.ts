import type { NextRequest } from "next/server"

import type { ProductQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { createProduct, listProducts } from "@/lib/mock/catalog"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/products — 계약 adminListProducts. 조건이 틀리면 400
// POST /api/admin/products — 계약 adminCreateProduct. Idempotency-Key 필수 · 409 SKU_TAKEN · 422
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    // 검색 칸(1.11.0 · 라)
    field: text("field"),
    category: text("category"),
    stock: text("stock"),
    sale: text("sale"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as ProductQuery
  return respond(
    listProducts(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    createProduct(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
