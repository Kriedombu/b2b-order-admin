import { getAdmin, platformState, updateAdmin } from "@/lib/mock/admins"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { demoOn } from "@/lib/mock/demo"

// GET · PATCH /api/admin/staff/{id} — 계약 adminGetStaff · adminUpdateStaff(역할 · 비활성화). 최고 관리자만 · 자기 자신은 409 SELF_LOCKOUT
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(
    getAdmin(await sessionCookie(), id, platformState(reviewOf(req)))
  )
}

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateAdmin(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      platformState(reviewOf(req)),
      demoOn(reviewOf(req))
    )
  )
}
