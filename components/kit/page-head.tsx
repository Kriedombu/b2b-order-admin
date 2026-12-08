// 쪽 머리 — 부품 하나(어드민 시안 S5의 ga/ · na/ · da/ 세 벌을 모았다). S4b 쪽 머리 2(Catalyst) + S4a 목록 · 상세 꼴.
//   [← 뒤로 링크]  제목(h1) [배지]                [행동 자리]
//                  설명 한 줄 · 보조 줄(번호 · 만든 날 — 작은 숫자 글)
// 제목은 [TA] 20/600 줄 28. 긴 제목은 어절 단위로 줄바꿈(break-keep + 넘치면 아무 데서나) — 레이아웃이 깨지지 않게. 서버 컴포넌트
import type { ReactNode } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { ArrowLeft } from "lucide-react"

/** 「← 목록」 링크 — 글자 단추 꼴(누르는 높이 36) */
const BACK =
  "inline-flex min-h-9 shrink-0 items-center gap-1 rounded-(--radius) px-2 text-sm font-medium text-muted outline-none hover:bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] hover:text-foreground focus-visible:shadow-[0_0_0_2px_var(--focus)]"

export function PageHead({
  title,
  description,
  badge,
  meta,
  back,
  actions,
}: {
  title: string
  /** 제목 아래 설명 한 줄(목록 꼴) */
  description?: ReactNode
  /** 제목 옆 배지(상태 배지 등) */
  badge?: ReactNode
  /** 제목 아래 작은 보조 줄(번호 · 만든 날 — 상세 꼴) */
  meta?: ReactNode
  /** 제목 앞 「← 목록」 — 상세 · 만들기 꼴(미리 불러오지 않는다 — 3차 검토 ② · 메뉴 링크와 같은 경로라 웹킷 취소 오류의 같은 뿌리) */
  back?: { href: string; label: string }
  /** 오른쪽 행동 자리(주 단추 · 메뉴) — ButtonLink · Button을 넣는다 */
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      {back && (
        <Link href={back.href} prefetch={false} className={BACK}>
          <ArrowLeft aria-hidden className="size-4" />
          {back.label}
          <NavPending />
        </Link>
      )}
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-xl/7 font-semibold [overflow-wrap:anywhere] break-keep text-foreground">
            {title}
          </h1>
          {badge}
        </div>
        {description && (
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        )}
        {meta && (
          <p className="mt-0.5 text-xs text-muted tabular-nums">{meta}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  )
}
