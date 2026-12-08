"use client"

// 화면 모드를 <html>에 붙인다(lib/theme.ts) — 루트 레이아웃 · 전역 오류 쪽의 <head>에 하나.
//   1. 인라인 스크립트 — HTML을 읽는 동안 그리기 전에 실행된다(새로 불러올 때 깜박임 없음 · 설치본 문서 preventing-flash-before-hydration).
//      서버에서는 type text/javascript · 브라우저 렌더에서는 text/plain(React가 <script>를 그린다고 개발 경고를 내지 않게 — 같은 문서의 InlineScript)
//   2. 그린 뒤(useLayoutEffect) 다시 붙이고 바뀔 때마다 붙인다 — 개발 모드의 두 번 마운트가 <html> 속성을 지우는 것 · 전역 오류 쪽(브라우저에서만 그림) ·
//      시스템 모드에서 OS 설정을 바꿈 · 다른 탭에서 고름
import { useLayoutEffect } from "react"

import { THEME_SCRIPT, applyTheme, subscribeTheme } from "@/lib/theme"

export function ThemeScript() {
  useLayoutEffect(() => {
    applyTheme()
    return subscribeTheme(() => applyTheme())
  }, [])
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  )
}
