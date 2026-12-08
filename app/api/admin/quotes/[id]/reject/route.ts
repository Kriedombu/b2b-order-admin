import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { rejectQuote } from "@/lib/mock/trade"

// POST /api/admin/quotes/{id}/reject — 계약 adminRejectQuote(1.10.0 · 9-① — ReasonInput 사유 2-200자) · 409 QUOTE_CLOSED · QUOTE_ALREADY_CONVERTED · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    rejectQuote(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
