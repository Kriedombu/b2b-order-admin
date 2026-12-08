import { exportOrders } from "@/lib/mock/excel"
import { jsonBody, reviewOf, sessionCookie, slow } from "@/lib/mock/http"

import { csvResponse } from "../csv"

// POST /api/admin/excel/orders — 계약 adminExportOrders(개인정보 — 최고 관리자만 · 비밀번호 다시 확인 · 주문 목록 거르기 그대로)
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return csvResponse(exportOrders(cookie, body, reviewOf(req)), "주문")
}
