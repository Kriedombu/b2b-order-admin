import {
  isHttps,
  jsonBody,
  respond,
  sessionCookie,
  slow,
} from "@/lib/mock/http"
import { createSession, deleteSession } from "@/lib/mock/session"

// POST /api/admin/session — 계약 adminCreateSession(로그인). 204 + 세션 쿠키 · 401 남은 시도 · 429 잠금(Retry-After)
// DELETE /api/admin/session — 계약 adminDeleteSession(로그아웃). 세션이 없어도 204
// 경로 보호(proxy.ts)가 세션 없이 들이는 API는 이것뿐이다(로그인 · 로그아웃)
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  return respond(createSession(body, isHttps(req)))
}

export async function DELETE(req: Request) {
  return respond(deleteSession(await sessionCookie(), isHttps(req)))
}
