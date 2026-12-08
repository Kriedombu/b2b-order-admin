// 셸 안 결과 — S4a 오류 안 2: 아이콘 자리 56 + 작은 숫자 + 문구 + 단추. 셸(사이드바 · 상단바)은 남는다.
// 권한 없는 메뉴를 눌렀을 때(403) · 쪽 자료 불러오기 실패(500)에 쓴다. 서버 컴포넌트
import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { common } from "@/lib/copy/common"

export function InlineResult({
  code,
  icon: Icon,
  title,
  body,
  children,
}: {
  /** 작게 보이는 숫자(「403」) — 앞에 숨은 글 「오류」 */
  code: string
  icon: LucideIcon
  title: string
  body: string
  /** 다음 할 일 단추 */
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-[420px] items-center justify-center px-4 py-12">
      <div className="flex max-w-[440px] flex-col items-center gap-2 text-center">
        <span
          aria-hidden
          className="grid size-14 place-items-center rounded-full border-2 border-separator text-muted"
        >
          <Icon className="size-6" />
        </span>
        <p className="text-xs font-medium text-muted tabular-nums">
          <span className="sr-only">{common.result.srError}</span>
          {code}
        </p>
        <h1 className="text-base font-medium text-foreground">{title}</h1>
        <p className="text-base text-muted">{body}</p>
        {children && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}
