import { REVIEW_MODE } from "@/components/review/mode"
import { ok, respond } from "@/lib/mock/http"
import { sentMails } from "@/lib/mock/mails"

// 시험 약속 「보낸 메일」 — 계약 adminTestListMails(x-test-only · 1.3.0). 판정 표 · 흐름이 초대 링크의 토큰을 여기서 읽는다(토큰은 메일 본문에만)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404
export function GET() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  return respond(ok(sentMails()))
}
