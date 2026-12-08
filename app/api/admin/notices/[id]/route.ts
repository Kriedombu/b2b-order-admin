import { bizState } from "@/lib/mock/biz"
import { deleteNotice, getNotice, updateNotice } from "@/lib/mock/content"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET · PATCH · DELETE /api/admin/notices/{id} — 계약 adminGetNotice · updateNotice(보낸 칸만) · deleteNotice
type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getNotice(await sessionCookie(), id))
}

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateNotice(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}

export async function DELETE(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(deleteNotice(cookie, id, req.headers.get("Idempotency-Key")))
}
