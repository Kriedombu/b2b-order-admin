import { jsonBody, respond, slow } from "@/lib/mock/http"
import { acceptInvite } from "@/lib/mock/session"

// POST /api/admin/invites/accept — 계약 adminAcceptInvite(1.3.0). 로그인 전 공개 주소(proxy.ts isPublic) · 세션 쿠키를 만들지 않는다
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  return respond(acceptInvite(body))
}
