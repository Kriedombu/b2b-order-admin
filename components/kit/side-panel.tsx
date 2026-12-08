// 옆칸 — S4b 옆칸 1(HeroUI Card + Avatar + Chip): 상세 오른쪽 열(폭 320 — 두 열 분기는 1024).
//   요약 카드(제목 · 보조 줄 · 이름 | 값 목록) · 활동 카드(누가 · 무엇을 · 언제).
// 열린 판정 1(사용자 「진행해」 2026-10-21): **항목 아바타는 뺐다** — 아바타는 활동 기록의 「누가」(사람)에만.
// 시각은 lib/format.ts 한 꼴(2026-10-21 09:00). 서버 컴포넌트
import type { ReactNode } from "react"
import { Avatar, Card } from "@heroui/react"

import { formatDateTime } from "@/lib/format"
import { common } from "@/lib/copy/common"

/** 옆칸 열 — 카드들을 세로로. label: 화면 읽기 이름(「항목 요약과 활동」) */
export function AsidePanel({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <aside aria-label={label} className="flex w-full flex-col gap-4">
      {children}
    </aside>
  )
}

/** 요약 카드 — 이름 | 값(이름 열은 가장 긴 이름 폭 · 최대 10rem · 값까지 16px — 6차 고침 21 · 전: 5.5rem 고정) */
export function SummaryCard({
  title,
  meta,
  items,
}: {
  title: string
  /** 제목 아래 보조 줄(번호 등) */
  meta?: ReactNode
  items: { label: string; value: ReactNode }[]
}) {
  return (
    <Card className="gap-4">
      <Card.Header className="gap-0.5">
        <Card.Title className="[overflow-wrap:anywhere] break-keep">
          {title}
        </Card.Title>
        {meta && (
          <Card.Description className="tabular-nums">{meta}</Card.Description>
        )}
      </Card.Header>
      <Card.Content>
        <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          {items.map((it) => (
            <div key={it.label} className="contents">
              <dt className="text-muted">{it.label}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere] break-keep">
                {it.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card.Content>
    </Card>
  )
}

/** 사람 — 아바타(이름 첫 글자) + 이름. 요약 카드의 「담당」 같은 값에 */
export function Person({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2 [overflow-wrap:anywhere] break-keep">
      <Avatar size="sm" className="size-6 shrink-0 rounded-full">
        <Avatar.Fallback className="text-[11px]">
          {name.slice(0, 1)}
        </Avatar.Fallback>
      </Avatar>
      {name}
    </span>
  )
}

export type Activity = {
  /** 누가(사람 이름) — 아바타는 여기에만 */
  who: string
  /** 무엇을(「상태를 「완료」로 바꿈」) */
  what: string
  /** 언제(ISO 시각) */
  when: string
}

/** 활동 카드 — 최근 것부터. 비면 「아직 기록이 없습니다」 */
export function ActivityCard({
  title = common.activity.title,
  items,
}: {
  title?: string
  items: Activity[]
}) {
  return (
    <Card className="gap-3">
      <Card.Header>
        <Card.Title>{title}</Card.Title>
      </Card.Header>
      <Card.Content>
        {items.length === 0 ? (
          <p className="text-sm text-muted">{common.activity.empty}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {items.map((a, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <Avatar size="sm" className="size-7 shrink-0 rounded-full">
                  <Avatar.Fallback className="text-[11px]">
                    {a.who.slice(0, 1)}
                  </Avatar.Fallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="[overflow-wrap:anywhere] break-keep">
                    <span className="font-medium">{a.who}</span> {a.what}
                  </p>
                  <p className="text-xs text-muted tabular-nums">
                    {formatDateTime(a.when)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card.Content>
    </Card>
  )
}
