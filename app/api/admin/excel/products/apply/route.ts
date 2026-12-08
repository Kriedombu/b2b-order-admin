import { applyProductUpload } from "@/lib/mock/excel"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/admin/excel/products/apply — 계약 adminApplyProductUpload(token · 키 필수) · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    applyProductUpload(cookie, body, req.headers.get("Idempotency-Key"))
  )
}
