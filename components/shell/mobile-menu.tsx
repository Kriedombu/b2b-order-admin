"use client"

// 좁은 폭(768 미만) 메뉴 — 상단바 왼쪽 메뉴 단추 → 왼쪽 서랍(판 288 · 고정 폭 판을 위치로 밀어 넣는다). 링크를 누르면 닫힌다.
// 서랍 안은 늘 펼친 판(접힘 상태와 무관)
import { Button, Drawer, useOverlayState } from "@heroui/react"
import { Menu } from "lucide-react"

import { RailContext } from "./rail"
import { SidePanel } from "./side-panel"
import { common } from "@/lib/copy/common"

export function MobileMenu() {
  const state = useOverlayState()
  return (
    <Drawer state={state}>
      <Button
        variant="ghost"
        isIconOnly
        aria-label={common.shell.openMenu}
        className="-ms-2 md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </Button>
      <Drawer.Backdrop>
        <Drawer.Content placement="left">
          <Drawer.Dialog
            aria-label={common.shell.menu}
            className="w-72 overflow-y-auto p-0"
          >
            <Drawer.CloseTrigger
              aria-label={common.shell.closeMenu}
              className="z-10"
            />
            <RailContext.Provider value={false}>
              <SidePanel onGo={state.close} fill />
            </RailContext.Provider>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  )
}
