"use client"

// 데모 띠(데모 전환 2026-11-17 — 데모 빌드에서만 · app/layout.tsx · global-error.tsx) — 모든 화면 맨 위 한 줄:
// 「데모 사이트입니다 · 매시 정각에 처음 모습으로 돌아갑니다 · N분 남음 · 메일은 보내지 않습니다」(사용자 웹과 같은 글).
//  - 남은 분은 브라우저 시계로 다음 정각까지(lib/demo.ts minutesToNextHour — 사용자 웹과 같은 셈 · 분 경계 + 50ms마다 다시 셈 — 웹 demo-bar와 같은 때). 서버 HTML · 첫 그림은 「--분」 — 글자 수가 같아 붙은 뒤에도 띠가 밀리지 않는다
//  - 색은 사용자 웹 데모 띠와 같다(토큰 --demo-band · --demo-band-foreground — app/globals.css · 초점 고리도 띠 글자색 — 띠 위에서 --focus는 묻힌다)
//  - 768 아래는 줄인 글 한 줄(「데모 · N분 뒤 처음 모습으로」 · 링크 「쇼핑몰」 — 사용자 웹과 같은 꼴) · 띠 높이는 CSS 변수 --demo-h(app/globals.css — 폭마다 고정 · 셸 · 로그인 쪽 최소 높이가 이 값을 뺀다) — 화면 높이가 띠만큼 넘치지 않게
//  - 오른쪽 얇은 링크 「쇼핑몰 화면 보기」(사용자 2026-11-17 — 어드민 ↔ 웹 오가기) — 빌드 값 NEXT_PUBLIC_DEMO_WEB_URL이 있을 때만 · 새 탭.
//    링크 이름 = 보이는 글(좁은 창은 「쇼핑몰」) · 새 탭 · 체험 거래처 안내는 설명(aria-describedby) · 띠 높이는 그대로(링크가 띠보다 낮다 — 포커스 링이 띠 안에 든다)
import { useEffect, useId, useState } from "react"

import { ExternalLinkIcon } from "lucide-react"

import { shell } from "@/lib/copy/shell"
import { DEMO_WEB_URL, minutesToNextHour } from "@/lib/demo"

export function DemoBand() {
  const [min, setMin] = useState<number | null>(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      const now = new Date()
      setMin(minutesToNextHour(now))
      // 다음 분 경계(+50ms)에 다시 — 사용자 웹 components/site/demo-bar.tsx와 같은 때에 바뀐다
      t = setTimeout(
        tick,
        60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50
      )
    }
    tick()
    return () => clearTimeout(t)
  }, [])
  const d = shell.demo
  const hintId = useId()
  return (
    <div
      role="note"
      data-slot="demo-band"
      className="flex h-(--demo-h) items-center justify-center gap-2 overflow-hidden bg-(--demo-band) px-3 text-center text-xs leading-4 font-medium text-(--demo-band-foreground) md:px-4"
    >
      {/* 한 줄 고정(nowrap · 넘치면 말줄임) — 768 아래는 줄인 글(사용자 웹 demo-bar와 같은 꼴 · 2026-11-17 「권고대로」) */}
      <p data-slot="demo-text" className="min-w-0 truncate">
        <span data-slot="demo-short" className="tabular-nums md:hidden">
          {d.short(min === null ? "--" : String(min).padStart(2, "0"))}
        </span>
        <span className="max-md:hidden">
          {d.band} · {d.reset} ·{" "}
          <span data-slot="demo-left" className="tabular-nums">
            {d.left(min === null ? "--" : String(min).padStart(2, "0"))}
          </span>{" "}
          · {d.mail}
        </span>
      </p>
      {DEMO_WEB_URL && (
        <a
          href={DEMO_WEB_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-slot="demo-to-web"
          aria-describedby={hintId}
          title={d.toWeb.hint}
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-sm border border-current/40 px-1.5 whitespace-nowrap underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--demo-band-foreground) focus-visible:outline-solid md:px-2"
        >
          <span className="md:hidden">{d.toWeb.short}</span>
          <span className="max-md:hidden">{d.toWeb.label}</span>
          {/* 사용자 웹 「관리자 화면 보기」와 같은 아이콘(lucide ExternalLinkIcon · size-3 · 글자색 — 사용자 2026-11-17 「아이콘으로 통일」) */}
          <ExternalLinkIcon aria-hidden className="size-3" />
          <span id={hintId} hidden>
            {d.toWeb.hint}
          </span>
        </a>
      )}
    </div>
  )
}
