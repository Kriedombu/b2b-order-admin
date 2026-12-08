import type { NextRequest } from "next/server"

import { sessionCookie } from "@/lib/mock/http"
import { exportStats } from "@/lib/mock/stats"

import { csvResponse } from "../../excel/csv"

// GET /api/admin/stats/export — 계약 adminExportStats(1.10.0 · 13-② — adminGetStats와 같은 매개변수 · CSV · 운영자도 · 결정 ⑫)
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const query = {
    unit: p.get("unit") ?? undefined,
    sort: p.get("sort") ?? undefined,
    from: p.get("from") ?? undefined,
    to: p.get("to") ?? undefined,
  }
  return csvResponse(exportStats(await sessionCookie(), query), "통계")
}
