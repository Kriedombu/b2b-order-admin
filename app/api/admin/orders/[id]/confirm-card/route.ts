import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { confirmCardPayment } from "@/lib/mock/trade"

// POST /api/admin/orders/{id}/confirm-card — 계약 adminConfirmCardPayment(1.8.0 B06 — 결제 대행사 조회는 검토 상태 pg_paid · pg_none · pg_mismatch · pg_down로 흉내)
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    confirmCardPayment(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
