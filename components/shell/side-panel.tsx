"use client"

// 사이드바 판 — Catalyst형(S4b 3): 메뉴는 ListBox가 아니라 **링크 + aria-current="page"**(화면 읽기가 「목록 상자 · 선택됨」으로 읽지 않게).
// 메뉴는 로그인한 사람의 역할로 거른다(lib/nav.ts menuFor — 권한 없는 메뉴는 숨김 · 그 주소로 바로 오면 쪽이 403).
// 지금 위치는 가장 구체적인 링크 하나(lib/nav.ts currentHref) · 지금 위치가 든 묶음은 열린 채로 그린다(접힌 묶음 안의 지금 위치가 사라지지 않게 — S4a).
// 표현은 시안 2 「블루 카드」를 className에 바로 넣었다: 흰 판 · 경계 #e4e7ec · 항목 40 · 모서리 8 · 14/500 #344054 · 아이콘 #667085,
//   지금 위치는 옅은 파랑 바탕 #ecf3ff + 파랑 글자 · 아이콘 + 판 왼쪽 끝 파랑 띠(before — 색만으로 지금 위치를 전하지 않게 모양 단서).
// 판은 **고정 폭**(펼침 256 · 접힘 72 · 서랍은 꽉 채움) — 펼치기 · 접기 전환은 바깥 aside(shell.tsx)의 폭만 움직이고 판을 잘라 보인다.
//   (시안 S6 피드백 「펼치기 기능은 … 모든 글자들이 세로로 나열되는 현상」 — 판 폭이 따라 변하면 한글이 음절마다 줄을 바꿔 세로로 섰다. 서랍과 같은 원리로 고쳤다) + 이름 줄바꿈 금지
import { useEffect, useRef, useState } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { usePathname } from "next/navigation"
import { Disclosure, tooltipVariants } from "@heroui/react"
import { Tooltip, TooltipTriggerStateContext } from "react-aria-components"
import {
  Award,
  Building,
  ChartColumn,
  ChevronRight,
  CircleQuestionMark,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Image,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Package,
  ScrollText,
  Settings,
  UserCheck,
  UserCog,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { ADMIN, type NavIcon, type NavItem } from "@/lib/admin"
import { currentHref, menuFor } from "@/lib/nav"
import { cn } from "@/lib/utils"

import { useRail } from "./rail"
import { useUser } from "./user"
import { UserMenu } from "./user-menu"
import { common } from "@/lib/copy/common"

const ICON: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  quotes: FileText,
  orders: ClipboardList,
  payments: Wallet,
  signups: UserCheck,
  accounts: Building,
  grades: Award,
  products: Package,
  categories: FolderTree,
  notices: Megaphone,
  faqs: CircleQuestionMark,
  inquiries: MessageSquare,
  banners: Image,
  stats: ChartColumn,
  excel: FileSpreadsheet,
  settings: Settings,
  admins: UserCog,
  audit: ScrollText,
}

// 항목 — [TA] 높이 40 · 모서리 8 · 안 여백 12 · 14/500. hover [TA] gray-100(추정 — hover는 재지 않았다)
const LINK = cn(
  "relative flex min-h-10 items-center gap-3 rounded-(--radius) px-3 text-sm font-medium text-nav-foreground outline-none",
  "hover:bg-default focus-visible:shadow-[0_0_0_2px_var(--focus)]",
  "[&_svg]:text-nav-icon",
  // 지금 쪽 — [TA] #465fff는 #ecf3ff 위 4.34:1(AA 미달) → --accent(연두 #56771c · --nav-active 위 4.72) AA
  "aria-[current=page]:bg-nav-active aria-[current=page]:text-accent",
  "aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:-start-4 aria-[current=page]:before:w-0.5 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-accent",
  // 지금 위치를 품은 묶음(aria-current="true") — 글자 · 아이콘만 파랑(바탕은 하위 항목만 — [FA] 꼴)
  "aria-[current=true]:text-accent aria-[current]:[&_svg]:text-accent"
)
const LINE = "border-chrome-line"
/** 접은 메뉴 툴팁 모양 — HeroUI 툴팁과 같은 판(.tooltip — 바탕 overlay · 그림자 · 12px) */
const TIP = tooltipVariants().base()

