import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { platformState, updateMe } from "@/lib/mock/admins"
import { getMe } from "@/lib/mock/session"

// GET /api/admin/me — 계약 adminGetMe. 세션이 없거나 끝났으면 401
// PATCH /api/admin/me — 계약 adminUpdateMe(이름). 422 칸 오류
export async function GET() {
  return respond(getMe(await sessionCookie()))
}

export async function PATCH(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    updateMe(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      platformState(reviewOf(req))
    )
  )
}
