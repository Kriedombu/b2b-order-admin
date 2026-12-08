"use client"

// 주문 상세(브라우저 쪽) — 머리(← 목록 · 주문번호 · 주문 · 결제 배지 | 지금 할 수 있는 행동 단추 — MA08) → 주문 품목(전체 폭 — 옆칸 옆이면 수량 · 금액 열이 밀린다) → 두 열(왼쪽 카드들 | 옆칸 결제 · 거래처).
//  - 주문 품목: 얼린 줄(단가 · 수량 · 금액 — 주문 때 값 그대로 · R22) + 합계 · 가격 근거(장바구니 시점 거래처 가격 · 견적서 — A9)
//  - 취소 · 반품 요청(사유 · 환불 계좌 — 개인정보라 상세에서만 · MA18) · 배송(배송지 · 요청 · 송장) · 이력(상태 + 사건 — 1.10.0 마-11) · 담당자 메모(제자리 고치기 — 거래처에게 안 보임 · MA26)
//  - 행동 단추는 서버가 준 actions만(전이표 A41 + 바로잡기 MA24). 바로잡기(송장 고치기 · 되돌리기)는 테두리 단추로 뒤에
//  - 행동이 끝나면 단추 모음이 바뀌므로 초점은 본문(#main) 처음으로(창이 다 닫힌 뒤)
import { useState, type FormEvent } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { ExternalLink } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import { refocusAfterDialog } from "@/components/kit/confirm"
import { DataTable, type Column } from "@/components/kit/data-table"
import { DetailList, DetailSection } from "@/components/kit/detail-section"
import { TextAreaInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { toast } from "@/components/kit/toaster"
import { DueText, OrderBadge, PaymentBadge } from "@/components/trade/badges"
import { RefundAccountText } from "@/components/trade/refund-account"
import { newIdempotencyKey, updateOrder } from "@/lib/api/client"
import type {
  AdminOrderAction,
  AdminOrderDetail,
  OrderLine,
  Problem,
} from "@/lib/api/types"
import {
  orderActionLabel,
  ORDER_EVENT_LABEL,
  ORDER_FIX_ACTIONS,
  PAYMENT_METHOD_LABEL,
  STAFF_MEMO_MAX,
} from "@/lib/b2b"
import { orders } from "@/lib/copy/orders"
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatWon,
} from "@/lib/format"

import { OrderActionDialog } from "./order-actions"

const Wrap = ({ children }: { children: string }) => (
  <span className="[overflow-wrap:anywhere]">{children}</span>
)
const dueDay = (deadline: string) => formatDate(Date.parse(deadline) - 1)

// 열 차례: 상품 · 금액 · 단가 · 수량 · 품번 — 금액을 상품 바로 뒤로(W8 ⑨ 운영-13 — 폰 폭에서 옆으로 밀지 않아도 보이게)
const LINE_COLUMNS: Column<OrderLine & { id: string }>[] = [
  {
    id: "name",
    label: orders.detail.lines.columns.name,
    rowHeader: true,
    cell: (l) => (
      // 폰 폭에서는 상품 글 폭을 줄여 줄을 바꾼다 — 금액이 화면 안에(W8 ⑨ 운영-13)
      <span className="flex min-w-0 flex-col max-sm:w-36">
        <span className="font-medium [overflow-wrap:anywhere]">{l.name}</span>
        <span className="text-xs [overflow-wrap:anywhere] text-muted">
          {orders.detail.lines.spec(
            l.spec,
            formatNumber(l.pack.per),
            l.pack.unit
          )}
          {!l.returnable && orders.detail.lines.noReturn}
        </span>
      </span>
    ),
  },
  {
    id: "lineTotal",
    label: orders.detail.lines.columns.lineTotal,
    numeric: true,
    cell: (l) => formatWon(l.lineTotal),
  },
  {
    id: "packPrice",
    label: orders.detail.lines.columns.packPrice,
    numeric: true,
    cell: (l) => formatWon(l.packPrice),
  },
  {
    id: "quantity",
    label: orders.detail.lines.columns.quantity,
    numeric: true,
    cell: (l) => orders.detail.lines.bundles(formatNumber(l.quantity)),
  },
  {
    id: "sku",
    label: orders.detail.lines.columns.sku,
    cell: (l) => (
      <span className="whitespace-nowrap tabular-nums">{l.sku}</span>
    ),
  },
]

