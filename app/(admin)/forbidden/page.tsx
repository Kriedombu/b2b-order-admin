// 셸 안 403 — 권한 없는 메뉴(자리표시 「담당」)를 눌렀을 때. 셸(사이드바 · 상단바)을 남기고 본문에 결과(S4a 오류 안 2):
// 무엇이 없어 못 하는지 + 홈. 화면마다 같은 꼴로 권한 이름을 적는다(InlineResult body)
import { Lock } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import { ERROR_COPY } from "@/components/kit/error-frame"
import { InlineResult } from "@/components/kit/result"
import { common } from "@/lib/copy/common"

export const metadata = { title: common.page.forbidden }

export default function Page() {
  return (
    <InlineResult
      code="403"
      icon={Lock}
      title={ERROR_COPY["403"].title}
      body={ERROR_COPY["403"].body}
    >
      <ButtonLink href="/">{common.action.home}</ButtonLink>
    </InlineResult>
  )
}
