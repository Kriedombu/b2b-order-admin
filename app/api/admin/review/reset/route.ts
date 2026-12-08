import { REVIEW_MODE } from "@/components/review/mode"
import { resetPlatform } from "@/lib/mock/session"
import { resetState } from "@/lib/mock/store"

// 시험 약속 「목 리셋」 — 계약 adminTestReset(x-test-only). 업무 목(거래처 · 상품 · 주문 … — lib/mock/store.ts) · 계정표 · 감사 기록을 처음으로 ·
// 로그인 틀린 횟수 · 잠금을 지운다(세션은 남긴다 — 검토하던 사람이 쫓겨나지 않게). 흐름 · 캡처 게이트가 부른다
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404
export function POST() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  resetState()
  resetPlatform()
  return new Response(null, { status: 204 })
}
