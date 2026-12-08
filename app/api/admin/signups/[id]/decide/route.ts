import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { decideSignup } from "@/lib/mock/signups"

// POST /api/admin/signups/{id}/decide — 계약 decideSignup(승인 · 반려). 200 · 404 · 409 SIGNUP_NOT_PENDING · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    decideSignup(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
