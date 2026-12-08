"use client"

// 다듬은 인라인 SVG 차트 — 의존성 0(사용자 판정 2026-10-21 「이정도 차트 디자인이면 라이브러리 없이 진행해도 되겠다」).
// 폭을 재서(ResizeObserver) 픽셀 좌표로 그린다(글자 · 모서리가 늘어나지 않게).
// 막대 끝 모서리 5 · 가로 격자만 · 곡선(monotone — d3 curveMonotoneX와 같은 기울기 식) · 위→아래로 옅어지는 영역 · 점은 hover에만.
// 접근성: <svg role="img"> + <title> · aria-describedby(글 요약 — ChartFrame · 카드 아래 글) · tabIndex=0 ·
//   ←/→ · Home/End로 툴팁을 옮긴다 · Esc로 닫는다 · 옮길 때마다 숨은 알림 줄(aria-live)에 값을 읽힌다
// 도메인을 모른다 — 점(label · range · value)과 값 꼴(format)을 받는다. 색은 토큰(--accent 등)
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react"

import { formatNumber } from "@/lib/format"

import { CHART_H, Legend, TipBox, type TipRow } from "./frame"
import { useReducedMotion, useWidth } from "./hooks"
import { common } from "@/lib/copy/common"

export type SeriesPoint = {
  /** 축 글(짧게 — 「9/23」) */
  label: string
  /** 툴팁 · 알림 글(길게 — 「9/23 ~ 9/29」). 없으면 label */
  range?: string
  value: number
}
export type Slice = { key: string; label: string; value: number; color: string }

const AXIS = "fill-muted text-[11px] tabular-nums"
const GRID = "var(--separator)"
const SVG_CLASS =
  "block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
const safeId = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "")

/** 눈금 — 칸 크기는 max/count 이상인 1 · 2 · 2.5 · 5 × 10ⁿ 중 가장 작은 것, 칸 수는 max를 덮을 만큼(위가 비지 않게) */
export function niceTicks(max: number, count = 4, integer = false): number[] {
  if (max <= 0) return Array.from({ length: count + 1 }, (_, i) => i)
  const raw = max / count
  const p = 10 ** Math.floor(Math.log10(raw))
  const found = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!
  // 셈(건수 · 개수)은 소수 눈금(「0.5건」)을 두지 않는다 — 칸 크기를 정수로 올린다
  const step = integer ? Math.max(1, Math.ceil(found)) : found
  const k = Math.max(2, Math.ceil(max / step))
  return Array.from({ length: k + 1 }, (_, i) => i * step)
}

