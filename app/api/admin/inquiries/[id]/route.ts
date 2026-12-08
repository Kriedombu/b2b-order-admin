import { bizState } from "@/lib/mock/biz"
import { getInquiry } from "@/lib/mock/content"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/inquiries/{id} — 계약 adminGetInquiry
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getInquiry(await sessionCookie(), id, bizState(reviewOf(req))))
}
