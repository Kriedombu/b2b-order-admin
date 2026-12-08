"use client"

// 화면 모드 단추 — 상단바 오른쪽 끝. 시스템 설정(기본) · 라이트 · 다크 셋 중 하나를 고른다(메뉴 — 고른 칸에 체크).
// 단추 아이콘은 고른 모드(모니터 · 해 · 달) · 접근 이름에 지금 모드를 넣는다. 값 · 저장은 lib/theme.ts
// 셸은 서버에서 그려지고 서버는 고른 값을 모른다 — 아이콘 셋을 다 그려 두고 <html data-theme-mode>(첫 화면 스크립트가 붙임)로 하나만 보인다.
//   React 값으로 고르면 수화 전까지 모니터가 보였다가 바뀐다(실측: 개발 서버 0.3초 · CPU 4배 1.2초 — 결정 D30). 접근 이름은 수화 뒤 맞춰진다(단추도 수화 뒤 동작한다)
import { useSyncExternalStore } from "react"
import { Dropdown } from "@heroui/react"
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react"

import { readMode, setMode, subscribeTheme, type ThemeMode } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { common } from "@/lib/copy/common"

const MODES: {
  id: ThemeMode
  label: string
  Icon: LucideIcon
  /** 이 모드일 때만 보이는 아이콘 — 표시가 없으면(스크립트가 돌지 않음) 시스템 */
  show: string
}[] = [
  {
    id: "system",
    label: common.theme.system,
    Icon: Monitor,
    show: "in-data-[theme-mode=dark]:hidden in-data-[theme-mode=light]:hidden",
  },
  {
    id: "light",
    label: common.theme.light,
    Icon: Sun,
    show: "hidden in-data-[theme-mode=light]:block",
  },
  {
    id: "dark",
    label: common.theme.dark,
    Icon: Moon,
    show: "hidden in-data-[theme-mode=dark]:block",
  },
]

export function ThemeMenu() {
  // 서버 · 수화 전 값은 시스템 — 접근 이름 · 메뉴 체크에 쓴다(아이콘은 위 표시로 고른다)
  const mode = useSyncExternalStore(
    subscribeTheme,
    readMode,
    (): ThemeMode => "system"
  )
  const current = MODES.find((m) => m.id === mode) ?? MODES[0]
  return (
    <Dropdown>
      <Dropdown.Trigger
        data-slot="theme-menu"
        aria-label={common.theme.current(current.label)}
        className="-me-2 inline-flex size-9 shrink-0 items-center justify-center rounded-(--radius) text-foreground outline-none hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] focus-visible:shadow-[0_0_0_2px_var(--focus)]"
      >
        {MODES.map((m) => (
          <m.Icon
            key={m.id}
            aria-hidden
            data-theme-icon={m.id}
            className={cn("size-5", m.show)}
          />
        ))}
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="min-w-44">
        <Dropdown.Menu
          aria-label={common.theme.label}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={new Set([mode])}
          onSelectionChange={(keys) => {
            if (keys === "all" || !keys.size) return
            const next = String([...keys][0])
            const found = MODES.find((m) => m.id === next)
            if (found) setMode(found.id)
          }}
        >
          {MODES.map((m) => (
            <Dropdown.Item
              key={m.id}
              id={m.id}
              textValue={m.label}
              className="text-sm"
            >
              <m.Icon aria-hidden className="size-4 shrink-0 text-muted" />
              {m.label}
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}
