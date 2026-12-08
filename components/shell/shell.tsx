"use client"

// 어드민 셸 — 셸 3(S4a): 768부터 왼쪽 사이드바(256 — 접으면 아이콘 줄 72) · 그 아래는 상단바 메뉴 단추 → 서랍.
// 상단바 고정 + 빵부스러기 · 사용자 메뉴는 사이드바 아래. 표현은 시안 2 「블루 카드」: 쪽 바탕 회색(--page) 위에 카드가 바로 놓인다(본문 흰 판 없음).
// 1280에서 본문 폭 ≥ 960(1280 − 256 − 여백 48).
//
// 접힘은 쿠키(lib/admin.ts NAV_COOKIE)로 기억 — (admin) 레이아웃이 서버에서 읽어 initialRail로 넘기니 처음부터 그 폭(깜빡임 없음).
// 전환은 바깥 aside의 폭만 움직이고(overflow hidden으로 잘라 보이기) 안쪽 판은 고정 폭이다(side-panel.tsx 머리말). 움직임 줄이기면 전환 없음
import { useState, type ReactNode } from "react"

import type { Me } from "@/lib/api/types"
import { NAV_COOKIE } from "@/lib/admin"
import { cn } from "@/lib/utils"

import { RailContext } from "./rail"
import { SidePanel } from "./side-panel"
import { Topbar } from "./topbar"
import { UserContext } from "./user"

const SIDE_ID = "admin-side-nav"

export function AdminShell({
  children,
  initialRail = false,
  user,
}: {
  children: ReactNode
  initialRail?: boolean
  /** 로그인한 사람(GET /me) — 사용자 메뉴에 */
  user: Me
}) {
  const [rail, setRail] = useState(initialRail)
  const toggle = () => {
    const next = !rail
    setRail(next)
    // 한 해 동안 기억(SameSite=Lax · 경로 /)
    document.cookie = `${NAV_COOKIE}=${next ? "rail" : "open"}; path=/; max-age=31536000; samesite=lax`
  }
  return (
    <UserContext.Provider value={user}>
      <div className="flex min-h-[calc(var(--screen-h)-var(--review-h)-var(--demo-h))] flex-col md:flex-row">
        <aside
          id={SIDE_ID}
          data-slot="side-nav"
          data-rail={rail || undefined}
          className={cn(
            "hidden overflow-hidden border-e border-chrome-line bg-background motion-safe:transition-[width] motion-safe:duration-200 md:sticky md:top-0 md:flex md:h-[calc(var(--screen-h)-var(--review-h)-var(--demo-h))] md:shrink-0",
            rail ? "md:w-[72px]" : "md:w-64"
          )}
        >
          <RailContext.Provider value={rail}>
            <SidePanel />
          </RailContext.Provider>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar rail={rail} controls={SIDE_ID} onToggle={toggle} />
          <main
            id="main"
            tabIndex={-1}
            className="flex-1 px-4 py-5 outline-none md:px-6 md:py-6"
          >
            {children}
          </main>
        </div>
      </div>
    </UserContext.Provider>
  )
}
