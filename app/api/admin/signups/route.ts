import type { NextRequest } from "next/server"

import type { SignupQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { listSignups } from "@/lib/mock/signups"

// GET /api/admin/signups — 계약 adminListSignups. 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    // 검색 칸(1.11.0 · 라)
    field: text("field"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as SignupQuery
  return respond(
    listSignups(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
