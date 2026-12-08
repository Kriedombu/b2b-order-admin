// 검토 막대 — 화면 디자인이 아니라 검토 도구다: 이 화면의 상태 스위치(?state= 링크) · 목 리셋.
// 검토 모드(개발 서버 · 검토 빌드)에서만 그린다. 일반 빌드에서는 아무것도 남지 않는다.
// 쓰는 쪽(레이아웃)이 화면별 상태 목록(lib/admin.ts REVIEW_SCREENS)을 넘긴다 — 이 부품에는 도메인이 없다
import { Suspense } from "react"

import { REVIEW_MODE } from "./mode"
import { ReviewBarClient, type ReviewBarProps } from "./review-bar-client"

export type { ReviewBarProps }

export function ReviewBar(props: ReviewBarProps) {
  if (!REVIEW_MODE) return null
  return (
    <Suspense fallback={null}>
      <ReviewBarClient {...props} />
    </Suspense>
  )
}
