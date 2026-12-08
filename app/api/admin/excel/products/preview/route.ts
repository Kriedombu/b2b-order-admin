import { bizState } from "@/lib/mock/biz"
import { previewProductUpload } from "@/lib/mock/excel"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// POST /api/admin/excel/products/preview — 계약 adminPreviewProductUpload(CSV → 줄마다 새로 · 바뀜 · 그대로 · 오류 + token) · 422 file
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(previewProductUpload(cookie, body, bizState(reviewOf(req))))
}
