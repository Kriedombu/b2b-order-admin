import { bizState } from "@/lib/mock/biz"
import { getDashboard } from "@/lib/mock/dashboard"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/dashboard — 계약 adminGetDashboard(처리할 일 · 오늘 · 이번 달 매출)
export async function GET(req: Request) {
  return respond(getDashboard(await sessionCookie(), bizState(reviewOf(req))))
}
