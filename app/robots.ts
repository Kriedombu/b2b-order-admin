import type { MetadataRoute } from "next"

// /robots.txt — 모든 로봇에게 전부 막음(어드민은 검색에 잡힐 까닭이 없다 — 데모 전환 2026-11-17 · 응답 머리글 X-Robots-Tag noindex · 메타 robots와 함께)
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } }
}
