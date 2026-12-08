"use client"

// 주문 상세의 담당자 행동 창(M07 · M08) — 지금 상태에서 할 수 있는 것만 머리에 단추로 온다(계약 actions — MA08).
// 모두 확인 창: 무엇이 바뀌는지(전 → 뒤) · 재고 · 결제 · 거래처에게 가는 것. 상태를 넘기는 명령은 화면이 본 상태(from)를 같이 보내
// 다른 곳에서 먼저 바뀌었으면 서버가 409로 거절한다(MA29) — 이유를 창 안에 보이고(창은 열린 채) 닫으면 화면을 새로 그린다.
// 요청 거절(1.10.0 · 6-①)은 사유 칸(2-200자 — 거래처가 그대로 읽는다) · 요청 전 상태로 돌아간다.
// 칸 오류(송장 422)는 칸에. 성공하면 알림 → 화면을 새로(머리 단추 · 이력 · 결제가 새 상태로)
import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { TriangleAlert } from "lucide-react"

import { ConfirmDanger } from "@/components/kit/confirm"
import {
  SelectInput,
  TextAreaInput,
  TextInput,
} from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import { DueText } from "@/components/trade/badges"
import {
  cancelOrderByStaff,
  confirmCardPayment,
  confirmTransfer,
  newIdempotencyKey,
  rejectClaim,
  updateOrderStatus,
  updateShipment,
} from "@/lib/api/client"
import type {
  AdminOrderAction,
  AdminOrderAdvance,
  AdminOrderDetail,
  OrderStatus,
  Problem,
} from "@/lib/api/types"
import {
  CARRIERS,
  dueOf,
  eul,
  josa,
  orderActionLabel,
  ORDER_STATUS_LABEL,
  orderStatusLabel,
  REASON_INPUT_MAX,
  REASON_INPUT_MIN,
  TRACKING_PATTERN,
} from "@/lib/b2b"
import {
  BankField,
  bankErrors,
  bankValueOf,
  type BankDraft,
} from "@/components/trade/bank-field"
import { RefundAccountText } from "@/components/trade/refund-account"
import { TransferCheck } from "@/components/trade/transfer-check"
import { b2b } from "@/lib/copy/b2b"
import { orders } from "@/lib/copy/orders"
import { formatDate, formatNumber, formatWon } from "@/lib/format"

const dueDay = (deadline: string) => formatDate(Date.parse(deadline) - 1)
/** 요청 전 상태(1.10.0 · 6-① — 거절하면 돌아갈 상태) — 이력에서 지금 요청 줄 바로 앞의 다른 상태(서버가 같은 규칙으로 돌린다 · 화면은 안내만) */
function beforeClaim(o: AdminOrderDetail): OrderStatus {
  const i = o.history.findLastIndex((h) => h.status === o.status)
  const prev = o.history
    .slice(0, Math.max(i, 0))
    .findLast((h) => h.status !== o.status)
  return prev?.status ?? (o.status === "return_requested" ? "shipped" : "paid")
}

/** 행동 → 넘길 상태(상태 넘기기 연산으로 가는 것만) */
const TO: Partial<Record<AdminOrderAction, AdminOrderAdvance["to"]>> = {
  prepare: "preparing",
  ship: "shipped",
  complete_cancel: "canceled",
  complete_return: "returned",
  complete_refund: "refunded",
  revert_prepare: "paid",
  revert_transfer: "awaiting_payment",
}
/** 끝난 뒤 알림 */
const DONE: Record<AdminOrderAction, string> = {
  confirm_transfer: orders.actions.done.confirmTransfer,
  prepare: orders.actions.done.prepare,
  ship: orders.actions.done.ship,
  complete_cancel: orders.actions.done.completeCancel,
  complete_return: orders.actions.done.completeReturn,
  complete_refund: orders.actions.done.completeRefund,
  edit_shipment: orders.actions.done.editShipment,
  revert_prepare: orders.actions.done.revertPrepare,
  revert_transfer: orders.actions.done.revertTransfer,
  confirm_card: orders.actions.done.confirmCard,
  cancel_order: orders.actions.done.cancelOrder,
  reject_claim: orders.actions.done.rejectClaim,
}
/** 되돌릴 수 없는 일 · 되돌리기는 위험 색(카드 「환불 완료」도 — 누르면 결제 대행사가 돈을 돌려준다 · 1.3.0 — 아래 tone) */
const DANGER: readonly AdminOrderAction[] = [
  "complete_cancel",
  "cancel_order",
  "reject_claim",
  "revert_prepare",
  "revert_transfer",
]

function Refusal({ p }: { p: Problem }) {
  return (
    <p role="alert" className="text-danger">
      <strong className="font-semibold">{p.title}</strong> — {p.detail}
    </p>
  )
}

