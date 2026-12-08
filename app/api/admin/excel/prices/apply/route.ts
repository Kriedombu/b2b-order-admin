import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { applyPriceImport } from "@/lib/mock/imports"

// POST /api/admin/excel/prices/apply — 계약 adminApplyPriceImport(token · 키 필수) · 403 IMPORT_FORBIDDEN · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    applyPriceImport(cookie, body, req.headers.get("Idempotency-Key"))
  )
}