function NavLink({
  item,
  current,
  onGo,
}: {
  item: NavItem
  current?: string
  onGo?: () => void
}) {
  const rail = useRail()
  const Icon = item.icon ? ICON[item.icon] : undefined
  const ref = useRef<HTMLAnchorElement>(null)
  const tip = useRailTip()
  return (
    <>
      {/* 미리 불러오기 끔(3차 검토 ② — 구현 판단): 쪽을 열 때마다 메뉴 18곳을 미리 불러오고(?_rsc=) 웹킷이 그 요청을 취소하며 쪽 오류를 남겼다(스테이징 · 거래처 상세). 표의 상세 링크(W7 B10)와 같은 꼴 · 이동 중에는 NavPending 막대 */}
      <Link
        ref={ref}
        prefetch={false}
        href={item.href}
        aria-current={current === item.href ? "page" : undefined}
        onClick={onGo}
        className={cn(LINK, rail && "justify-center")}
        {...(rail ? tip.handlers : {})}
      >
        {Icon && <Icon aria-hidden className="size-5 shrink-0" />}
        <span className={rail ? "sr-only" : "truncate whitespace-nowrap"}>
          {item.label}
        </span>
        <NavPending />
      </Link>
      {rail && (
        <TooltipTriggerStateContext value={tip.state}>
          <Tooltip triggerRef={ref} placement="end" offset={8} className={TIP}>
            {item.label}
          </Tooltip>
        </TooltipTriggerStateContext>
      )}
    </>
  )
}

/**
 * 접은 줄(아이콘만)의 메뉴 이름 툴팁(2차 검토 ② · 3차 검토 · 2026-11-09) — 마우스를 올리면 바로 · 키보드 초점이면 스크롤이 지난 다음 그림 틀 · 떠나거나 초점이 빠지거나 Esc면 닫는다.
 * 접근 이름은 링크 안 sr-only 글 그대로(툴팁 글이 같아 aria-describedby로 잇지 않는다 — 두 번 읽힘). 펼친 상태에서는 핸들러 · 툴팁을 달지 않는다.
 * react-aria Tooltip에 상태 문맥(TooltipTriggerStateContext)을 직접 준다 — 바깥 층(portal)에 그려 사이드바 스크롤에 잘리지 않고 화면 끝에서는 자리를 옮긴다.
 * TooltipTrigger · Focusable 꼴은 쓰지 않는다: Focusable(react-aria/Focusable)과 TooltipTrigger의 문맥(react-aria/private)이 다른 모듈로 갈라져 툴팁이 뜨지 않았다(실측).
 * HeroUI Tooltip.Trigger는 role=button div로 한 겹 더 감싸 탭 정지가 는다
 */
/** 지금 열린 접은 메뉴 툴팁을 바로 치우는 함수 — 메뉴를 훑고 지나갈 때 앞 툴팁의 닫힘 애니메이션이 겹쳐 남지 않게(3차 검토) */
let activeRailTip: (() => void) | null = null

function useRailTip() {
  const [isOpen, setOpen] = useState(false)
  // 다른 메뉴 툴팁이 열려 치울 때만 애니메이션 없이(react-aria shouldSkipAnimation — 열림 · 닫힘 둘 다에 걸려 열 때는 다시 끈다)
  const [skip, setSkip] = useState(false)
  const self = useRef<() => void>(() => {})
  const show = () => {
    if (activeRailTip && activeRailTip !== self.current) activeRailTip()
    activeRailTip = self.current
    setSkip(false)
    setOpen(true)
  }
  // 닫아도 activeRailTip은 그대로 둔다 — 닫힘 애니메이션 중에 다음 메뉴 툴팁이 열리면 그때 바로 치운다
  const close = () => setOpen(false)
  useEffect(() => {
    const me = () => {
      setSkip(true)
      setOpen(false)
    }
    self.current = me
    return () => {
      if (activeRailTip === me) activeRailTip = null
    }
  }, [])
  return {
    state: {
      isOpen,
      open: show,
      close,
      shouldSkipAnimation: skip,
    },
    handlers: {
      onPointerEnter: (e: React.PointerEvent) => {
        if (e.pointerType === "touch") return
        // 기다림 없이 바로(3차 검토 — 「한 박자 늦다」 · 2026-11-09) · 앞 툴팁은 바로 치운다
        show()
      },
      onPointerLeave: close,
      onFocus: (e: React.FocusEvent<HTMLAnchorElement>) => {
        if (!e.currentTarget.matches(":focus-visible")) return
        // 아래쪽 메뉴는 초점이 가며 사이드바가 스크롤되고, 열린 툴팁은 그 스크롤에 닫힌다(react-aria — 실측 「통계」 이하).
        // 스크롤 사건이 지난 다음 그림 틀(두 번째 requestAnimationFrame)에서 연다(2차 검토 ② 덧)
        const el = e.currentTarget
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (document.activeElement === el) show()
          })
        )
      },
      onBlur: close,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Escape") close()
      },
    },
  }
}

