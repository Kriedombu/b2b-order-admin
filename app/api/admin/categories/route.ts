import { createCategory, listCategories } from "@/lib/mock/catalog"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// GET /api/admin/categories — 계약 adminListCategories(정한 순서 · 상품 수)
// POST /api/admin/categories — 계약 adminCreateCategory. Idempotency-Key 필수 · 422
export async function GET() {
  return respond(listCategories(await sessionCookie()))
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    createCategory(cookie, body, req.headers.get("Idempotency-Key"))
  )
}
