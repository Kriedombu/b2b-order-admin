import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"
import { getSignup } from "@/lib/mock/signups"

// GET /api/admin/signups/{id} — 계약 adminGetSignup. 승인된 계정 · 없는 id는 404
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getSignup(await sessionCookie(), id, bizState(reviewOf(req))))
}
