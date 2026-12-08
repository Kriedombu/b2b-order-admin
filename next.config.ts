import type { NextConfig } from "next"

// 응답 머리글은 이 한 곳(사용자 웹과 같은 기본값) — `pnpm check:headers`가 본다
const nextConfig: NextConfig = {
  // 서버 이름을 흘리지 않는다
  poweredByHeader: false,
  // 개발 표시(왼쪽 아래 N 단추)를 끈다 — 사이드바 아래 사용자 메뉴 · 검토 막대를 가린다(어드민 시안과 같은 설정)
  devIndicators: false,
  // 개발 서버의 /_next/mcp를 끈다(기본은 켜짐 — 띄운 채 다른 사이트를 열면 경로 · 오류 · 로그가 샐 수 있다)
  // turbopackScopeHoisting: false — Turbopack 일반 빌드의 모듈 합침이 react-stately useOverlayTriggerState를 합친 묶음에서 빠뜨려
  // 로그인한 셸 화면이 모두 500이었다(「(0 , b.f) is not a function」 · Next 16.4.2 · 2026-10-30 실측 — 개발 서버는 합치지 않아 게이트가 못 봤다). pnpm check:build-shell
  // proxyClientMaxBodySize — Proxy(proxy.ts — 같은 출처 연결)가 있으면 Next는 요청 본문을 이 크기까지만 담고 나머지를 말없이 자른다(기본 10MB —
  // node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/proxyClientMaxBodySize.md). Content-Length는 그대로 넘어가 앞단이 나머지를 기다린다
  // (W7 배포 실측: 사진 본문 11MB가 500 · 약 31초 · socket hang up). 상한보다 큰 올림도 끝까지 백엔드에 닿아야 409 IMAGE_INVALID(8MB + 64KB)로 답한다 — 사용자 웹과 같은 값. pnpm check:headers
  experimental: {
    mcpServer: false,
    turbopackScopeHoisting: false,
    proxyClientMaxBodySize: "20mb",
  },
  // 점검 스크립트가 동시에 돌 때 빌드 폴더가 겹치지 않게(scripts/lib/server.mjs가 NEXT_DIST_DIR을 준다)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // 배포 이미지(Dockerfile)만 standalone — <distDir>/standalone/server.js + 쓰는 node_modules만. 게이트 · 손 시험은 next start 그대로
  // (standalone이면 next start가 「does not work with output: standalone」 경고 — node_modules/next/dist/server/next.js)
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // 점검 서버는 tsconfig.check.json(extends만)을 쓴다 — next dev가 tsconfig.json include에 .next-<tag> 글롭을 더하지 않게(scripts/lib/server.mjs)
  typescript: {
    tsconfigPath: process.env.NEXT_TSCONFIG_PATH || "tsconfig.json",
  },
  // 보안 응답 머리글 넷 — CSP는 여기서 frame-ancestors · base-uri · form-action · object-src(API · 정적 파일 — 스크립트를 돌리지 않는 응답).
  // 쪽(문서) 응답은 proxy.ts가 같은 이름 머리글로 덮는다 — default-src · script-src(요청마다 nonce · 첫 화면 스크립트 해시) + 같은 네 줄(lib/csp.ts · W8 D24)
  // + Permissions-Policy — 어드민이 쓰지 않는 브라우저 기능을 끈다(카메라 · 마이크 · 위치 · 결제 · USB · 관심 주제 — W8 D24)
  // + HSTS 1년(Preload · includeSubDomains 없음 — 고객 도메인 없이 run.app 기본 주소 · http 응답의 HSTS는 브라우저가 무시한다 RFC 6797 §8.1)
  // + X-Robots-Tag noindex — 운영에도(어드민은 검색에 잡힐 까닭이 없다 · DEPLOY_ENV와 무관 · W7)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      // 초대 수락 쪽(1.3.0): 그 쪽에서 나가는 요청에 Referer를 싣지 않는다 — 토큰은 조각(#token=)이라 원래 실리지 않지만, 쪽이 읽고 지우기 전의 한 겹 더(OWASP Forgot Password Cheat Sheet)
      {
        source: "/invite",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // 가입 신청의 사업자등록증 파일(거래처가 올린 파일 — SVG 등이면 안의 스크립트가 돌 수 있다): 그 응답만 모두 잠근다.
      // 같은 경로 · 같은 키는 뒤 규칙이 앞을 덮는다(문서 next-config-js/headers 47) — 라우트에서 단 CSP는 이 설정이 덮어 쓰지 않는다
      {
        source: "/api/admin/signups/:id/biz-cert",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox",
          },
        ],
      },
      // 승인된 거래처의 사업자등록증 다시 보기(1.10.0 · 8-③) — 같은 파일 · 같은 잠금
      {
        source: "/api/admin/accounts/:id/biz-cert",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox",
          },
        ],
      },
    ]
  },
  // 검토 모드(상태 스위치 · 검토 막대 · 목 리셋 · 시험 로그인)를 빌드 때 값으로 박는다 — 기본은 꺼짐 "0"(사용자 웹 선례)
  env: {
    NEXT_PUBLIC_REVIEW: process.env.NEXT_PUBLIC_REVIEW ?? "0",
    // 데모 빌드(lib/demo.ts — 데모 전환 2026-11-17). 정의해야 빌드 때 박힌다(없으면 0 · 빈 글)
    NEXT_PUBLIC_DEMO: process.env.NEXT_PUBLIC_DEMO ?? "0",
    NEXT_PUBLIC_DEMO_LOGIN: process.env.NEXT_PUBLIC_DEMO_LOGIN ?? "",
    NEXT_PUBLIC_DEMO_PASSWORD: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "",
    NEXT_PUBLIC_DEMO_WEB_URL: process.env.NEXT_PUBLIC_DEMO_WEB_URL ?? "",
  },
}

export default nextConfig
