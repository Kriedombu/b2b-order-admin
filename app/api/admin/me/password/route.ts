import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { demoOn } from "@/lib/mock/demo"
import { changePassword, platformState } from "@/lib/mock/admins"

// POST /api/admin/me/password — 계약 adminChangePassword. 204(이 세션은 남고 다른 세션은 끝남) · 422(current · next)
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    changePassword(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      platformState(reviewOf(req)),
      demoOn(reviewOf(req))
    )
  )
}
