import { bizState } from "@/lib/mock/biz"
import { answerInquiry } from "@/lib/mock/content"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// POST /api/admin/inquiries/{id}/answer — 계약 answerInquiry(쓰기 · 고치기 — 고친 때가 남는다) · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    answerInquiry(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
