import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie, slow } from "@/lib/mock/http"
import { PRICE_UPLOAD_MAX_BYTES } from "@/lib/b2b"
import { readCsvForm } from "@/lib/mock/import-engine"
import { previewPriceImport } from "@/lib/mock/imports"

// POST /api/admin/excel/prices/preview — 계약 adminPreviewPriceImport(multipart file — CSV 바이트 · UTF-8 먼저 · 깨지면 CP949) · 422 file
export async function POST(req: Request) {
  const [cookie, form] = await Promise.all([
    sessionCookie(),
    readCsvForm(req, PRICE_UPLOAD_MAX_BYTES),
  ])
  await slow()
  return respond(previewPriceImport(cookie, form, bizState(reviewOf(req))))
}
