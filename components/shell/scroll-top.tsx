"use client"

// 쪽을 옮기면 맨 위에서 시작한다(시안 S6 피드백 — 「스크롤 내린채로 다른 페이지 이동하면 스크롤이 내려간채로 다른 페이지가 로딩된다」).
// 경로(pathname)가 바뀔 때만 — 같은 쪽의 조건 바꾸기(?q · ?page …)는 그대로 둔다.
// 뒤로 · 앞으로(popstate)는 브라우저가 기억한 자리를 되살리게 건드리지 않는다
import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"

export function ScrollTop() {
  const pathname = usePathname()
  const popped = useRef(false)
  const first = useRef(true)
  useEffect(() => {
    const on = () => {
      popped.current = true
    }
    addEventListener("popstate", on)
    return () => removeEventListener("popstate", on)
  }, [])
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (popped.current) {
      popped.current = false
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" })
  }, [pathname])
  return null
}
