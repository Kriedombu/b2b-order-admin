"use client"

// 상단바 — 고정(얇아짐 없음 — S4a 판정) · 높이 64 · 흰 바탕 + 아래 1px #e4e7ec([TA]).
// 왼쪽: 좁은 폭은 메뉴 단추(서랍) · 넓은 폭은 사이드바 접기 · 펼치기 단추. 그 오른쪽 빵부스러기(HeroUI Breadcrumbs — S4b 1).
// 빵부스러기 지금 쪽은 링크색이 아닌 글자색(S4b 1 notes). 마지막 칸이 길면 28자로 줄인다 — 앞 칸(홈 · 묶음)이 눌려 24px 아래로 작아지거나 쪽이 넘치지 않게.
// 전체 이름은 쪽 제목(h1)에 있다. 오른쪽 끝은 화면 모드 단추(시스템 설정 · 라이트 · 다크 — theme-menu.tsx)
import { usePathname } from "next/navigation"
import { Breadcrumbs, Button } from "@heroui/react"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { crumbsFor } from "@/lib/nav"

import { useCrumbLast } from "./crumb"
import { MobileMenu } from "./mobile-menu"
import { ThemeMenu } from "./theme-menu"
import { common } from "@/lib/copy/common"

const CRUMB_MAX = 28

/** 넓은 폭(768 이상) 사이드바 접기 · 펼치기 — 상단바 왼쪽(좁은 폭의 메뉴 단추 자리) */
function RailToggle({
  rail,
  controls,
  onToggle,
}: {
  rail: boolean
  controls: string
  onToggle: () => void
}) {
  const Icon = rail ? PanelLeftOpen : PanelLeftClose
  return (
    <Button
      variant="ghost"
      isIconOnly
      aria-label={rail ? common.shell.expandMenu : common.shell.collapseMenu}
      aria-expanded={!rail}
      aria-controls={controls}
      onPress={onToggle}
      className="-ms-2 hidden md:inline-flex"
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  )
}

export function Topbar({
  rail,
  controls,
  onToggle,
}: {
  rail: boolean
  /** 접기 단추가 가리키는 사이드바 id */
  controls: string
  onToggle: () => void
}) {
  const last = useCrumbLast()
  const clipped =
    last && last.length > CRUMB_MAX ? last.slice(0, CRUMB_MAX) + "…" : last
  const crumbs = crumbsFor(usePathname(), clipped)
  return (
    <header
      data-slot="topbar"
      className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-2 border-b border-chrome-line bg-background px-4 md:px-6"
    >
      <MobileMenu />
      <RailToggle rail={rail} controls={controls} onToggle={onToggle} />
      <nav aria-label={common.shell.breadcrumb} className="min-w-0 flex-1">
        <Breadcrumbs
          aria-label={common.shell.breadcrumb}
          className="min-w-0 flex-wrap [&_[aria-current=page]]:text-foreground [&_a]:outline-none [&_a:focus-visible]:shadow-[0_0_0_2px_var(--focus)] [&_li]:min-w-0"
        >
          {crumbs.map((c, i) => (
            <Breadcrumbs.Item
              key={i}
              href={c.href}
              aria-current={i === crumbs.length - 1 ? "page" : undefined}
              className="flex max-w-full min-w-0 items-center text-sm [&>*]:min-w-0"
            >
              {/* 긴 이름(상세의 상호 등)은 항목 안 링크 · 글자까지 줄어 말줄임 — 항목만 줄이면 안쪽 링크가 칸을 넘는다(긴 상호 · 360 폭 실측) */}
              <span className="truncate">{c.label}</span>
            </Breadcrumbs.Item>
          ))}
        </Breadcrumbs>
      </nav>
      <ThemeMenu />
    </header>
  )
}
