"use client"

// 사용자 메뉴 — 사이드바 아래. 여백 줄인 판(시안 S6 피드백 — 트리거 py-1.5 px-2 · 아바타 32 · 칸 py-2 px-3은 side-panel.tsx).
// 접힌 줄(72)에서는 아바타만 보이고 이름 · 이메일은 화면 읽기용 글로 남는다.
// 사람은 세션(GET /me — (admin) 레이아웃 → 셸 UserContext). 「로그아웃」은 DELETE /api/admin/session 뒤 /login을 새로 불러온다
// (쪽 전체를 새로 불러와 브라우저에 남은 화면 · 상태를 다 버린다). 로그아웃 요청이 실패해도 로그인 쪽으로 간다 — 남은 쿠키는 다음 로그인이 덮는다
import { Avatar, Dropdown } from "@heroui/react"
import { ChevronUp } from "lucide-react"

import { logout } from "@/lib/api/client"
import { LOGIN_PATH } from "@/lib/api/session"
import { USER_MENU } from "@/lib/admin"
import { ROLE_LABEL } from "@/lib/platform"
import { cn } from "@/lib/utils"

import { useRail } from "./rail"
import { useUser } from "./user"
import { common } from "@/lib/copy/common"

async function signOut() {
  await logout()
  window.location.assign(LOGIN_PATH)
}

export function UserMenu() {
  const rail = useRail()
  const user = useUser()
  return (
    <Dropdown>
      <Dropdown.Trigger
        className={cn(
          "flex w-full items-center gap-2.5 rounded-(--radius) px-2 py-1.5 text-start outline-none hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] focus-visible:shadow-[0_0_0_2px_var(--focus)]",
          rail && "justify-center px-0"
        )}
      >
        <span className="sr-only">{common.shell.userMenu}: </span>
        <Avatar className="size-8 shrink-0 rounded-(--radius)">
          <Avatar.Fallback className="rounded-(--radius) text-sm">
            {user.name.slice(0, 1)}
          </Avatar.Fallback>
        </Avatar>
        <span className={rail ? "sr-only" : "min-w-0 flex-1"}>
          <span className="block truncate text-sm leading-5 font-medium">
            {user.name}
          </span>
          <span className="block truncate text-xs leading-4 text-muted">
            {ROLE_LABEL[user.role]} · {user.email}
          </span>
        </span>
        {!rail && <ChevronUp aria-hidden className="size-4 text-muted" />}
      </Dropdown.Trigger>
      <Dropdown.Popover placement="top start" className="min-w-56">
        <Dropdown.Menu
          aria-label={common.shell.userMenu}
          onAction={(k) => {
            if (k === "logout") void signOut()
          }}
        >
          {USER_MENU.map((m) => (
            <Dropdown.Item
              key={m.id}
              id={m.id}
              textValue={m.label}
              href={m.href}
              className={m.danger ? "text-danger" : undefined}
            >
              {m.label}
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}
