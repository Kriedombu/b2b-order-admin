// 환불 계좌 한 줄(주문 상세 · 취소 완료 · 환불 완료 창) — 은행 번호(예금주). 가린 번호면 끝에 안내(계약 1.8.0 RefundAccount · B09 · 결정 R05 —
// 관리자에게는 결제가 환불 대기일 때만 전체 번호가 온다)
import type { RefundAccount } from "@/lib/api/types"
import { common } from "@/lib/copy/common"

export const MASKED_NOTE = common.trade.maskedNote

export function RefundAccountText({
  account,
  after,
}: {
  account: RefundAccount
  /** 번호 뒤에 붙일 것(예: 「 · 금액」) */
  after?: React.ReactNode
}) {
  return (
    <span className="tabular-nums">
      {account.bank} {account.number} ({account.holder}){after}
      {account.masked && <span className="text-muted"> ({MASKED_NOTE})</span>}
    </span>
  )
}
