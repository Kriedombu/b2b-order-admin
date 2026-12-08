// 차트 틀 — 차트 칸(제목 + 글 요약 + 그림) · 범례(글 + 값 — 색만으로 뜻을 전하지 않게) · 툴팁 판 · 색.
// 훅이 없어 서버 · 클라이언트 어디서나 쓴다
import type { ReactNode } from "react"

import { formatNumber } from "@/lib/format"

import type { StatusColor } from "../status-badge"

/** 차트 높이(막대 · 곡선) */
export const CHART_H = 224

/** 상태 색 → 차트 칠 — 토큰에서만. 대기 · 완료는 판마다 값이 다른 차트 토큰(app/globals.css — 카드 위 3:1 · 1.4.11 · check:tokens) */
export const TONE_FILL: Record<StatusColor, string> = {
  accent: "var(--accent)",
  warning: "var(--chart-warning)",
  success: "var(--chart-success)",
  danger: "var(--danger)",
  default: "var(--muted)",
}

/** 차트 칸 — figure + figcaption(제목 h3 · 글 요약 p#descId). 그림의 aria-describedby가 글 요약을 가리킨다 */
export function ChartFrame({
  title,
  text,
  descId,
  children,
}: {
  title: string
  text: string
  descId: string
  children: ReactNode
}) {
  return (
    <figure className="m-0 flex min-w-0 flex-col">
      <figcaption>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p id={descId} className="mt-1 text-[13px] leading-5 text-muted">
          {text}
        </p>
      </figcaption>
      <div className="mt-4 min-w-0">{children}</div>
    </figure>
  )
}

export type LegendRow = {
  key: string
  label: string
  value: number
  /** 몫(%) */
  share?: number
  color: string
}

/** 범례 — 색 점 + 이름 + 값 + 몫. 지금 고른 줄(hover · 키보드)은 굵게 */
export function Legend({
  rows,
  label,
  active,
  onHover,
}: {
  rows: LegendRow[]
  /** 목록 이름(화면 읽기) */
  label: string
  active?: number | null
  onHover?: (i: number | null) => void
}) {
  return (
    <ul
      aria-label={label}
      className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] leading-5 sm:grid-cols-3 md:grid-cols-2 2xl:grid-cols-3"
    >
      {rows.map((r, i) => (
        <li
          key={r.key}
          className={
            "flex min-w-0 items-center gap-2" +
            (active === i ? " font-semibold" : "")
          }
          onMouseEnter={onHover ? () => onHover(i) : undefined}
          onMouseLeave={onHover ? () => onHover(null) : undefined}
        >
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-[3px]"
            style={{ background: r.color }}
          />
          <span className="text-foreground">{r.label}</span>
          <span className="ms-auto font-semibold tabular-nums">
            {formatNumber(r.value)}
          </span>
          {r.share !== undefined && (
            <span className="w-9 text-end text-muted tabular-nums">
              {r.share}%
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

export type TipRow = { color?: string; label: string; value: string }

/** 툴팁 판 — 띄운 판 + 옅은 그림자 + 값 굵게 */
export function TipBox({ title, rows }: { title: string; rows: TipRow[] }) {
  return (
    // 줄은 꺾지 않는다(W8 운영-06 — 「2026-11-03 ~ 2026-11-09」 · 큰 금액이 두 줄로 꺾였다) — 폭은 글에 맞춤(Tip이 재서 자리를 잡는다)
    <div className="pointer-events-none w-max min-w-32 rounded-lg border border-border bg-overlay px-3 py-2 text-xs leading-5 whitespace-nowrap text-foreground shadow-[var(--tip-shadow)]">
      <div className="text-muted">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          {r.color && (
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-[2px]"
              style={{ background: r.color }}
            />
          )}
          <span>{r.label}</span>
          <span className="ms-auto ps-3 font-semibold tabular-nums">
            {r.value}
          </span>
        </div>
      ))}
    </div>
  )
}
