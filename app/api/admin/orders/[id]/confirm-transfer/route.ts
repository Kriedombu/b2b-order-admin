import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie, slow } from "@/lib/mock/http"
import { confirmTransfer } from "@/lib/mock/trade"

// POST /api/admin/orders/{id}/confirm-transfer — 계약 confirmTransfer(시험 약속 testStaffConfirmTransfer와 같은 칸) · 409 NOT_AWAITING_TRANSFER
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(
    confirmTransfer(
      cookie,
      id,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
