import { REVIEW_MODE } from "@/components/review/mode"
import { isHttps, jsonBody, problem, respond } from "@/lib/mock/http"
import { reviewLogin } from "@/lib/mock/session"

// 시험 약속 「시험 로그인」 — 계약 adminTestLogin(x-test-only). 게이트 · 캡처 · 점검 스크립트가 비밀번호 없이 세션을 얻는다(사용자 웹 app/api/review/login 꼴).
// 본문 { email? } → 204 + 세션 쿠키(HttpOnly). email이 없으면 첫 견본 계정. 틀린 횟수 · 잠금과 무관하다
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = (await jsonBody(req)) as { email?: unknown } | undefined
  const email = typeof body?.email === "string" ? body.email : undefined
  const cookie = reviewLogin(email, isHttps(req))
  if (!cookie)
    return respond(
      problem(
        400,
        "BAD_REQUEST",
        "요청이 올바르지 않습니다",
        "견본 계정 이메일(email)을 보내거나 본문을 비워 첫 견본 계정으로 로그인하십시오."
      )
    )
  return new Response(null, { status: 204, headers: { "set-cookie": cookie } })
}
