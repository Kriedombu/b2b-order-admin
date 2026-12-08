"use client"

// 폼 오류 요약 — S4b 폼 오류 요약 1(HeroUI Alert danger + 칸 링크 목록 · 「다시 시도」는 뺌).
// 저장 → 오류가 있으면 맨 위에 나타나고 초점이 요약으로 간다(ref로 받아 쓰는 쪽이 focus — tabIndex -1)
// → 항목을 누르면 onGo(key)로 그 칸에 초점(WCAG 3.3.1 · 3.3.3)
import { useId, type Ref } from "react"
import { Alert } from "@heroui/react"
import { common } from "@/lib/copy/common"

export type SummaryItem = {
  key: string
  label: string
  message: string
  /** 칸 id 앵커(#…) — 자바스크립트 없이도 칸으로 간다 */
  href: string
}

export function ErrorSummary({
  ref,
  title,
  items,
  onGo,
}: {
  ref?: Ref<HTMLDivElement>
  title: string
  items: SummaryItem[]
  onGo: (key: string) => void
}) {
  const titleId = useId()
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-labelledby={titleId}
      className="rounded-[var(--card-radius)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] focus-visible:ring-offset-2"
    >
      <Alert status="danger">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title id={titleId}>{title}</Alert.Title>
          <Alert.Description>{common.errorSummary.hint}</Alert.Description>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-muted marker:text-muted">
            {items.map((it) => (
              <li key={it.key}>
                {/* inline-block + 위아래 2px — 누르는 영역 높이 24(WCAG 2.5.8) */}
                <a
                  href={it.href}
                  onClick={(e) => {
                    e.preventDefault()
                    onGo(it.key)
                  }}
                  className="inline-block py-0.5 underline decoration-1 underline-offset-2 hover:text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
                >
                  {it.label} — {it.message}
                </a>
              </li>
            ))}
          </ul>
        </Alert.Content>
      </Alert>
    </div>
  )
}
