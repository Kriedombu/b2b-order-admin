import { deleteCategory, updateCategory } from "@/lib/mock/catalog"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// PATCH · DELETE /api/admin/categories/{id} — 계약 adminUpdateCategory(이름 · 아이콘 · 자리) · adminDeleteCategory(상품이 있으면 409 CATEGORY_IN_USE)
type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateCategory(cookie, id, body, req.headers.get("Idempotency-Key"))
  )
}

export async function DELETE(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(deleteCategory(cookie, id, req.headers.get("Idempotency-Key")))
}
