import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { getQuote } from "@/lib/mock/trade"

// GET /api/admin/quotes/{id} — 계약 adminGetQuote(요청 품목 · 지금 거래처 가격 · 견적서 · 전환 현황)
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getQuote(await sessionCookie(), id, bizState(reviewOf(req))))
}
