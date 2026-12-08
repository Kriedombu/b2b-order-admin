// 플랫폼 쪽(관리자 계정 · 감사 기록)을 못 불러왔을 때. 서버 컴포넌트
//  - ForbiddenBody: 셸 안 403 — 권한 없는 역할이 주소로 바로 들어왔을 때(메뉴는 숨김). 무엇이 없어 못 하는지(목의 problem.detail) + 홈
//  - CardProblem: 카드 안 실패(500 · 연결) — 이유 + 「다시 시도」. 코드값은 보이지 않는다
import { CircleAlert, Lock } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import { RetryButton } from "@/components/kit/nav-buttons"
import { InlineResult } from "@/components/kit/result"
import type { Problem } from "@/lib/api/types"
import { common } from "@/lib/copy/common"

export function ForbiddenBody({ problem }: { problem: Problem }) {
  return (
    <InlineResult
      code="403"
      icon={Lock}
      title={problem.title}
      body={problem.detail ?? common.problem.forbidden}
    >
      <ButtonLink href="/">{common.action.home}</ButtonLink>
    </InlineResult>
  )
}

export function CardProblem({
  problem,
  id,
}: {
  problem: Problem
  /** 제목 id(aria-labelledby) — 한 쪽에 둘 이상이면 다르게 */
  id?: string
}) {
  const hid = id ?? "card-problem-title"
  return (
    <section
      role="alert"
      aria-labelledby={hid}
      className="flex min-h-60 flex-col items-center justify-center gap-2 px-4 py-10 text-center"
    >
      <CircleAlert aria-hidden className="size-6 text-muted" />
      <h2 id={hid} className="text-base font-semibold text-foreground">
        {problem.title}
      </h2>
      <p className="max-w-md text-sm text-muted">{problem.detail}</p>
      <div className="mt-2">
        <RetryButton action="refresh" />
      </div>
    </section>
  )
}
