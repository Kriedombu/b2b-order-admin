// 링크를 단추 모양으로 — HeroUI buttonVariants 클래스를 Next Link에. 서버 컴포넌트에서도 쓴다.
// 주 행동은 채움 단추(variant primary — 파랑 · app/globals.css .button--primary). 높이 36 · 모서리 8(S4b 잰 값 · [TA])
import type { ReactNode } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { buttonVariants } from "@heroui/react"
import { ExternalLink } from "lucide-react"

import { cn } from "@/lib/utils"

/** 단추 높이 36(넓은 폭 · 좁은 폭 모두) — HeroUI 기본은 좁은 폭 40 */
export const BTN_H = "h-9 md:h-9"

type Tone = "primary" | "outline"
type Size = "sm" | "md"

/** 단추 꼴 링크의 클래스 한 곳 — 단추(HeroUI Button)와 같은 크기 규칙(sm = 단추 sm · md = BTN_H 36). 맨 a에 단추 꼴 클래스를 손으로 쓰지 않는다(6차 #27 — 레이아웃 게이트가 막는다) */
export const buttonLinkClass = ({
  tone = "primary",
  size = "md",
  className,
}: {
  tone?: Tone
  size?: Size
  className?: string
} = {}) =>
  cn(buttonVariants({ variant: tone, size }), size === "md" && BTN_H, className)

export function ButtonLink({
  href,
  tone = "primary",
  size = "md",
  className,
  scroll,
  children,
}: {
  href: string
  /** false면 이동 뒤 자리 그대로(목록 「필터 초기화」 · 「첫 페이지로」 — 6차 고침 23) */
  scroll?: boolean
  /** primary 채움(주 행동) · outline 윤곽(보조) */
  tone?: Tone
  size?: Size
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      scroll={scroll}
      className={buttonLinkClass({ tone, size, className })}
    >
      {children}
      <NavPending />
    </Link>
  )
}

/** 파일 내려받기 링크를 단추 모양으로 — Next 이동이 아니라 브라우저가 파일로 받는다(<a download>). M12 CSV 내려받기에서 더함 */
export function DownloadLink({
  href,
  tone = "outline",
  size = "md",
  className,
  fileName,
  onStart,
  describedBy,
  children,
}: {
  href: string
  tone?: Tone
  size?: Size
  className?: string
  /** 받을 파일 이름(data: 주소처럼 서버가 이름을 주지 않을 때 — 1.10.0 주문 일괄 등록 양식). 함수면 누를 때 만든다(만든 시각을 이름에 — 6차 #31) */
  fileName?: string | (() => string)
  /** 누를 때(브라우저 쪽에서 쓸 때만 — 다운로드 시작 알림 · 7차 #11) */
  onStart?: () => void
  /** 단추에 이어 읽을 설명(안내 글의 id) */
  describedBy?: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      download={typeof fileName === "string" ? fileName : true}
      aria-describedby={describedBy}
      onClick={
        typeof fileName === "function" || onStart
          ? (e) => {
              if (typeof fileName === "function")
                e.currentTarget.download = fileName()
              onStart?.()
            }
          : undefined
      }
      className={buttonLinkClass({ tone, size, className })}
    >
      {children}
    </a>
  )
}

/** 새 탭에서 여는 링크를 단추 모양으로(사업자등록증 열기 — 거래처 · 가입 신청 상세). 눈에 보이는 글 · 바깥 아이콘 · 화면 읽기용 「새 탭」 글을 받는다 */
export function NewTabLink({
  href,
  tone = "outline",
  size = "md",
  className,
  children,
  srText,
}: {
  href: string
  tone?: Tone
  size?: Size
  className?: string
  children: ReactNode
  /** 화면 읽기에만 — 「(사업자등록증 · 새 탭)」 */
  srText?: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className={buttonLinkClass({ tone, size, className })}
    >
      {children}
      <ExternalLink aria-hidden className="size-4" />
      {srText && <span className="sr-only">{srText}</span>}
    </a>
  )
}