/** 위만 둥근 막대(끝 모서리 r — 바닥은 각지게) */
function barPath(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

/** monotone 곡선 — Fritsch–Carlson(d3 curveMonotoneX의 slope3) */
function monotone(p: [number, number][]) {
  const n = p.length
  if (n < 2) return n ? `M${p[0][0]},${p[0][1]}` : ""
  const dx: number[] = [],
    m: number[] = [],
    t: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = p[i + 1][0] - p[i][0]
    m[i] = (p[i + 1][1] - p[i][1]) / dx[i]
  }
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++)
    t[i] =
      m[i - 1] * m[i] <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) /
          ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i])
  let d = `M${p[0][0]},${p[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += `C${p[i][0] + h},${p[i][1] + t[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - t[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`
  }
  return d
}

/** 키보드 · 포인터로 고르는 칸 하나. 포커스가 빠지면 닫는다 */
function useActive(n: number) {
  const [active, setActive] = useState<number | null>(null)
  const onKeyDown = (e: KeyboardEvent) => {
    const cur = active ?? n - 1
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? Math.min(n - 1, cur + 1)
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? Math.max(0, cur - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : e.key === "Escape"
                ? null
                : undefined
    if (next === undefined) return
    e.preventDefault()
    setActive(next)
  }
  return {
    active,
    setActive,
    bind: {
      tabIndex: 0,
      onKeyDown,
      onFocus: () => setActive((a) => a ?? n - 1),
      onBlur: () => setActive(null),
    },
  }
}

/** 처음 한 번 들어오는 움직임(움직임 줄이기면 없음 · 폭이 0이 됐다 돌아와도 다시 움직이지 않게) */
function useEnter(
  reduced: boolean,
  ref: RefObject<SVGGElement | null>,
  keyframes: Keyframe[],
  ready: boolean
) {
  const done = useRef(false)
  useEffect(() => {
    if (done.current || reduced || !ready || !ref.current) return
    done.current = true
    ref.current.animate(keyframes, {
      duration: 420,
      easing: "cubic-bezier(.2,.8,.2,1)",
    })
  }, [ready, reduced, ref, keyframes])
}

function Wrap({
  wrapRef,
  tip,
  say,
  children,
}: {
  wrapRef: RefObject<HTMLDivElement | null>
  tip: ReactNode
  say: string
  children: ReactNode
}) {
  return (
    <div ref={wrapRef} className="relative w-full" style={{ height: CHART_H }}>
      {children}
      {tip}
      <div aria-live="polite" className="sr-only">
        {say}
      </div>
    </div>
  )
}

/** 툴팁 자리 — 기준점(x, y) 위에 띄우고 판 밖으로 나가지 않게 가로를 붙든다 */
function Tip({
  x,
  y,
  width,
  title,
  rows,
}: {
  x: number
  y: number
  width: number
  title: string
  rows: TipRow[]
}) {
  const W = 168
  const box = useRef<HTMLDivElement>(null)
  // 폭은 글에 맞춘다(줄을 꺾지 않음 — W8 운영-06) — 그린 뒤 잰 폭으로 판 안에 붙든다(그리기 전이라 깜박이지 않음)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const w = el.offsetWidth
    el.style.left = `${Math.max(0, Math.min(width - w, x - w / 2))}px`
  })
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none absolute z-10 transition-[left,top] duration-100 motion-reduce:transition-none"
      style={{
        left: Math.max(0, Math.min(width - W, x - W / 2)),
        top: Math.max(0, y - 64),
      }}
    >
      <TipBox title={title} rows={rows} />
    </div>
  )
}

const BAR_IN: Keyframe[] = [
  { transform: "scaleY(0)" },
  { transform: "scaleY(1)" },
]
const AREA_IN: Keyframe[] = [
  { opacity: 0, transform: "translateY(8px)" },
  { opacity: 1, transform: "none" },
]
const DONUT_IN: Keyframe[] = [
  { opacity: 0, transform: "rotate(-30deg) scale(.92)" },
  { opacity: 1, transform: "none" },
]

type SeriesProps = {
  data: SeriesPoint[]
  /** 그림 이름(svg title) — 「주간 건수(8주)」 */
  title: string
  /** 글 요약 id(aria-describedby) */
  descId: string
  /** 값 이름(툴팁) — 「건수」 */
  name: string
  /** 값 → 툴팁 · 알림 글. 기본 「1,234」 */
  format?: (v: number) => string
  /** 값 → 축 글. 기본 format */
  axis?: (v: number) => string
  color?: string
  /** 값이 셈(건수)이면 정수 눈금만 */
  integer?: boolean
}
/** 왼쪽 여백 — 가장 긴 축 글이 잘리지 않게(11px 글자 — 한글은 한 자 11px · 그 밖은 7px로 어림 · W8 운영-06: 「150만」이 한글을 7px로 셈해 잘렸다) */
const textW = (t: string) =>
  [...t].reduce((w, ch) => w + (/[\u3131-\uD7A3]/.test(ch) ? 11 : 7), 0)
const leftFor = (labels: string[], min: number) =>
  Math.max(min, Math.ceil(Math.max(...labels.map(textW)) + 8))

// ── 막대 ─────────────────────────────────────────────────────────────
export function SvgBars({
  data,
  title,
  descId,
  name,
  format = formatNumber,
  axis = format,
  color = "var(--accent)",
  integer = false,
}: SeriesProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const bars = useRef<SVGGElement>(null)
  const width = useWidth(wrap)
  const reduced = useReducedMotion()
  const titleId = useId()
  const n = data.length
  const a = useActive(n)
  useEnter(reduced, bars, BAR_IN, width > 0)

  const ticks = niceTicks(Math.max(...data.map((d) => d.value)), 4, integer)
  const L = leftFor(ticks.map(axis), 28),
    R = 4,
    T = 10,
    B = 24
  const top = ticks[ticks.length - 1]
  const iw = Math.max(0, width - L - R),
    ih = CHART_H - T - B
  const slot = iw / n
  const bw = Math.min(28, slot * 0.6)
  const y = (v: number) => T + ih - (v / top) * ih
  const every = slot < 40 ? 2 : 1
  const pick = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - r.left - L) / slot)
    a.setActive(i >= 0 && i < n ? i : null)
  }
  const act = a.active
  const cur = act !== null ? data[act] : undefined
  const say = cur ? `${cur.range ?? cur.label} ${format(cur.value)}` : ""

  return (
    <Wrap
      wrapRef={wrap}
      say={say}
      tip={
        act !== null &&
        cur &&
        width > 0 && (
          <Tip
            x={L + slot * act + slot / 2}
            y={y(cur.value)}
            width={width}
            title={cur.range ?? cur.label}
            rows={[{ color, label: name, value: format(cur.value) }]}
          />
        )
      }
    >
      {width > 0 && (
        <svg
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          width={width}
          height={CHART_H}
          className={SVG_CLASS}
          onPointerMove={pick}
          onPointerLeave={() => a.setActive(null)}
          {...a.bind}
        >
          <title id={titleId}>{title}</title>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={L}
                x2={width - R}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeDasharray={t === 0 ? undefined : "3 3"}
              />
              <text
                x={L - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className={AXIS}
              >
                {axis(t)}
              </text>
            </g>
          ))}
          {act !== null && (
            <rect
              x={L + slot * act + 2}
              y={T}
              width={slot - 4}
              height={ih}
              rx={4}
              fill="color-mix(in oklab, var(--accent) 7%, transparent)"
            />
          )}
          <g
            ref={bars}
            style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
          >
            {data.map((d, i) => {
              const h = (d.value / top) * ih
              return d.value > 0 ? (
                <path
                  key={i}
                  d={barPath(
                    L + slot * i + (slot - bw) / 2,
                    T + ih - h,
                    bw,
                    h,
                    5
                  )}
                  fill={color}
                  opacity={act === null || act === i ? 1 : 0.55}
                  className="transition-opacity duration-150"
                />
              ) : null
            })}
          </g>
          {data.map((d, i) =>
            i % every === (n - 1) % every ? (
              <text
                key={i}
                x={L + slot * i + slot / 2}
                y={CHART_H - 6}
                textAnchor="middle"
                className={AXIS}
              >
                {d.label}
              </text>
            ) : null
          )}
        </svg>
      )}
    </Wrap>
  )
}

// ── 곡선 영역 ────────────────────────────────────────────────────────
export function SvgArea({
  data,
  title,
  descId,
  name,
  format = formatNumber,
  axis = format,
  color = "var(--accent)",
  integer = false,
}: SeriesProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const layer = useRef<SVGGElement>(null)
  const width = useWidth(wrap)
  const reduced = useReducedMotion()
  const titleId = useId()
  const grad = "g" + safeId(useId())
  const n = data.length
  const a = useActive(n)
  useEnter(reduced, layer, AREA_IN, width > 0)

  const ticks = niceTicks(Math.max(...data.map((d) => d.value)), 4, integer)
  const L = leftFor(ticks.map(axis), 52),
    R = 8,
    T = 10,
    B = 24
  const top = ticks[ticks.length - 1]
  const iw = Math.max(0, width - L - R),
    ih = CHART_H - T - B
  const x = (i: number) => L + (n === 1 ? iw / 2 : (iw * i) / (n - 1))
  const y = (v: number) => T + ih - (v / top) * ih
  const pts = data.map((d, i) => [x(i), y(d.value)] as [number, number])
  const line = monotone(pts)
  const area = line && `${line}L${x(n - 1)},${T + ih}L${x(0)},${T + ih}Z`
  const every = iw / n < 40 ? 2 : 1
  const pick = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left - L) / iw) * (n - 1))
    a.setActive(Math.max(0, Math.min(n - 1, i)))
  }
  const act = a.active
  const cur = act !== null ? data[act] : undefined
  const say = cur ? `${cur.range ?? cur.label} ${format(cur.value)}` : ""

  return (
    <Wrap
      wrapRef={wrap}
      say={say}
      tip={
        act !== null &&
        cur &&
        width > 0 && (
          <Tip
            x={x(act)}
            y={y(cur.value)}
            width={width}
            title={cur.range ?? cur.label}
            rows={[{ color, label: name, value: format(cur.value) }]}
          />
        )
      }
    >
      {width > 0 && (
        <svg
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          width={width}
          height={CHART_H}
          className={SVG_CLASS}
          onPointerMove={pick}
          onPointerLeave={() => a.setActive(null)}
          {...a.bind}
        >
          <title id={titleId}>{title}</title>
          <defs>
            <linearGradient id={grad} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={L}
                x2={width - R}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeDasharray={t === 0 ? undefined : "3 3"}
              />
              <text
                x={L - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className={AXIS}
              >
                {axis(t)}
              </text>
            </g>
          ))}
          {act !== null && (
            <line
              x1={x(act)}
              x2={x(act)}
              y1={T}
              y2={T + ih}
              stroke="var(--border)"
              strokeWidth={1}
            />
          )}
          <g ref={layer}>
            <path d={area} fill={`url(#${grad})`} />
            <path
              d={line}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          {cur && act !== null && (
            <circle
              cx={x(act)}
              cy={y(cur.value)}
              r={4.5}
              fill={color}
              stroke="var(--surface)"
              strokeWidth={2}
            />
          )}
          {data.map((d, i) =>
            i % every === (n - 1) % every ? (
              <text
                key={i}
                x={x(i)}
                y={CHART_H - 6}
                textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                className={AXIS}
              >
                {d.label}
              </text>
            ) : null
          )}
        </svg>
      )}
    </Wrap>
  )
}