export function OrderDetailView({
  listHref,
  order: o,
  now,
  review,
  banks,
}: {
  /** 「목록」 주소 — 들어온 목록의 조건(from · W8 개선 운영-03) */
  listHref: string
  order: AdminOrderDetail
  now: number
  review: string | null
  /** 환불 계좌 은행 보기(운영 설정 banks — 담당자 취소 창 · 6차 ④ 8) */
  banks: readonly string[]
}) {
  const router = useRouter()
  const [act, setAct] = useState<AdminOrderAction | null>(null)
  const [editing, setEditing] = useState(false)
  const [memo, setMemo] = useState(o.staffMemo ?? "")
  const [memoError, setMemoError] = useState<string | undefined>()
  const [memoProblem, setMemoProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)

  const main = o.actions.filter((a) => !ORDER_FIX_ACTIONS.includes(a))
  const fixes = o.actions.filter((a) => ORDER_FIX_ACTIONS.includes(a))

  const saveMemo = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    if (memo.trim().length > STAFF_MEMO_MAX) {
      setMemoError(orders.detail.memo.tooLong(STAFF_MEMO_MAX))
      return
    }
    setPending(true)
    setMemoProblem(null)
    const r = await updateOrder(
      o.id,
      { staffMemo: memo.trim() || null },
      newIdempotencyKey(),
      review
    )
    setPending(false)
    if (r.ok) {
      toast.success(
        memo.trim() ? orders.detail.memo.saved : orders.detail.memo.deleted
      )
      setEditing(false)
      router.refresh()
      return
    }
    const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
    if (fe) setMemoError(fe.message)
    else setMemoProblem(r.problem)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: listHref, label: orders.back }}
        title={orders.detail.title(o.number)}
        badge={
          // 배지마다 이름표 — 「결제 완료 · 결제 완료」가 무엇의 상태인지 몰랐다(W8 개선 운영-12)
          <span
            data-order-badges
            className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1"
          >
            <span className="inline-flex items-center gap-1">
              <span className="text-xs text-muted">{orders.noun}</span>
              <OrderBadge status={o.status} method={o.payment.method} />
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="text-xs text-muted">
                {orders.detail.payment}
              </span>
              <PaymentBadge
                status={o.payment.status}
                method={o.payment.method}
              />
            </span>
          </span>
        }
        meta={
          <span className="[overflow-wrap:anywhere]">
            {o.companyName} · {orders.noun}{" "}
            <span className="tabular-nums">{formatDateTime(o.placedAt)}</span>
            {/* 관리자가 일괄 등록한 주문(1.10.0 — 거래처가 낸 주문은 createdBy null) */}
            {o.createdBy && orders.detail.adminCreated(o.createdBy)}
          </span>
        }
        actions={
          o.actions.length ? (
            <>
              {main.map((a, i) => (
                <Button
                  key={a}
                  variant={i === 0 ? "primary" : "outline"}
                  className={BTN_H}
                  onPress={() => setAct(a)}
                >
                  {orderActionLabel(a, o.payment.method)}
                </Button>
              ))}
              {fixes.map((a) => (
                <Button
                  key={a}
                  variant="outline"
                  className={BTN_H}
                  onPress={() => setAct(a)}
                >
                  {orderActionLabel(a, o.payment.method)}
                </Button>
              ))}
            </>
          ) : undefined
        }
      />

      <Card role="region" aria-labelledby="order-lines" className="gap-4">
        <Card.Header>
          <Card.Title id="order-lines">{orders.detail.lines.title}</Card.Title>
          <Card.Description>
            {orders.detail.lines.frozen}{" "}
            {o.priceSource === "quote" && o.quote ? (
              <>
                {orders.detail.lines.basis}{" "}
                <Link
                  prefetch={false}
                  href={`/quotes/${o.quote.id}`}
                  className="font-medium text-link underline-offset-4 hover:underline"
                >
                  {orders.detail.lines.quote}
                  {o.quote.number}
                  <NavPending />
                </Link>
              </>
            ) : o.priceSource === "admin" ? (
              orders.detail.lines.basisAdmin
            ) : (
              orders.detail.lines.basisAccount
            )}
          </Card.Description>
        </Card.Header>
        <div className="min-w-0">
          <DataTable
            label={orders.detail.lines.title}
            columns={LINE_COLUMNS}
            rows={o.lines.map((l) => ({ ...l, id: l.productId }))}
            loading={false}
            // 열 다섯이라 기본 최소 폭(760)이 칸을 고르게 늘려 폰 폭에서 금액이 밖으로 밀렸다(W8 ⑨ 운영-13) — 글 폭대로
            minWidth={0}
          />
        </div>
        <dl className="ms-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums">
          <dt className="text-muted">{orders.detail.totals.subtotal}</dt>
          <dd className="text-end">{formatWon(o.totals.subtotal)}</dd>
          <dt className="text-muted">{orders.detail.totals.vat}</dt>
          <dd className="text-end">{formatWon(o.totals.vat)}</dd>
          <dt className="text-muted">{orders.detail.totals.shipping}</dt>
          <dd className="text-end">{formatWon(o.totals.shipping)}</dd>
          <dt className="font-semibold">{orders.detail.totals.total}</dt>
          <dd className="text-end text-base font-semibold">
            {formatWon(o.totals.total)}
          </dd>
        </dl>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          {o.claim && (
            <Card role="region" aria-labelledby="order-claim">
              <Card.Header>
                <Card.Title id="order-claim">
                  {o.claim.kind === "return"
                    ? orders.detail.claim.return
                    : o.claim.requestedBy === "staff"
                      ? orders.detail.claim.staffCancel
                      : orders.detail.claim.cancel}
                </Card.Title>
                <Card.Description>
                  {orders.detail.claim.description}
                </Card.Description>
              </Card.Header>
              <Card.Content>
                <DetailList
                  items={[
                    {
                      label:
                        o.claim.requestedBy === "staff"
                          ? orders.detail.claim.canceledAt
                          : orders.detail.claim.requestedAt,
                      value: (
                        <span className="tabular-nums">
                          {formatDateTime(o.claim.requestedAt)}
                        </span>
                      ),
                    },
                    {
                      label: orders.detail.claim.reason,
                      value: <Wrap>{o.claim.reason}</Wrap>,
                    },
                    {
                      label: orders.detail.claim.refundAccount,
                      value: o.claim.refundAccount ? (
                        <RefundAccountText account={o.claim.refundAccount} />
                      ) : (
                        <span className="text-muted">
                          {o.payment.method === "card"
                            ? orders.detail.claim.cardRefund
                            : orders.detail.claim.none}
                        </span>
                      ),
                    },
                  ]}
                />
              </Card.Content>
            </Card>
          )}

          <Card role="region" aria-labelledby="order-ship">
            <Card.Header>
              <Card.Title id="order-ship">
                {orders.detail.shipping.title}
              </Card.Title>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={[
                  {
                    label: orders.detail.shipping.receiver,
                    value: <Wrap>{o.shipping.receiver}</Wrap>,
                  },
                  {
                    label: orders.detail.shipping.phone,
                    value: (
                      <span className="tabular-nums">{o.shipping.phone}</span>
                    ),
                  },
                  {
                    label: orders.detail.shipping.address,
                    value: (
                      <Wrap>
                        {`(${o.shipping.zip}) ${o.shipping.address}${o.shipping.detail ? ` ${o.shipping.detail}` : ""}`}
                      </Wrap>
                    ),
                  },
                  {
                    label: orders.detail.shipping.memo,
                    value: o.memo ? (
                      <Wrap>{o.memo}</Wrap>
                    ) : (
                      <span className="text-muted">—</span>
                    ),
                  },
                  {
                    label: orders.detail.shipping.shipment,
                    value: o.shipment ? (
                      <span className="flex flex-wrap items-center gap-x-2 tabular-nums">
                        {o.shipment.carrier} {o.shipment.trackingNo}
                        <a
                          href={o.shipment.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-link underline-offset-4 hover:underline"
                        >
                          {orders.detail.shipping.track}
                          <ExternalLink aria-hidden className="size-3.5" />
                          <span className="sr-only">
                            {orders.detail.shipping.newTab}
                          </span>
                        </a>
                        <span className="text-xs text-muted">
                          {orders.detail.shipping.shippedAt(
                            formatDateTime(o.shipment.shippedAt)
                          )}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted">
                        {orders.detail.shipping.notYet}
                      </span>
                    ),
                  },
                ]}
              />
            </Card.Content>
          </Card>

          <DetailSection
            title={orders.detail.memo.title}
            description={orders.detail.memo.description}
            editing={editing}
            pending={pending}
            problem={
              memoProblem
                ? { title: memoProblem.title, detail: memoProblem.detail ?? "" }
                : null
            }
            onEdit={() => {
              setMemo(o.staffMemo ?? "")
              setMemoError(undefined)
              setMemoProblem(null)
              setEditing(true)
            }}
            onCancel={() => {
              setEditing(false)
              setMemoError(undefined)
              setMemoProblem(null)
            }}
            onSubmit={saveMemo}
            view={
              o.staffMemo ? (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {o.staffMemo}
                </p>
              ) : (
                <p className="text-sm text-muted">{orders.detail.memo.empty}</p>
              )
            }
            form={
              <TextAreaInput
                id="staff-memo"
                label={orders.detail.memo.title}
                optional
                value={memo}
                onChange={(v) => {
                  setMemo(v)
                  setMemoError(undefined)
                }}
                help={orders.detail.memo.help(STAFF_MEMO_MAX)}
                error={memoError}
                autoFocus
              />
            }
          />

          <Card role="region" aria-labelledby="order-history">
            <Card.Header>
              <Card.Title id="order-history">
                {orders.detail.history.title}
              </Card.Title>
              <Card.Description>
                {orders.detail.history.description}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <ol className="flex flex-col gap-2">
                {o.history.map((h, i) => (
                  <li
                    key={`${h.status}-${h.at}-${i}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1"
                  >
                    <span className="w-36 text-sm whitespace-nowrap text-muted tabular-nums">
                      {formatDateTime(h.at)}
                    </span>
                    <OrderBadge status={h.status} method={o.payment.method} />
                    {ORDER_EVENT_LABEL[h.event] && (
                      <span className="text-sm font-medium">
                        {ORDER_EVENT_LABEL[h.event]}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </Card.Content>
          </Card>
        </div>

        <AsidePanel label={orders.detail.aside.label}>
          <SummaryCard
            title={orders.detail.aside.payment}
            items={[
              {
                label: orders.detail.aside.method,
                value: PAYMENT_METHOD_LABEL[o.payment.method],
              },
              {
                label: orders.detail.aside.status,
                value: (
                  <PaymentBadge
                    status={o.payment.status}
                    method={o.payment.method}
                  />
                ),
              },
              {
                label: orders.detail.aside.amount,
                value: (
                  <span className="font-semibold tabular-nums">
                    {formatWon(o.payment.amount)}
                  </span>
                ),
              },
              ...(o.payment.deadline
                ? [
                    {
                      label: orders.detail.aside.deadline,
                      value: (
                        <span className="flex flex-col gap-0.5 tabular-nums">
                          {orders.detail.aside.until(
                            dueDay(o.payment.deadline)
                          )}
                          <DueText deadline={o.payment.deadline} now={now} />
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(o.payment.depositTo
                ? [
                    {
                      label: orders.detail.aside.depositTo,
                      value: (
                        <span className="[overflow-wrap:anywhere] tabular-nums">
                          {o.payment.depositTo.bank}{" "}
                          {o.payment.depositTo.number}
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(o.payment.paidAt
                ? [
                    {
                      label: orders.detail.aside.paidAt,
                      value: (
                        <span className="tabular-nums">
                          {formatDateTime(o.payment.paidAt)}
                        </span>
                      ),
                    },
                  ]
                : []),
              // 환불(1.10.0 · R18) — 금액 · 때 · 처리한 관리자
              ...(o.payment.refundAmount != null
                ? [
                    {
                      label: orders.detail.aside.refundAmount,
                      value: (
                        <span className="tabular-nums">
                          {formatWon(o.payment.refundAmount)}
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(o.payment.refundedAt
                ? [
                    {
                      label: orders.detail.aside.refundedAt,
                      value: (
                        <span className="tabular-nums">
                          {formatDateTime(o.payment.refundedAt)}
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(o.refundedBy
                ? [
                    {
                      label: orders.detail.aside.refundedBy,
                      value: <Wrap>{o.refundedBy}</Wrap>,
                    },
                  ]
                : []),
              ...(o.payment.failReason
                ? [
                    {
                      label: orders.detail.aside.failReason,
                      value: <Wrap>{o.payment.failReason}</Wrap>,
                    },
                  ]
                : []),
            ]}
          />
          <SummaryCard
            title={orders.detail.aside.account}
            items={[
              {
                label: orders.detail.aside.companyName,
                value: (
                  <Link
                    prefetch={false}
                    href={`/accounts/${o.account.id}`}
                    className="font-medium [overflow-wrap:anywhere] text-link underline-offset-4 hover:underline"
                  >
                    {o.account.companyName}
                    <NavPending />
                  </Link>
                ),
              },
              {
                label: orders.detail.aside.manager,
                value: <Wrap>{o.account.managerName}</Wrap>,
              },
              {
                label: orders.detail.aside.phone,
                value: <span className="tabular-nums">{o.account.phone}</span>,
              },
              {
                label: orders.detail.aside.email,
                value: <Wrap>{o.account.email}</Wrap>,
              },
            ]}
          />
        </AsidePanel>
      </div>

      {act && (
        <OrderActionDialog
          key={act}
          order={o}
          action={act}
          now={now}
          review={review}
          banks={banks}
          onClose={(done) => {
            setAct(null)
            // 끝났으면 단추 모음이 바뀐다(연 단추는 사라지거나 다른 행동이 된다) — 본문(#main) 처음으로. 알림이 결과를 읽어 준다
            if (done) refocusAfterDialog(null)
          }}
        />
      )}
    </div>
  )
}
