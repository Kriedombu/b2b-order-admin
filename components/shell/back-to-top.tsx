"use client"

// 맨 위로 떠 있는 단추 — 사용자 웹 components/site/back-to-top.tsx를 옮겼다. (admin) 레이아웃이 한 번 둔다
// - 한 화면 넘게 내렸을 때만 그린다(그 전에는 문서에 없다 — Tab으로도 닿지 않는다). 셸 뒤에 있어 Tab 순서는 본문 다음
// - 누르면(Enter · Space 포함) 맨 위로 + 초점을 본문 첫머리(<main id="main" tabIndex={-1}>)로 — 다음 Tab이 본문 첫 요소로 간다.
//   움직임 줄이기면 부드러운 스크롤 없이 바로
// - 크기 44 × 44(md 이상 40) — SC 2.5.8 최소 24 × 24 위. 접근 이름 「맨 위로」
// - 다른 누르는 요소를 가리지 않는다: 오른쪽 아래 16px에 두고, 같은 세로 줄에 떠 있는 것(알림 .toast · 화면의 아래 고정 행동 막대 등
//   [data-float-avoid]를 단 것 — 검토 막대)이 있으면 그 위로 올라간다. 서랍 · 확인 창은 HeroUI 덮개(z 100000) 아래(z-30)라 덮개가 위에 그려진다
// - 열린 창이 있으면 감춘다(app/globals.css 끝 규칙 — data-slot=back-to-top)
import { useEffect, useRef, useState } from "react"
import { Button } from "@heroui/react"
import { ArrowUpIcon } from "lucide-react"
import { common } from "@/lib/copy/common"

const GAP = 16
const AVOID = ".toast-region .toast, [data-float-avoid]"

export function BackToTop() {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const [bottom, setBottom] = useState(GAP)

  useEffect(() => {
    const update = () => setShown(window.scrollY > window.innerHeight)
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  // 비킬 것 — 같은 세로 줄(가로로 겹치는)에 떠 있는 것 가운데 가장 높은 것의 위로. 알림은 들어오며 움직이므로 조금 뒤 한 번 더 잰다
  useEffect(() => {
    if (!shown) return
    let frame = 0
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const measure = () => {
      frame = 0
      const el = ref.current
      if (!el) return
      const b = el.getBoundingClientRect()
      let next = GAP
      for (const a of document.querySelectorAll(AVOID)) {
        const r = a.getBoundingClientRect()
        if (!r.width || !r.height || r.top >= window.innerHeight) continue
        if (r.right <= b.left || r.left >= b.right) continue
        next = Math.max(next, window.innerHeight - r.top + GAP / 2)
      }
      setBottom(Math.round(next))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const later = () => {
      schedule()
      const t = setTimeout(() => {
        timers.delete(t)
        schedule()
      }, 450)
      timers.add(t)
    }
    const observer = new MutationObserver(later)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener("resize", schedule)
    schedule()
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", schedule)
      cancelAnimationFrame(frame)
      for (const t of timers) clearTimeout(t)
    }
  }, [shown])

  if (!shown) return null

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
    const main =
      document.getElementById("main") ?? document.querySelector("main")
    main?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={ref}
      data-slot="back-to-top"
      className="fixed right-4 z-30"
      style={{ bottom }}
    >
      <Button
        isIconOnly
        size="lg"
        variant="outline"
        aria-label={common.shell.toTop}
        onPress={toTop}
        className="rounded-full bg-surface shadow-overlay [--button-bg:var(--surface)]"
      >
        <ArrowUpIcon aria-hidden className="size-5" />
      </Button>
    </div>
  )
}
