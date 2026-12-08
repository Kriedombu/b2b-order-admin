import type { NextRequest } from "next/server"

import { sessionCookie } from "@/lib/mock/http"
import { exportPrices } from "@/lib/mock/imports"

import { csvResponse } from "../csv"

// GET /api/admin/excel/prices — 계약 adminExportPrices(공급가 올리기 양식 · accountId면 그 거래처가 살 수 있는 상품 전부 · UTF-8 CSV · 운영자도)
export async function GET(req: NextRequest) {
  const accountId = req.nextUrl.searchParams.get("accountId") ?? undefined
  return csvResponse(exportPrices(await sessionCookie(), accountId), "공급가")
}
