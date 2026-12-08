import type { NextRequest } from "next/server"

import type { AccountPriceQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { listAccountPrices } from "@/lib/mock/dealers"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/accounts/{id}/prices — 계약 adminListAccountPrices. 조건이 틀리면 400
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    // 검색 칸(1.11.0 · 라)
    field: text("field"),
    category: text("category"),
    only: text("only"),
    page: num("page"),
    size: num("size"),
  } as AccountPriceQuery
  return respond(
    listAccountPrices(await sessionCookie(), id, query, bizState(reviewOf(req)))
  )
}
