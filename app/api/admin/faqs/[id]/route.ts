import { deleteFaq, updateFaq } from "@/lib/mock/content"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// PATCH · DELETE /api/admin/faqs/{id} — 계약 updateFaq(보낸 칸만 · 자리) · deleteFaq
type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateFaq(cookie, id, body, req.headers.get("Idempotency-Key"))
  )
}

export async function DELETE(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(deleteFaq(cookie, id, req.headers.get("Idempotency-Key")))
}
