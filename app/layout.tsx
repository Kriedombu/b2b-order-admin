import type { Metadata, Viewport } from "next"
import { connection } from "next/server"

// 한글 글꼴: Pretendard 동적 서브셋 — 화면에 쓰인 글자 조각만 내려받는다
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
import { ThemeScript } from "@/components/theme/theme-script"
import { AriaRouter } from "@/components/kit/aria-router"
import { Toaster } from "@/components/kit/toaster"
import { DemoBand } from "@/components/demo/demo-band"
import { ADMIN } from "@/lib/admin"
import { DEMO } from "@/lib/demo"
import { THEME_COLOR } from "@/lib/theme"

export const metadata: Metadata = {
  title: { default: ADMIN.name, template: `%s · ${ADMIN.name}` },
  // 검색에 잡히지 않게(메타 robots — 응답 머리글 X-Robots-Tag noindex · /robots.txt와 함께 · 어드민은 데모든 운영이든 늘)
  robots: { index: false, follow: false },
}

// 브라우저 틀 색(W8 R41) — OS 설정마다 하나씩. 고른 모드가 있으면 첫 화면 스크립트 · applyTheme이 둘 다 그 색으로(lib/theme.ts)
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
}

// 루트는 html · body · 글꼴 · 링크 라우터 · 알림 자리 · 토큰 CSS만 — 셸은 app/(admin)/layout.tsx가 그린다(로그인 · 오류 쪽은 셸 밖).
// HeroUI v3는 Provider가 없다. 화면 모드(시스템 · 라이트 · 다크 — lib/theme.ts)는 <head>의 ThemeScript가 그리기 전에 <html>에
// data-theme · class · color-scheme으로 붙인다 — 서버 HTML과 달라지는 것은 <html> 속성뿐이라 그 한 단계만 suppressHydrationWarning
// 모든 쪽을 동적으로 — CSP nonce는 요청 때 그리는 쪽에만 붙는다(proxy.ts · lib/csp.ts · 문서 content-security-policy 「Forcing dynamic rendering」 · W8 D24)
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection()
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        {/* HeroUI 링크 부품의 클라이언트 이동 · 알림 자리 — 앱에 한 번 */}
        <AriaRouter>
          {/* 데모 빌드에서만 맨 위 띠(데모 전환 2026-11-17 · lib/demo.ts) */}
          {DEMO && <DemoBand />}
          {children}
          <Toaster />
        </AriaRouter>
      </body>
    </html>
  )
}
