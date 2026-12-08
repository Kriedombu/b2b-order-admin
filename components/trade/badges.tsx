// 거래 화면(견적 · 주문 · 결제)이 같이 쓰는 표시 — 상태 배지 셋 · 입금 기한까지 남은 때. 색 + 글자 + 아이콘(색만으로 뜻을 전하지 않는다). 서버 컴포넌트에서도 쓴다
import { AlarmClock, CalendarClock, CalendarX } from "lucide-react"

import { StatusBadge } from "@/components/kit/status-badge"
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  QuoteStatus,
} from "@/lib/api/types"
import {
  dueOf,
  orderStatusLabel,
  ORDER_TONES,
  paymentStatusLabel,
  PAYMENT_TONES,
  QUOTE_STATUS_LABEL,
  QUOTE_TONES,
} from "@/lib/b2b"
import { cn } from "@/lib/utils"

/** method를 주면 무통장 입금 대기는 「입금 대기」(1.10.0 판단 가 — 카드는 「결제 대기」) · 모르면 「결제 대기」 */
export const OrderBadge = ({
  status,
  method,
}: {
  status: OrderStatus
  method?: PaymentMethod
}) => (
  <StatusBadge status={orderStatusLabel(status, method)} map={ORDER_TONES} />
)
export const PaymentBadge = ({
  status,
  method,
}: {
  status: PaymentStatus
  method?: PaymentMethod
}) => (
  <StatusBadge
    status={paymentStatusLabel(status, method)}
    map={PAYMENT_TONES}
  />
)
export const QuoteBadge = ({ status }: { status: QuoteStatus }) => (
  <StatusBadge status={QUOTE_STATUS_LABEL[status]} map={QUOTE_TONES} />
)

/** 입금 기한까지 남은 때(MA31) — 지남(위험) · 오늘 마감(주의 · 굵게) · n일 남음(보조). now는 서버가 정한 시각(화면 그리기와 맞춘다) */
export function DueText({ deadline, now }: { deadline: string; now: number }) {
  const d = dueOf(deadline, now)
  const Icon =
    d.tone === "over"
      ? CalendarX
      : d.tone === "today"
        ? AlarmClock
        : CalendarClock
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap",
        d.tone === "over" && "font-semibold text-danger",
        d.tone === "today" && "font-semibold text-warning-soft-foreground",
        d.tone === "later" && "text-muted"
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {d.text}
    </span>
  )
}
