import { bizState } from "@/lib/mock/biz"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { getSettings, updateSettings } from "@/lib/mock/settings"

// GET · PATCH /api/admin/settings — 계약 adminGetSettings · updateSettings(보낸 칸만 · 범위 밖 422)
export async function GET(req: Request) {
  return respond(getSettings(await sessionCookie(), bizState(reviewOf(req))))
}

export async function PATCH(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    updateSettings(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
