import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, problem, respond } from "@/lib/mock/http"
import { requoteForReview } from "@/lib/mock/trade"

// 목 전용 시험 도구(계약 밖 · 1.11.0 · 가) — 거래처의 「같은 품목으로 다시 요청」(사용자 웹 연산 requoteQuote)을 목에서 흉내.
// 어드민 목에는 거래처 세션이 없어, 판정 표 · 흐름이 「다시 요청된 견적」을 줄 안에서 만들 때 쓴다(고정 데이터는 바꾸지 않는다).
// 본문 { quoteId, memo? } → 201 { id, number } · 거절은 백엔드 requoteQuote와 같은 차례 · 글. 백엔드 판은 이 주소를 쓰지 않고
// 백엔드 시험 로그인 + POST /api/quotes/{id}/requote를 직접 부른다(scripts/lib/buyer.mjs)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = (await jsonBody(req)) as
    { quoteId?: unknown; memo?: unknown } | undefined
  if (typeof body?.quoteId !== "string")
    return respond(
      problem(
        400,
        "BAD_REQUEST",
        "요청이 올바르지 않습니다",
        "다시 요청할 견적(quoteId)을 보내 주십시오."
      )
    )
  const memo = typeof body.memo === "string" ? body.memo : null
  return respond(requoteForReview(body.quoteId, memo))
}
