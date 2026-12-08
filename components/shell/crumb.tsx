"use client"

// 빵부스러기 마지막 칸 — 쪽이 이름을 알면(상세의 항목 이름) 여기로 넘긴다.
// 레이아웃(상단바)은 쪽의 자료를 모르므로 작은 외부 저장소로 잇는다
import { useEffect, useSyncExternalStore } from "react"

let last: string | undefined
const subs = new Set<() => void>()
const set = (v: string | undefined) => {
  last = v
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}

export function useCrumbLast() {
  return useSyncExternalStore(
    subscribe,
    () => last,
    () => undefined
  )
}

/** 쪽 안에 두면 그 쪽이 보이는 동안 빵부스러기 마지막 칸이 이 이름이 된다(28자 넘으면 상단바가 줄인다 — 전체 이름은 쪽 제목에) */
export function SetCrumb({ label }: { label: string }) {
  useEffect(() => {
    set(label)
    return () => set(undefined)
  }, [label])
  return null
}
