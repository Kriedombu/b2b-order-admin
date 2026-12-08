// 무통장 입금 확인 창의 대조 블록(추가 기능 요청서 11-① · W8) — 거래처는 입금자명에 주문번호를 적도록 안내받는다.
// 통장 내역과 견줄 두 값(주문번호 · 금액)을 크게 · 같은 꼴로(결제 목록 창 · 주문 상세 창)
import { formatWon } from "@/lib/format"
import { common } from "@/lib/copy/common"

export function TransferCheck({
  orderNumber,
  amount,
}: {
  orderNumber: string
  amount: number
}) {
  return (
    <div
      data-transfer-check
      className="flex flex-col gap-2 rounded-(--radius) bg-surface-secondary px-4 py-3"
    >
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1">
        <dt className="text-sm text-muted">{common.trade.orderNumber}</dt>
        <dd data-big className="text-xl font-semibold tabular-nums">
          {orderNumber}
        </dd>
        <dt className="text-sm text-muted">{common.trade.amount}</dt>
        <dd data-big className="text-xl font-semibold tabular-nums">
          {formatWon(amount)}
        </dd>
      </dl>
      <p className="text-sm">{common.trade.transferHint}</p>
    </div>
  )
}
