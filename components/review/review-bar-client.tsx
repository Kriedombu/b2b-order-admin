"use client"

// 검토 막대(브라우저 쪽) — 화면 아래 고정 · 높이 40 한 줄(넘치면 막대 안에서 가로 스크롤 — 좁은 폭에서 여러 줄로 커져 쪽을 가리지 않게).
// 상태는 링크(?state=)로 바꾼다 — 다른 쿼리(q · sort · page …)는 그대로 둔다. 목 리셋은 resetUrl에 POST 뒤 새로 고침.
// 꼴은 어드민 시안의 노란 막대(사용자 웹은 짙은 막대) — 화면과 섞이지 않게 검토 도구임이 보이는 색.
// 막대가 있으면 app/globals.css가 --review-h 40을 켠다(쪽 아래 여백 · 사이드바 높이) · 맨 위로 단추는 data-float-avoid로 비킨다
import { useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { ReviewScreen } from "./mode"

export type ReviewBarProps = {
  /** 화면마다 고를 수 있는 상태 — 처음 맞는 화면(pattern) */
  screens: readonly ReviewScreen[]
  /** 목 리셋 주소(POST) — 없으면 단추를 그리지 않는다. 목 API를 잇는 단계에서 "/api/admin/review/reset"을 넘긴다 */
  resetUrl?: string
  /** 막대에 덧붙일 한 줄(로그인 쪽의 견본 계정 안내 등) — 검토 도구 글이라 화면 디자인에 들이지 않는다 */
  note?: string | null
}

// 노랑 바탕 #fff7d6 위 글 #6b5a12 · 흰 칸 위 같은 글 — 4.5:1 이상
// 글자 · 바탕을 판과 상관없이 고정한 짝이라 초점 고리도 막대 안에서 고정한다(--focus는 다크에서 밝은 색 — 노랑 · 흰 칸 위에서 보이지 않는다). #6b5a12는 노랑 위 6.31 · 흰 칸 위 6.78
const CHIP =
  "inline-flex h-7 shrink-0 items-center rounded border border-[#e5d48a] bg-white px-2 outline-none hover:bg-[#fdf3c4] focus-visible:shadow-[0_0_0_2px_var(--focus)] aria-[current=true]:bg-[#6b5a12] aria-[current=true]:text-white"

export function ReviewBarClient({ screens, resetUrl, note }: ReviewBarProps) {
  const pathname = usePathname()
  const sp = useSearchParams()
  const router = useRouter()
  const [busy, start] = useTransition()
  const screen = screens.find((s) => new RegExp(s.pattern).test(pathname))
  const cur = sp.get("state") ?? ""
  const href = (id: string) => {
    const p = new URLSearchParams(sp.toString())
    if (id) p.set("state", id)
    else p.delete("state")
    const s = p.toString()
    return s ? `${pathname}?${s}` : pathname
  }
  const reset = async () => {
    if (!resetUrl) return
    await fetch(resetUrl, { method: "POST" })
    start(() => router.refresh())
  }
  const states = screen
    ? [{ id: "", label: "기본" }, ...screen.states.filter((s) => s.id)]
    : []
  return (
    <section
      aria-label="검토 도구"
      data-slot="review-bar"
      data-float-avoid
      className="fixed inset-x-0 bottom-0 z-30 flex h-10 items-center gap-1 overflow-x-auto border-t border-[#e5d48a] bg-[#fff7d6] px-3 text-xs whitespace-nowrap text-[#6b5a12] [--focus:#6b5a12]"
    >
      <span className="me-1 shrink-0 font-semibold">
        검토{screen ? ` · ${screen.title}` : ""}
      </span>
      {states.map((s) => (
        <Link
          key={s.id || "base"}
          href={href(s.id)}
          replace
          scroll={false}
          aria-current={cur === s.id ? "true" : undefined}
          className={CHIP}
        >
          {s.label}
        </Link>
      ))}
      {note && <span className="ms-2 shrink-0 select-all">{note}</span>}
      {resetUrl && (
        <span className="ms-auto flex shrink-0 items-center gap-1 ps-2">
          <span aria-live="polite">{busy ? "되돌리는 중…" : ""}</span>
          <button type="button" onClick={reset} className={CHIP}>
            목 리셋
          </button>
        </span>
      )}
    </section>
  )
}
