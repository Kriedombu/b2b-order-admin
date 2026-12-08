import { bizState } from "@/lib/mock/biz"
import { getAccount, updateAccount } from "@/lib/mock/dealers"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/accounts/{id} — 계약 adminGetAccount. 승인 전 · 반려 · 없는 id는 404
// PATCH — 계약 adminUpdateAccount(회사 칸 넷 · 사유 — v1.1). 200 · 400 · 404 · 422
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getAccount(await sessionCookie(), id, bizState(reviewOf(req))))
}

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateAccount(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
