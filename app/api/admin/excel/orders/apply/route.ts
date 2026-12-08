import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { applyOrderImport } from "@/lib/mock/imports"

// POST /api/admin/excel/orders/apply — 계약 adminApplyOrderImport(token · 키 필수 · 전부 또는 아무것도) · 403 IMPORT_FORBIDDEN · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    applyOrderImport(cookie, body, req.headers.get("Idempotency-Key"))
  )
}
