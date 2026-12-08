import { suspendAccount } from "@/lib/mock/dealers"
import { demoOn } from "@/lib/mock/demo"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// POST /api/admin/accounts/{id}/suspend — 계약 adminSuspendAccount(1.10.0 · 8-① — 최고 관리자만). 200 · 400 · 403 · 404 · 409 ALREADY_SUSPENDED · 422
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    suspendAccount(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      demoOn(reviewOf(req))
    )
  )
}
