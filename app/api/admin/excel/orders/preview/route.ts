import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie, slow } from "@/lib/mock/http"
import { readCsvForm } from "@/lib/mock/import-engine"
import { previewOrderImport } from "@/lib/mock/imports"

// POST /api/admin/excel/orders/preview — 계약 adminPreviewOrderImport(multipart file — CSV 바이트 · UTF-8 먼저 · 깨지면 CP949) · 422 file
// (POST /api/admin/excel/orders는 주문 내려받기 — 그대로)
export async function POST(req: Request) {
  const [cookie, form] = await Promise.all([sessionCookie(), readCsvForm(req)])
  await slow()
  return respond(previewOrderImport(cookie, form, bizState(reviewOf(req))))
}
