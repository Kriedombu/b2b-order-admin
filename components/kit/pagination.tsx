"use client"

// 쪽 넘김 — S4b 쪽 넘김 1(HeroUI Pagination: 요약 「1–20 / 342건」 + 이전 · 번호 · 다음).
// 6차 ④ 9: 쪽 칸은 진짜 링크(Next Link — 주소 ?page= · 새 탭 · JS 없이 · 사용자 웹 page-links.tsx 꼴) · 지금 쪽은 강조 채움. 같은 탭 이동은 자리 유지(scroll={false}) + 표 맨 위로(toTableTop)
// 640 미만은 앞뒤 번호를 줄이고 이전 · 다음을 아이콘만으로. 지금 쪽은 강조 채움 + aria-current
// 쪽을 넘기면 바로 앞 표의 맨 위가 상단바 밑(scroll-padding-top)에 오게 옮긴다 — 표 맨 위가 이미 보이면 그대로(6차 고침 23 · 목록 조건 이동은 자리 유지)
import { useRef, type MouseEvent, type ReactNode } from "react"
import Link from "next/link"
import { Pagination, paginationVariants } from "@heroui/react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { useListNav } from "@/components/kit/list-nav"
import { NavPending } from "@/components/kit/nav-pending"
import { cn } from "@/lib/utils"

import { formatNumber } from "@/lib/format"
import { common } from "@/lib/copy/common"

/** 보일 쪽 번호 — 처음 · 끝 · 지금 쪽 앞뒤 siblings. 한 칸만 비면 그 번호, 더 비면 줄임표 */
function pageWindow(page: number, count: number, siblings: number) {
  const keep = new Set([1, count])
  for (let p = page - siblings; p <= page + siblings; p++)
    if (p >= 1 && p <= count) keep.add(p)
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (i && p - prev === 2) out.push(p - 1)
    else if (i && p - prev > 2) out.push("gap")
    out.push(p)
  })
  return out
}

/** 쪽 넘김 바로 앞(문서 순서)의 표 맨 위로 — 표 맨 위가 상단바 밑보다 위로 올라가 있을 때만 */
function toTableTop(from: HTMLElement | null) {
  if (!from) return
  const table = [...document.querySelectorAll("table")]
    .filter(
      (t) => t.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .at(-1)
  if (!table) return
  const pad =
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  if (table.getBoundingClientRect().top < pad)
    table.scrollIntoView({ block: "start" })
}

/** 지금 쪽 — 강조 채움(사용자 웹 page-links.tsx와 같은 꼴 · 6차 ④ 9 — 전: 굵게 + 1px 테두리) */
const CURRENT =
  "font-semibold [--pagination-link-bg:var(--accent)] [--pagination-link-bg-hover:var(--accent-hover)] [--pagination-link-bg-pressed:var(--accent-hover)] [--pagination-link-fg:var(--accent-foreground)]"

export function ListPagination({
  page,
  size,
  total,
  unit = common.unit.count,
}: {
  page: number
  size: number
  total: number
  unit?: string
}) {
  const nav = useListNav()
  const count = Math.max(1, Math.ceil(total / size))
  // 없는 쪽(주소에 쪽 번호를 크게 친 경우)은 요약을 「없는 페이지」로 · 번호는 마지막 쪽 둘레(W8 R31)
  const over = page > count
  const at = Math.min(page, count)
  const start = total === 0 ? 0 : (page - 1) * size + 1
  const end = Math.min(page * size, total)
  const mark = useRef<HTMLSpanElement>(null)
  const slots = paginationVariants()
  const href = (p: number) =>
    nav.hrefWith(
      { page: String(Math.min(Math.max(1, p), count)) },
      { keepPage: true }
    )
  // 같은 탭에서 누를 때만 표 맨 위로(새 탭 · 창 열기 — 보조키 · 가운데 단추는 그대로)
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return
    toTableTop(mark.current)
  }
  const link = (p: number, children: ReactNode, props: object = {}) => (
    <Link
      href={href(p)}
      scroll={false}
      prefetch={false}
      onClick={onClick}
      className={cn(slots.link(), "pagination__link--nav")}
      {...props}
    >
      {children}
      <NavPending />
    </Link>
  )
  // 첫 쪽 「이전」 · 끝 쪽 「다음」은 자리만 남기고 감춘다(흐리게 두면 글자 대비가 모자람 · 빼면 번호가 밀림 — 사용자 웹과 같은 꼴)
  const spot = (children: ReactNode) => (
    <span
      aria-hidden
      className={cn(slots.link(), "pagination__link--nav invisible")}
    >
      {children}
    </span>
  )
  const list = (siblings: number, narrow: boolean) => {
    const prevIn = (
      <>
        <ChevronLeft aria-hidden className="size-4" />
        {!narrow && <span>{common.pagination.prev}</span>}
      </>
    )
    const nextIn = (
      <>
        {!narrow && <span>{common.pagination.next}</span>}
        <ChevronRight aria-hidden className="size-4" />
      </>
    )
    return (
      <Pagination.Content className={narrow ? "sm:hidden" : "hidden sm:flex"}>
        <Pagination.Item>
          {page > 1
            ? link(page - 1, prevIn, {
                "aria-label": narrow ? common.pagination.prevPage : undefined,
              })
            : spot(prevIn)}
        </Pagination.Item>
        {pageWindow(at, count, siblings).map((p, i) =>
          p === "gap" ? (
            <Pagination.Item key={`gap-${i}`}>
              <Pagination.Ellipsis aria-hidden />
            </Pagination.Item>
          ) : (
            <Pagination.Item key={p}>
              <Link
                href={href(p)}
                scroll={false}
                prefetch={false}
                onClick={onClick}
                aria-current={p === page ? "page" : undefined}
                aria-label={common.pagination.page(p)}
                className={cn(slots.link(), p === page && CURRENT)}
              >
                {p}
                <NavPending />
              </Link>
            </Pagination.Item>
          )
        )}
        <Pagination.Item>
          {page < count
            ? link(page + 1, nextIn, {
                "aria-label": narrow ? common.pagination.nextPage : undefined,
              })
            : spot(nextIn)}
        </Pagination.Item>
      </Pagination.Content>
    )
  }
  return (
    <Pagination aria-label={common.pagination.label}>
      <span ref={mark} hidden />
      <Pagination.Summary className="tabular-nums">
        {over ? (
          <>
            {common.pagination.missing} {formatNumber(total)}
            {unit}
          </>
        ) : (
          <>
            {start}–{end} / {formatNumber(total)}
            {unit}
          </>
        )}
      </Pagination.Summary>
      {list(0, true)}
      {list(1, false)}
    </Pagination>
  )
}
