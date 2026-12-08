import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { offerQuote } from "@/lib/mock/trade"

// POST /api/admin/quotes/{id}/offer — 계약 offerQuote(QuoteOffer · 시험 약속 testStaffOfferQuote와 같은 칸) · 409 QUOTE_ALREADY_CONVERTED · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    offerQuote(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
