import type { NextRequest } from "next/server"

import type { PaymentQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { listPayments } from "@/lib/mock/trade"

// GET /api/admin/payments — 계약 adminListPayments(q · method · status · sort · page · size). 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    method: text("method"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as PaymentQuery
  return respond(
    listPayments(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
