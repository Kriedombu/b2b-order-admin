"use client"

// 화면을 옮기는 동안 기다림 표시(W7 B13 · D05) — Next 링크(next/link)를 누른 뒤 새 화면이 올 때까지.
//   - NavPending: 링크 안에 둔다(useLinkStatus는 <Link>의 자손이어야 한다 · DOM을 그리지 않는다) — 대기 중인 링크 수를 한 곳(store)에 알린다
//   - NavProgress: 셸에 하나 — 맨 위 가는 막대(100ms 뒤 보임 · 짧은 이동은 깜박이지 않게) + 화면 읽기 status(늘 있는 live 영역 · 글만 바뀐다)
// loading.tsx(뼈대)를 쓰지 않는 까닭: Suspense 대체 화면이 그려지면 응답이 200으로 굳어 상세의 없는 id가 404가 아니게 된다
//   (문서 guides/streaming.md 「Status codes」 · 셸 안 404 — 결정 D31). 막대는 Suspense가 없어 상태 코드 · 초점 · 앞 화면에 손대지 않는다
// 같은 화면의 거르기 · 정렬 · 쪽 · 검색(router.push)은 목록 훅(useListNav)이 transition의 대기를 useNavBusy로 알린다(W8 운영-07 — 앞 화면은 그대로 남는다)
import { useEffect, useSyncExternalStore } from "react"
import { useLinkStatus } from "next/link"
import { common } from "@/lib/copy/common"

let pendingLinks = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** 대기 중이면 셸의 막대를 켠다 — 링크 밖(router.push를 감싼 transition)에서 */
export function useNavBusy(pending: boolean) {
  useEffect(() => {
    if (!pending) return
    pendingLinks++
    emit()
    return () => {
      pendingLinks--
      emit()
    }
  }, [pending])
}

/** 링크 안 — 이 링크가 대기 중이면 셸의 막대를 켠다 */
export function NavPending() {
  const { pending } = useLinkStatus()
  useNavBusy(pending)
  return null
}

/** 셸에 하나 — 대기 중인 링크가 있으면 맨 위 막대 + 「화면을 불러오는 중입니다」 */
export function NavProgress() {
  const busy = useSyncExternalStore(
    subscribe,
    () => pendingLinks > 0,
    () => false
  )
  return (
    <>
      <p role="status" className="sr-only">
        {busy ? common.loading.screen : ""}
      </p>
      {busy && (
        <div
          aria-hidden
          data-nav-pending
          className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] animate-[nav-show_0s_100ms_forwards] overflow-hidden opacity-0"
        >
          <div className="h-full w-1/3 translate-x-full animate-[nav-slide_1.2s_ease-in-out_infinite] rounded-full bg-accent motion-reduce:animate-none" />
        </div>
      )}
    </>
  )
}
