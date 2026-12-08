import { bizState } from "@/lib/mock/biz"
import { setAccountPricing } from "@/lib/mock/dealers"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// POST /api/admin/accounts/{id}/pricing — 계약 setAccountPricing(보낸 칸만). 200 · 400 · 404 · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    setAccountPricing(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
