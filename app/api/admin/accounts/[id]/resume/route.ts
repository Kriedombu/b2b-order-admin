import { resumeAccount } from "@/lib/mock/dealers"
import { respond, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/admin/accounts/{id}/resume — 계약 adminResumeAccount(1.10.0 · 8-① — 최고 관리자만). 200 · 403 · 404 · 409 NOT_SUSPENDED
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(resumeAccount(cookie, id, req.headers.get("Idempotency-Key")))
}
