// 머리 띠가 있는 카드 — 대시보드 구역(추이 · 처리할 일 · 최근 기록) · 표를 담는 판.
//   ┌ 제목(h2 16/600)                [행동 자리] ┐  ← 머리 띠: 위아래 16 · 아래 1px 구분선([FA] card-header)
//   │ 몸통(flush면 여백 없이 — 표 · 목록)         │
// 카드 꼴은 app/globals.css .card(시안 2 — 흰 바탕 · 그림자 · 모서리 12). 서버 컴포넌트
import type { ReactNode } from "react"
import { Card } from "@heroui/react"

import { cn } from "@/lib/utils"

export function Panel({
  title,
  titleId,
  actions,
  flush,
  className,
  children,
}: {
  title: string
  /** 제목 id — 몸통이 aria-labelledby로 이름을 받을 때 */
  titleId?: string
  actions?: ReactNode
  /** 몸통 여백 없음(표 · 줄 목록이 판 끝까지) */
  flush?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn("gap-0 p-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-separator px-4 py-4">
        <h2 id={titleId} className="text-base/6 font-semibold text-foreground">
          {title}
        </h2>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("min-w-0", !flush && "px-4 pt-4 pb-3")}>
        {children}
      </div>
    </Card>
  )
}