/** 펼침 묶음 — 지금 위치가 안에 있으면 열린 채로 그린다. 접힌 줄에서는 첫 하위(목록)로 가는 아이콘 하나 */
function NavBranch({
  item,
  current,
  onGo,
}: {
  item: NavItem
  current?: string
  onGo?: () => void
}) {
  const rail = useRail()
  const children = item.children ?? []
  const inside = children.some((c) => c.href === current)
  // 훅은 일찍 반환하기 전에 — 접고 펼 때 훅 순서가 바뀌지 않게
  const [open, setOpen] = useState(inside)
  if (rail)
    return (
      <NavLink
        item={{ ...item, href: children[0]?.href ?? item.href }}
        current={inside ? (children[0]?.href ?? item.href) : current}
        onGo={onGo}
      />
    )
  const Icon = item.icon ? ICON[item.icon] : undefined
  return (
    <Disclosure
      isExpanded={open || inside}
      onExpandedChange={setOpen}
      className="mt-0.5"
    >
      <Disclosure.Heading className="m-0">
        <Disclosure.Trigger
          className={cn(LINK, "group w-full")}
          aria-current={inside ? "true" : undefined}
        >
          {Icon && <Icon aria-hidden className="size-5 shrink-0" />}
          <span className="flex-1 truncate text-start whitespace-nowrap">
            {item.label}
          </span>
          <ChevronRight
            aria-hidden
            className="size-4 transition-transform group-aria-expanded:rotate-90"
          />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="overflow-visible p-0 ps-8">
          <ul className="flex flex-col gap-0.5">
            {children.map((c) => (
              <li key={c.href + c.label}>
                <NavLink item={c} current={current} onGo={onGo} />
              </li>
            ))}
          </ul>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  )
}

/** 사이드바 판 — 로고 · 주 메뉴 · 사용자 메뉴. fill: 서랍 안(판이 서랍 폭을 채운다) · onGo: 링크를 누르면(서랍 닫기) */
export function SidePanel({
  onGo,
  fill,
}: {
  onGo?: () => void
  fill?: boolean
}) {
  const current = currentHref(usePathname())
  const rail = useRail()
  const menu = menuFor(useUser().role)
  return (
    <div
      className={cn(
        "flex h-full shrink-0 flex-col bg-background",
        fill ? "w-full" : rail ? "w-[72px]" : "w-64"
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center gap-3 border-b",
          rail ? "justify-center px-0" : "px-6",
          LINE
        )}
      >
        {/* 로고 자리 — 강조색(--accent) 고리: 이 레포는 연두 #56771c(시안 [TA] 로고 상자가 파랑이라 처음엔 파랑이었다) · 파비콘도 같은 고리 */}
        <span
          aria-hidden
          className="size-6 shrink-0 rounded-full border-[5px] border-accent"
        />
        <Link
          prefetch={false}
          href="/"
          className={cn(
            "text-sm font-semibold whitespace-nowrap outline-none focus-visible:shadow-[0_0_0_2px_var(--focus)]",
            rail && "sr-only"
          )}
        >
          {ADMIN.name}
          <NavPending />
        </Link>
      </div>
      <nav
        aria-label={common.shell.mainMenu}
        className={cn(
          "flex flex-1 flex-col overflow-y-auto py-4",
          rail ? "px-3" : "px-4"
        )}
      >
        {menu.map((g, gi) => (
          <div
            key={gi}
            className={cn(
              gi > 0 && (rail ? "mt-4 border-t pt-4" : "mt-6"),
              rail && LINE
            )}
          >
            {g.title && (
              // 묶음 제목 — [TA] 12/400 #98a2b3(흰 바탕 2.58:1 AA 미달) → 12/500 보조 글자색 AA
              <h2
                className={
                  rail
                    ? "sr-only"
                    : "mb-1 truncate px-2 text-xs/6 font-medium whitespace-nowrap text-muted"
                }
              >
                {g.title}
              </h2>
            )}
            <ul className="flex flex-col gap-0.5">
              {g.items.map((it) => (
                <li key={it.href + it.label}>
                  {it.children ? (
                    <NavBranch item={it} current={current} onGo={onGo} />
                  ) : (
                    <NavLink item={it} current={current} onGo={onGo} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className={cn("border-t px-3 py-2", LINE)}>
        <UserMenu />
      </div>
    </div>
  )
}