// ── 도넛(몫) ─────────────────────────────────────────────────────────
function arc(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  a0: number,
  a1: number
) {
  const p = (r: number, a: number) =>
    `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`
  const big = a1 - a0 > Math.PI ? 1 : 0
  return `M${p(r1, a0)}A${r1},${r1} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 ${big} 0 ${p(r0, a0)}Z`
}

export function SvgDonut({
  data,
  title,
  descId,
  legendLabel,
  totalLabel = common.all,
  format = formatNumber,
}: {
  data: Slice[]
  title: string
  descId: string
  /** 범례 목록 이름(화면 읽기) */
  legendLabel: string
  /** 가운데 글(고른 조각이 없을 때) */
  totalLabel?: string
  format?: (v: number) => string
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const layer = useRef<SVGGElement>(null)
  const width = useWidth(wrap)
  const reduced = useReducedMotion()
  const titleId = useId()
  const n = data.length
  const a = useActive(n)
  useEnter(reduced, layer, DONUT_IN, width > 0)

  const total = data.reduce((s, d) => s + d.value, 0)
  const share = (v: number) => (total ? Math.round((v / total) * 100) : 0)
  const H = 176
  const R = 78,
    r = 54
  const cx = width / 2,
    cy = H / 2
  const ends = data.map((_, i) =>
    data.slice(0, i + 1).reduce((s, d) => s + d.value, 0)
  )
  const segs = data.map((d, i) => ({
    a0: total ? ((ends[i] - d.value) / total) * Math.PI * 2 : 0,
    a1: total ? (ends[i] / total) * Math.PI * 2 : 0,
  }))
  const act = a.active
  const cur = act !== null ? data[act] : undefined
  const mid = act !== null ? (segs[act].a0 + segs[act].a1) / 2 : 0
  const say = cur
    ? `${cur.label} ${format(cur.value)} ${share(cur.value)}%`
    : ""

  return (
    <div>
      <div ref={wrap} className="relative w-full" style={{ height: H }}>
        {width > 0 && (
          <svg
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            width={width}
            height={H}
            className={SVG_CLASS}
            onPointerLeave={() => a.setActive(null)}
            {...a.bind}
          >
            <title id={titleId}>{title}</title>
            <g
              ref={layer}
              style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
            >
              {data.map((d, i) =>
                d.value > 0 ? (
                  <path
                    key={d.key}
                    d={arc(
                      cx,
                      cy,
                      r,
                      act === i ? R + 4 : R,
                      segs[i].a0,
                      segs[i].a1
                    )}
                    fill={d.color}
                    stroke="var(--surface)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    opacity={act === null || act === i ? 1 : 0.5}
                    className="transition-opacity duration-150"
                    onPointerEnter={() => a.setActive(i)}
                  />
                ) : null
              )}
            </g>
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              className="fill-foreground text-xl font-semibold tabular-nums"
            >
              {format(cur ? cur.value : total)}
            </text>
            <text
              x={cx}
              y={cy + 16}
              textAnchor="middle"
              className="fill-muted text-xs"
            >
              {cur ? cur.label : totalLabel}
            </text>
          </svg>
        )}
        {cur && width > 0 && (
          <Tip
            x={cx + (R + 10) * Math.sin(mid)}
            y={cy - (R + 10) * Math.cos(mid)}
            width={width}
            title={title}
            rows={[
              {
                color: cur.color,
                label: cur.label,
                value: `${format(cur.value)} · ${share(cur.value)}%`,
              },
            ]}
          />
        )}
        <div aria-live="polite" className="sr-only">
          {say}
        </div>
      </div>
      <Legend
        label={legendLabel}
        rows={data.map((d) => ({
          key: d.key,
          label: d.label,
          value: d.value,
          share: share(d.value),
          color: d.color,
        }))}
        active={act}
        onHover={a.setActive}
      />
    </div>
  )
}
