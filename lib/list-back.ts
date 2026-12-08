// 상세 → 목록 돌아가기(W8 개선 운영-03) — 목록의 상세 링크가 붙인 from(그 목록 경로 + 거르기 · 쪽 조건)을 검사해 「목록」 주소로 쓴다.
// 같은 출처 경로만 · 그 구역의 목록 경로(allow)만 — 바깥 주소(https://… · //…)나 다른 구역이면 기본 목록(lib/api/session.ts safeFrom과 같은 꼴)
export const FROM_PARAM = "from"

export function listBack(
  raw: string | string[] | undefined,
  fallback: string,
  allow: readonly string[] = [fallback]
): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (!v || v.length > 500 || !v.startsWith("/") || v.startsWith("//"))
    return fallback
  if (/[\\\s]/.test(v)) return fallback
  let u: URL
  try {
    u = new URL(v, "http://list.invalid")
  } catch {
    return fallback
  }
  if (u.origin !== "http://list.invalid" || !allow.includes(u.pathname))
    return fallback
  return u.pathname + u.search
}

/** 목록에서 상세로 갈 때 — 지금 목록에 조건이 있으면 from으로 싣는다(없으면 링크 그대로) */
export function withFrom(href: string, path: string, query: string): string {
  if (!query || href.includes("?")) return href
  return `${href}?${FROM_PARAM}=${encodeURIComponent(`${path}?${query}`)}`
}