export function OrderActionDialog({
  order: o,
  action,
  now,
  review,
  banks,
  onClose,
}: {
  order: AdminOrderDetail
  action: AdminOrderAction
  now: number
  review: string | null
  /** 환불 계좌 은행 보기(운영 설정 banks — 6차 ④ 8) */
  banks: readonly string[]
  onClose: (done: boolean) => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const [carrier, setCarrier] = useState<string>(o.shipment?.carrier ?? "")
  const [trackingNo, setTrackingNo] = useState(o.shipment?.trackingNo ?? "")
  const [errors, setErrors] = useState<{
    carrier?: string
    trackingNo?: string
    reason?: string
    refundAccount?: string
    bank?: string
    bankOther?: string
  }>({})
  // 담당자 주문 취소(1.8.0 Q09) — 사유 · (무통장 결제 완료면) 환불 계좌
  const [reason, setReason] = useState("")
  const [account, setAccount] = useState({ number: "", holder: "" })
  // 은행은 목록 + 「기타(직접 입력)」(결정 ⑭ · 6차 ④ 8 — 설정 입금 계좌와 같은 부품 · 전: 자유 글)
  const [bank, setBank] = useState<BankDraft>({ bank: "", other: "" })
  const cancelForm = action === "cancel_order"
  const rejectForm = action === "reject_claim"
  const claimKind =
    o.status === "return_requested"
      ? orders.actions.claimKind.return
      : orders.actions.claimKind.cancel
  // 닫힘 콜백이 이전 렌더의 값을 보지 않게 ref로
  const done = useRef(false)
  const shipForm = action === "ship" || action === "edit_shipment"
  const bundles = o.lines.reduce((n, l) => n + l.quantity, 0)
  const transfer = o.payment.method === "transfer"
  const label = orderActionLabel(action, o.payment.method)
  /** 무통장 · 입금 확인 뒤 — 담당자 취소면 환불 대기라 환불 계좌가 필요하다 */
  const needsAccount = transfer && o.payment.status === "paid"

  const confirm = async () => {
    setRefusal(null)
    if (shipForm) {
      const no = trackingNo.trim()
      const e: typeof errors = {}
      if (!carrier) e.carrier = orders.actions.errors.carrier
      if (!TRACKING_PATTERN.test(no))
        e.trackingNo = orders.actions.errors.trackingNo
      if (
        !e.carrier &&
        !e.trackingNo &&
        action === "edit_shipment" &&
        carrier === o.shipment?.carrier &&
        no === o.shipment?.trackingNo
      )
        e.trackingNo = orders.actions.errors.noChange
      if (e.carrier || e.trackingNo) {
        setErrors(e)
        throw new Error("VALIDATION")
      }
    }
    if (cancelForm) {
      const e: typeof errors = {}
      const why = reason.trim()
      if (why.length < 2 || why.length > 300)
        e.reason = orders.actions.errors.cancelReason
      if (needsAccount) {
        const be = bankErrors(bank)
        e.bank = be.bank
        e.bankOther = be.other
        if (
          !account.holder.trim() ||
          !/^[0-9-]{6,20}$/.test(account.number.trim())
        )
          e.refundAccount = orders.actions.errors.refundAccount
      }
      if (e.reason || e.refundAccount || e.bank || e.bankOther) {
        setErrors(e)
        throw new Error("VALIDATION")
      }
    }
    if (rejectForm) {
      const why = reason.trim()
      if (why.length < REASON_INPUT_MIN || why.length > REASON_INPUT_MAX) {
        setErrors({
          reason: orders.actions.errors.rejectReason(
            REASON_INPUT_MIN,
            REASON_INPUT_MAX
          ),
        })
        throw new Error("VALIDATION")
      }
    }
    const key = newIdempotencyKey()
    const shipment = {
      carrier: carrier as (typeof CARRIERS)[number],
      trackingNo: trackingNo.trim(),
    }
    const r =
      action === "confirm_transfer"
        ? await confirmTransfer(o.id, key, review)
        : action === "confirm_card"
          ? await confirmCardPayment(o.id, { from: o.status }, key, review)
          : action === "reject_claim"
            ? await rejectClaim(o.id, { reason: reason.trim() }, key, review)
            : action === "cancel_order"
              ? await cancelOrderByStaff(
                  o.id,
                  {
                    from: o.status,
                    reason: reason.trim(),
                    refundAccount: needsAccount
                      ? {
                          bank: bankValueOf(bank),
                          number: account.number.trim(),
                          holder: account.holder.trim(),
                        }
                      : null,
                  },
                  key,
                  review
                )
              : action === "edit_shipment"
                ? await updateShipment(o.id, shipment, key, review)
                : await updateOrderStatus(
                    o.id,
                    {
                      to: TO[action]!,
                      from: o.status,
                      ...(action === "ship" ? { shipment } : {}),
                    },
                    key,
                    review
                  )
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors({
          carrier: fe.find((x) => x.field.endsWith("carrier"))?.message,
          trackingNo: fe.find((x) => x.field.endsWith("trackingNo"))?.message,
          reason: fe.find((x) => x.field === "reason")?.message,
          refundAccount: fe.find((x) => x.field.startsWith("refundAccount"))
            ?.message,
        })
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    done.current = true
    toast.success(`${o.number} — ${DONE[action]}`)
    router.refresh()
  }

  // 창 제목 — 행동은 「…할까요?」, 상태로 넘기는 것만 「…으로 변경할까요?」(행동 이름을 상태처럼 말하지 않는다 — W8 개선 R38)
  const ASK: Partial<Record<AdminOrderAction, string>> = {
    confirm_transfer: orders.actions.ask.confirmTransfer(o.number),
    confirm_card: orders.actions.ask.confirmCard(o.number),
    cancel_order: orders.actions.ask.cancelOrder(o.number),
    reject_claim: orders.actions.ask.rejectClaim(o.number, claimKind),
    edit_shipment: orders.actions.ask.editShipment(o.number),
    ship: orders.actions.ask.ship(o.number),
    complete_cancel: orders.actions.ask.completeCancel(o.number),
    complete_return: orders.actions.ask.completeReturn(o.number),
    complete_refund: orders.actions.ask.completeRefund(o.number),
  }
  const title =
    ASK[action] ??
    (action.startsWith("revert_")
      ? orders.actions.ask.revert(o.number, label)
      : orders.actions.ask.advance(
          eul(o.number),
          josa(`「${label}」`, b2b.josa.euro)
        ))

  const what: Record<AdminOrderAction, React.ReactNode> = {
    reject_claim: (
      <p>
        {orders.actions.what.rejectClaim(
          claimKind,
          josa(`「${ORDER_STATUS_LABEL[beforeClaim(o)]}」`, b2b.josa.euro)
        )}
      </p>
    ),
    // 1.8.0 — 화면 커밋(B06 · Q09)에서 채운다(그 전에는 단추가 없다 — order-detail SCREEN_PENDING)
    confirm_card: (
      <>
        <p>
          {orders.actions.what.confirmCard.lead}{" "}
          <strong className="font-semibold">{formatWon(o.total)}</strong>
          {orders.actions.what.confirmCard.tail}
        </p>
        <p>{orders.actions.what.confirmCard.mismatch}</p>
      </>
    ),
    cancel_order: (
      <>
        <p>
          {orders.actions.what.cancelOrder.lead(
            orderStatusLabel(o.status, o.payment.method)
          )}
        </p>
        <p>
          {transfer
            ? needsAccount
              ? orders.actions.what.cancelOrder.transferPaid(formatWon(o.total))
              : orders.actions.what.cancelOrder.transferUnpaid
            : o.payment.status === "paid"
              ? orders.actions.what.cancelOrder.cardPaid
              : orders.actions.what.cancelOrder.cardUnpaid}
        </p>
      </>
    ),
    confirm_transfer: (
      <>
        <TransferCheck orderNumber={o.number} amount={o.total} />
        <p>{orders.actions.what.confirmTransfer.lead(o.account.managerName)}</p>
        {o.payment.deadline && (
          <p className="flex flex-wrap items-center gap-x-2 tabular-nums">
            {orders.actions.what.confirmTransfer.deadline(
              dueDay(o.payment.deadline)
            )}
            <DueText deadline={o.payment.deadline} now={now} />
          </p>
        )}
        {o.payment.deadline &&
          dueOf(o.payment.deadline, now).tone === "over" && (
            <p className="flex items-start gap-1.5 font-medium text-danger">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {orders.actions.what.confirmTransfer.over}
            </p>
          )}
      </>
    ),
    prepare: <p>{orders.actions.what.prepare}</p>,
    ship: <p>{orders.actions.what.ship}</p>,
    edit_shipment: (
      <p>
        {orders.actions.what.editShipment(
          o.shipment?.carrier ?? "",
          o.shipment?.trackingNo ?? ""
        )}
      </p>
    ),
    complete_cancel: (
      <>
        <p>
          {orders.actions.what.completeCancel.lead(
            formatNumber(bundles),
            o.lines.length
          )}{" "}
          {transfer
            ? orders.actions.what.completeCancel.transfer
            : orders.actions.what.completeCancel.card}
        </p>
        {transfer && o.claim?.refundAccount && (
          <p>
            {orders.actions.what.refundAccount}{" "}
            <RefundAccountText
              account={o.claim.refundAccount}
              after={<> · {formatWon(o.total)}</>}
            />
          </p>
        )}
      </>
    ),
    complete_return: (
      <>
        <p>
          {orders.actions.what.completeReturn.lead}{" "}
          <strong className="font-semibold">{formatWon(o.total)}</strong>.{" "}
          {transfer
            ? orders.actions.what.completeReturn.transfer
            : orders.actions.what.completeReturn.card}
        </p>
        {transfer && o.claim?.refundAccount && (
          <p>
            {orders.actions.what.refundAccount}{" "}
            <RefundAccountText account={o.claim.refundAccount} />
          </p>
        )}
        <p>{orders.actions.what.completeReturn.stock}</p>
      </>
    ),
    complete_refund: (
      <>
        <p>
          {orders.actions.what.completeRefund.lead}{" "}
          <strong className="font-semibold">{formatWon(o.total)}</strong>.{" "}
          {transfer
            ? orders.actions.what.completeRefund.transfer
            : orders.actions.what.completeRefund.card}{" "}
          {orders.actions.what.completeRefund.tail}
        </p>
        {transfer && o.claim?.refundAccount && (
          <p>
            {orders.actions.what.refundAccount}{" "}
            <RefundAccountText account={o.claim.refundAccount} />
          </p>
        )}
      </>
    ),
    revert_prepare: <p>{orders.actions.what.revertPrepare}</p>,
    revert_transfer: (
      <p>
        {orders.actions.what.revertTransfer.lead}{" "}
        <strong className="font-semibold">{formatWon(o.total)}</strong>
        {orders.actions.what.revertTransfer.tail}
      </p>
    ),
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(open) => {
        if (open) return
        if (refusal) router.refresh()
        onClose(done.current)
      }}
      title={title}
      body={
        <div className="flex flex-col gap-3">
          {refusal ? <Refusal p={refusal} /> : what[action]}
          {shipForm && (
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectInput
                id="ship-carrier"
                label={orders.actions.form.carrier}
                value={carrier}
                onChange={(v) => {
                  setCarrier(v)
                  setErrors({})
                }}
                options={CARRIERS}
                placeholder={orders.actions.form.carrierPlaceholder}
                error={errors.carrier}
                autoFocus
              />
              <TextInput
                id="ship-no"
                label={orders.actions.form.trackingNo}
                value={trackingNo}
                onChange={(v) => {
                  setTrackingNo(v)
                  setErrors({})
                }}
                help={orders.actions.form.trackingHelp}
                error={errors.trackingNo}
              />
            </div>
          )}
          {rejectForm && (
            <TextAreaInput
              id="reject-reason"
              label={orders.actions.form.rejectReason}
              value={reason}
              onChange={(v) => {
                setReason(v)
                setErrors({})
              }}
              help={orders.actions.form.rejectHelp(
                REASON_INPUT_MIN,
                REASON_INPUT_MAX
              )}
              error={errors.reason}
              autoFocus
            />
          )}
          {cancelForm && (
            <div className="flex flex-col gap-3">
              <TextAreaInput
                id="cancel-reason"
                label={orders.actions.form.cancelReason}
                value={reason}
                onChange={(v) => {
                  setReason(v)
                  setErrors({})
                }}
                help={orders.actions.form.cancelHelp}
                error={errors.reason}
                autoFocus
              />
              {needsAccount && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <BankField
                    id="cancel-bank"
                    value={bank}
                    onChange={(v) => {
                      setBank(v)
                      setErrors({})
                    }}
                    banks={banks}
                    errors={{ bank: errors.bank, other: errors.bankOther }}
                  />
                  <TextInput
                    id="cancel-holder"
                    label={orders.actions.form.holder}
                    value={account.holder}
                    onChange={(v) => {
                      setAccount((x) => ({ ...x, holder: v }))
                      setErrors({})
                    }}
                  />
                  <div className="sm:col-span-2">
                    <TextInput
                      id="cancel-number"
                      label={orders.actions.form.number}
                      value={account.number}
                      onChange={(v) => {
                        setAccount((x) => ({ ...x, number: v }))
                        setErrors({})
                      }}
                      help={orders.actions.form.numberHelp}
                      error={errors.refundAccount}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          {!refusal && (
            <p className="text-muted">
              {orders.actions.currentStatus(
                orderStatusLabel(o.status, o.payment.method)
              )}
            </p>
          )}
        </div>
      }
      action={rejectForm ? orders.actions.reject : label}
      tone={
        DANGER.includes(action) || (action === "complete_refund" && !transfer)
          ? "danger"
          : "primary"
      }
      onConfirm={confirm}
    />
  )
}
