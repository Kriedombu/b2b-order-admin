// 지금 위치 · 빵부스러기 — 메뉴(lib/admin.ts NAV)에서 만든다. 서버 · 브라우저 둘 다 쓴다
import type { AdminRole } from "@/lib/api/types"
import { can } from "@/lib/platform"

import { NAV, PLATFORM_NAV, type NavGroup, type NavItem } from "./admin"
import { common } from "@/lib/copy/common"

/** 그 역할에 보일 메뉴 — 권한이 없는 메뉴를 빼고, 빈 묶음도 뺀다(셸 · 서랍) */
export function menuFor(role: AdminRole): NavGroup[] {
  return [...NAV, PLATFORM_NAV]
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => !i.need || can(role, i.need)),
    }))
    .filter((g) => g.items.length > 0)
}

const flat = (items: NavItem[]): NavItem[] =>
  items.flatMap((i) => [i, ...(i.children ? flat(i.children) : [])])
// 역할과 무관하게 모든 메뉴(숨긴 메뉴의 주소로 들어와도 빵부스러기는 같은 이름 — 본문이 403)
const ALL_LINKS = flat([...NAV, PLATFORM_NAV].flatMap((g) => g.items))
const trim = (p: string) => p.replace(/\/+$/, "") || "/"

/** 지금 위치 — 주소와 맞는 링크 가운데 가장 구체적인 것 하나(사용자 웹 site-nav 규칙).
 *  「/」와 exact 링크는 정확히 같을 때만 · 나머지는 하위 주소까지(상세 /items/A-1 → 「목록」 /items) */
export function currentHref(pathname: string): string | undefined {
  const p = trim(pathname)
  let best: string | undefined
  for (const l of ALL_LINKS) {
    const h = trim(l.href)
    const hit = p === h || (!l.exact && h !== "/" && p.startsWith(h + "/"))
    if (hit && (!best || h.length > best.length)) best = l.href
  }
  return best
}

/** 주소 → 메뉴 이름. 같은 주소가 묶음과 하위에 다 있으면 묶음 이름(/items → 「항목」, 하위 「목록」이 아니라) */
const LABEL = new Map<string, string>()
for (const l of ALL_LINKS)
  if (!LABEL.has(trim(l.href))) LABEL.set(trim(l.href), l.label)

export type Crumb = { href?: string; label: string }

/** 빵부스러기 — 주소의 앞부분마다 메뉴에 있는 이름을 잇는다. 첫 칸은 「홈」, 마지막 칸은 링크 없음.
 *  마지막 칸이 메뉴에 없으면(상세 /items/A-1) 쪽이 넘긴 이름(last — components/shell/crumb.tsx SetCrumb), 없으면 주소 조각 */
export function crumbsFor(pathname: string, last?: string): Crumb[] {
  const p = trim(pathname)
  if (p === "/") return [{ label: LABEL.get("/") ?? common.nav.home }]
  const segs = p.split("/").filter(Boolean)
  const out: Crumb[] = [{ href: "/", label: common.nav.home }]
  segs.forEach((seg, i) => {
    const href = "/" + segs.slice(0, i + 1).join("/")
    const end = i === segs.length - 1
    const label = LABEL.get(href)
    if (end) out.push({ label: last ?? label ?? decodeSeg(seg) })
    else if (label) out.push({ href, label })
  })
  return out
}

function decodeSeg(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
