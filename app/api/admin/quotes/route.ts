import type { NextRequest } from "next/server"

import type { QuoteQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { listQuotes } from "@/lib/mock/trade"

// GET /api/admin/quotes — 계약 adminListQuotes(q · status · sort · page · size). 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as QuoteQuery
  return respond(
    listQuotes(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
