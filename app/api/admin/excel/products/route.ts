import type { NextRequest } from "next/server"

import type { ProductQuery } from "@/lib/api/types"
import { exportProducts } from "@/lib/mock/excel"
import { sessionCookie } from "@/lib/mock/http"

import { csvResponse } from "../csv"

// GET /api/admin/excel/products — 계약 adminExportProducts(상품 목록 거르기 그대로 · 올리기 양식과 같은 머리 줄 · UTF-8 CSV)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const query = {
    q: text("q"),
    category: text("category"),
    stock: text("stock"),
    sale: text("sale"),
  } as ProductQuery
  return csvResponse(exportProducts(await sessionCookie(), query), "상품")
}
