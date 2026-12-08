import { bizState } from "@/lib/mock/biz"
import { createBanner, listBanners } from "@/lib/mock/content"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/banners — 계약 adminListBanners(정한 순서)
// POST /api/admin/banners — 계약 createBanner(맨 뒤). Idempotency-Key 필수 · 422
export async function GET(req: Request) {
  return respond(listBanners(await sessionCookie(), bizState(reviewOf(req))))
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(createBanner(cookie, body, req.headers.get("Idempotency-Key")))
}
