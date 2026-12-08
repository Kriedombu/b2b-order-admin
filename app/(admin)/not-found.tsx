// 셸 안 404 — (admin) 안에서 notFound()를 던질 때(상세의 없는 id 등). 셸(사이드바 · 상단바)을 남기고 본문에 결과(S4a 오류 안 2) — forbidden/page.tsx와 같은 꼴.
// 맞는 경로가 없는 주소는 이 경계까지 오지 않는다(루트 app/not-found.tsx — 셸 밖 · 세션이 없으면 proxy.ts가 먼저 로그인으로)
import { FileQuestion } from "lucide-react"

import { BackButton } from "@/components/kit/nav-buttons"
import { ERROR_COPY } from "@/components/kit/error-frame"
import { InlineResult } from "@/components/kit/result"

export default function NotFound() {
  return (
    <InlineResult
      code="404"
      icon={FileQuestion}
      title={ERROR_COPY["404"].title}
      body={ERROR_COPY["404"].body}
    >
      <BackButton />
    </InlineResult>
  )
}
