import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { rejectClaim } from "@/lib/mock/trade"

// POST /api/admin/orders/{id}/claim/reject — 계약 adminRejectClaim(1.10.0 · 6-① — ReasonInput 사유 2-200자 · 요청 전 상태로) · 409 TRANSITION_NOT_ALLOWED · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    rejectClaim(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
