import type { NextRequest } from "next/server"

import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { getStats } from "@/lib/mock/stats"

// GET /api/admin/stats — 계약 adminGetStats(unit · sort · from · to). 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const query = {
    unit: p.get("unit") ?? undefined,
    sort: p.get("sort") ?? undefined,
    // 1.10.0 · 13-① — 고른 기간(둘 다 · 한국 날짜)
    from: p.get("from") ?? undefined,
    to: p.get("to") ?? undefined,
  }
  return respond(
    getStats(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
