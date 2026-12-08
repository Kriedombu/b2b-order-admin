import { deleteGrade, updateGrade } from "@/lib/mock/grades"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// PATCH · DELETE /api/admin/grades/{id} — 계약 updateGrade · deleteGrade(거래처가 있으면 409 GRADE_IN_USE)
type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateGrade(cookie, id, body, req.headers.get("Idempotency-Key"))
  )
}

export async function DELETE(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(deleteGrade(cookie, id, req.headers.get("Idempotency-Key")))
}
