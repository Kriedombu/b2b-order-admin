// 숫자 타일 — S4b 숫자 타일 2(Polaris): 한 판(Card)을 칸으로 나누고 칸 전체가 링크(목록 거르기 주소). 칸 높이 102 · 칸 초점 2px.
// 1열(360) · 2×2(640~) · 4칸(1024~) 전환은 칸 테두리로(Separator 대신).
// 표현은 시안 2: 이름은 상태색 옅은 배지(tone — [TA] 배지 쌍 · 진행만 [FA]) · 값 [TA] 30/700 줄 38 · 아래 「전체의 n%」(셈한 값 — 지난 기간 값이 없어 증감 대신).
// 서버 컴포넌트
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { Card } from "@heroui/react"

import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

import type { StatusColor } from "./status-badge"
import { common } from "@/lib/copy/common"

export type Tile = {
  id: string
  label: string
  count: number
  /** 칸을 누르면 갈 곳(목록 거르기 주소) */
  href: string
  /** 이름 배지 색 — 상태 배지와 같은 쌍 */
  tone?: StatusColor
}

const BADGE: Record<StatusColor, string> = {
  accent: "bg-accent-soft text-accent-soft-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  danger: "bg-danger-soft text-danger-soft-foreground",
  default: "bg-default-soft text-default-soft-foreground",
}

const CELL =
  "flex h-full min-h-[102px] flex-col items-start gap-1 rounded-[var(--field-radius)] px-4 py-3 outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-focus"

export function StatTiles({
  tiles,
  total,
  label,
  unit = common.unit.count,
}: {
  tiles: Tile[]
  /** 「전체의 n%」의 전체 — 없으면 그 줄을 그리지 않는다 */
  total?: number
  /** 목록 이름(화면 읽기) — 「상태별 건수」 */
  label: string
  unit?: string
}) {
  return (
    <Card>
      <ul
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        aria-label={label}
      >
        {tiles.map((t, i) => {
          // 칸 사이 선: 1열은 위 · 2열은 둘째 칸 왼쪽 + 둘째 줄부터 위 · 4열은 줄 첫 칸 빼고 왼쪽 + 둘째 줄부터 위
          // (칸이 넷보다 많아도 — 대시보드 일곱 칸에서 둘째 줄 선이 어긋났다)
          const line = cn(
            i > 0 && "border-t",
            i < 2 ? "sm:border-t-0" : "sm:border-t",
            i % 2 === 1 ? "sm:border-s" : "sm:border-s-0",
            i < 4 ? "lg:border-t-0" : "lg:border-t",
            i % 4 !== 0 ? "lg:border-s" : "lg:border-s-0"
          )
          const share = total ? Math.round((t.count / total) * 100) : undefined
          return (
            <li key={t.id} className={cn("border-separator p-1", line)}>
              <Link href={t.href} className={CELL}>
                <span
                  className={cn(
                    "inline-flex min-h-[22px] items-center rounded-full px-2.5 text-xs font-semibold",
                    BADGE[t.tone ?? "default"]
                  )}
                >
                  {t.label}
                </span>
                <span className="text-[30px] leading-[38px] font-bold text-foreground tabular-nums">
                  {formatNumber(t.count)}
                  <span className="ms-0.5 text-sm font-normal text-muted">
                    {unit}
                  </span>
                </span>
                {share !== undefined && (
                  <span className="text-xs text-muted tabular-nums">
                    {common.stat.share(share)}
                  </span>
                )}
                <NavPending />
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
