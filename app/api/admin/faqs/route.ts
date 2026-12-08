import { bizState } from "@/lib/mock/biz"
import { createFaq, listFaqs } from "@/lib/mock/content"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/faqs — 계약 adminListFaqs(정한 순서)
// POST /api/admin/faqs — 계약 createFaq(맨 뒤). Idempotency-Key 필수 · 422
export async function GET(req: Request) {
  return respond(listFaqs(await sessionCookie(), bizState(reviewOf(req))))
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(createFaq(cookie, body, req.headers.get("Idempotency-Key")))
}
