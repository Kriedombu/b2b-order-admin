import type { MetadataRoute } from "next"

import { ADMIN } from "@/lib/admin"

// 웹 앱 manifest(W7 D08) — /manifest.webmanifest · application/manifest+json · <link rel="manifest">는 Next가 단다(파일 규약 manifest.md).
// 세션 없이 열린다 — proxy.ts matcher가 .webmanifest를 보지 않는다(로그인 쪽이 부른다).
// 아이콘은 파비콘(app/icon.svg)과 홈 화면 아이콘(app/apple-icon.png — iOS는 SVG를 받지 않는다 · 180px 네모 꽉 채움 · 모서리는 iOS가 둥글린다).
// 그림은 사이드바 로고 자리와 같은 초록 고리(2026-11-16 사용자 — 전에 쓰던 「나」 칸은 사용자 웹으로 감). 파비콘은 다크 탭에서 밝힌 강조색(#9ac059 · 사파리는 SVG 안 미디어 질의를 무시할 수 있음)
// theme_color(합본 R41)는 권고라 넣지 않았다 — 화면 모드 셋(라이트 · 다크)에 맞출 값을 정할 때 같이
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: ADMIN.name,
    short_name: ADMIN.name,
    lang: "ko",
    start_url: "/",
    display: "browser",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/apple-icon.png", type: "image/png", sizes: "180x180" },
    ],
  }
}
