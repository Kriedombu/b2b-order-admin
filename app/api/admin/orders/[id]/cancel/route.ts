import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { cancelOrderByStaff } from "@/lib/mock/trade"

// POST /api/admin/orders/{id}/cancel — 계약 adminCancelOrder(1.8.0 Q09 — 최고 관리자만 · 카드는 검토 상태 pg_fail · pg_down로 결제 대행사 거절 · 응답 없음)
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    cancelOrderByStaff(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
