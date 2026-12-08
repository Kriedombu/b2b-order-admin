import { platformState, resendInvite } from "@/lib/mock/admins"
import { respond, reviewOf, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/admin/staff/{id}/invite — 계약 adminResendInvite(1.3.0). 최고 관리자만 · 초대됨 계정만(아니면 409 NOT_INVITED)
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(
    resendInvite(
      cookie,
      id,
      req.headers.get("Idempotency-Key"),
      platformState(reviewOf(req))
    )
  )
}
