// 오류 쪽 틀 — 셸 밖 · S4b 오류 쪽 1(shadcn-admin): 큰 숫자 112/700 · 제목 16/500 · 설명 16 보조 글자 · 단추 둘(36 · 모서리 8).
// 404 · 403 · 500이 한 틀을 같이 쓴다(S4a 오류 1). 바탕은 쪽 회색(시안 2).
// 큰 숫자는 장식(aria-hidden) — 제목 앞 숨은 글 「오류 404 —」가 뜻을 전한다(낭독기가 「사백사」만 읽지 않게 — 기준 ⑥). 서버 컴포넌트
import type { ReactNode } from "react"
import { common } from "@/lib/copy/common"

/** 기본 문구 — 도메인을 모른다. 화면은 title · body로 바꾼다(필요한 권한 이름 등) */
export const ERROR_COPY = {
  "404": common.errorFrame.notFound,
  "403": common.errorFrame.forbidden,
  "500": common.errorFrame.server,
} as const
export type ErrorCode = keyof typeof ERROR_COPY

export function ErrorFrame({
  code,
  title,
  body,
  actions,
}: {
  code: ErrorCode
  title?: string
  body?: string
  actions: ReactNode
}) {
  const c = ERROR_COPY[code]
  return (
    <main className="flex min-h-[calc(var(--screen-h)-var(--review-h)-var(--demo-h))] items-center justify-center bg-page px-4 py-12">
      <div className="flex max-w-[400px] flex-col items-center gap-2 text-center">
        <p
          aria-hidden
          className="text-[112px] leading-none font-bold tracking-tight text-foreground tabular-nums"
        >
          {code}
        </p>
        <h1 className="mt-4 text-base font-medium text-foreground">
          <span className="sr-only">{common.errorFrame.srCode(code)}</span>
          {title ?? c.title}
        </h1>
        <p className="text-base text-muted">{body ?? c.body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          {actions}
        </div>
      </div>
    </main>
  )
}
