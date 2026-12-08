// 상태 배지 — S4b 1(HeroUI Chip soft · 아이콘 + 색 글자). 색만으로 뜻을 전하지 않는다(글 + 아이콘 모양).
// 표현은 시안 2: 알약 꼴(9999px) · 글자 600 · 줄바꿈 없음([TA] · [FA]). 서버 컴포넌트에서도 쓴다.
//
// 부품은 도메인을 모른다 — 받은 상태 이름을 그대로 쓰고, 색 · 아이콘은 대응표(map)에서 찾는다.
// 기본 대응표(STATUS_TONES)는 흔한 다섯(진행 · 대기 · 완료 · 실패 · 취소)이고, 화면은 map으로 바꾸거나 더한다. 표에 없으면 회색 + 점
import { Chip } from "@heroui/react"
import {
  Ban,
  Circle,
  CircleCheck,
  CircleX,
  Clock,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

/** 색 — HeroUI Chip color(옅은 바탕 · 글자 쌍은 app/globals.css 토큰 *-soft · *-soft-foreground) */
export type StatusColor =
  "accent" | "warning" | "success" | "danger" | "default"
export type StatusTone = { color: StatusColor; icon: LucideIcon }

export const STATUS_TONES: Record<string, StatusTone> = {
  진행: { color: "accent", icon: LoaderCircle },
  대기: { color: "warning", icon: Clock },
  완료: { color: "success", icon: CircleCheck },
  실패: { color: "danger", icon: CircleX },
  취소: { color: "default", icon: Ban },
}

const FALLBACK: StatusTone = { color: "default", icon: Circle }

export function toneOf(
  status: string,
  map: Record<string, StatusTone> = STATUS_TONES
): StatusTone {
  return map[status] ?? FALLBACK
}

export function StatusBadge({
  status,
  map,
  className,
}: {
  status: string
  /** 상태 → 색 · 아이콘. 없으면 STATUS_TONES */
  map?: Record<string, StatusTone>
  className?: string
}) {
  const { color, icon: Icon } = toneOf(status, map)
  return (
    <Chip
      size="sm"
      variant="soft"
      color={color}
      className={cn("rounded-full font-semibold whitespace-nowrap", className)}
    >
      <Icon aria-hidden className="size-3.5" />
      {status}
    </Chip>
  )
}
