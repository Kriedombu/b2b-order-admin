"use client"

// 루트 레이아웃 오류 → 500 틀. 루트 레이아웃을 바꿔 그리므로 html · body · 글꼴 · 토큰 CSS를 여기서 다시 둔다(문서 error.md global-error).
// 링크 라우터 · 알림 자리는 없다 — 「홈으로」는 일반 <a>(쪽 새로 불러오기). 화면 모드는 ThemeScript(브라우저에서 그려지므로 그린 뒤 붙인다)
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
import { useEffect } from "react"

import { DemoBand } from "@/components/demo/demo-band"
import { ErrorFrame } from "@/components/kit/error-frame"
import { DEMO } from "@/lib/demo"
import { RetryButton } from "@/components/kit/nav-buttons"
import { ThemeScript } from "@/components/theme/theme-script"
import { buttonLinkClass } from "@/components/kit/button-link"
import { common } from "@/lib/copy/common"

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        {DEMO && <DemoBand />}
        <title>{common.page.globalError}</title>
        <ErrorFrame
          code="500"
          actions={
            <>
              {/* 루트 레이아웃이 깨진 상태라 쪽을 새로 불러온다(Link 아님 — 규칙은 eslint.config.mjs에서 이 파일만 끈다) */}
              <a href="/" className={buttonLinkClass({ tone: "outline" })}>
                {common.action.home}
              </a>
              <RetryButton onRetry={retry} />
            </>
          }
        />
      </body>
    </html>
  )
}
