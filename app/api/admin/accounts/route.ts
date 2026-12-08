import type { NextRequest } from "next/server"

import type { AccountQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { listAccounts } from "@/lib/mock/dealers"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/accounts — 계약 adminListAccounts. 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    // 검색 칸(1.11.0 · 라)
    field: text("field"),
    grade: text("grade"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as AccountQuery
  return respond(
    listAccounts(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
