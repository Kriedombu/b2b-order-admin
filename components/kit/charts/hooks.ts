"use client"

// 차트 공용 훅 — 크기 · 움직임 줄이기
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react"

/** 요소 폭(px) — 처음 그림(서버)에선 0 */
export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) =>
      setW(Math.round(e.contentRect.width))
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

const RM = "(prefers-reduced-motion: reduce)"
export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(RM)
      m.addEventListener("change", cb)
      return () => m.removeEventListener("change", cb)
    },
    () => matchMedia(RM).matches,
    () => true // 서버 — 움직임 없음으로 두면 첫 그림이 튀지 않는다
  )
}
