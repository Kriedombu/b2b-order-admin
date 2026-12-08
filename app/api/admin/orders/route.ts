import type { NextRequest } from "next/server"

import type { OrderQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { listOrders } from "@/lib/mock/trade"

// GET /api/admin/orders — 계약 adminListOrders(q · status · method · from · to · sort · page · size). 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    accountId: text("accountId"),
    status: text("status"),
    method: text("method"),
    from: text("from"),
    to: text("to"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as OrderQuery
  return respond(
    listOrders(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
