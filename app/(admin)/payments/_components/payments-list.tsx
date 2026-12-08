"use client"

// 결제 · 입금 목록(브라우저 쪽) — 카드 안 툴바(검색 · 수단 · 결제 상태 · 정렬) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김.
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 무통장 입금 대기 줄에만 「입금 확인」 단추(접근 이름에 주문번호) → 확인 창(거래처 · 주문번호 · 주문자 · 금액 · 기한 — MA09 · MA31)
//  - 확인하면 알림 · 목록을 새로 — 그 줄의 단추가 사라지므로 초점은 다음 입금 대기 줄의 「입금 확인」으로(연달아 확인 — 기준 ①), 없으면 그 주문번호 링크
//  - 거절(409 — 다른 담당자가 먼저 확인 · 자동 취소됨)은 창 안에 이유(창은 열린 채) · 닫으면 목록을 새로
import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"
import { CreditCard, SearchX, TriangleAlert } from "lucide-react"

import { ConfirmDanger, refocusAfterDialog } from "@/components/kit/confirm"
import {
  CellLink,
  DataTable,
  EmptyBlock,
  Truncate,
  type Column,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import { toast } from "@/components/kit/toaster"
import {
  FilterPick,
  SortMenu,
  Toolbar,
  ToolbarSearch,
} from "@/components/kit/toolbar"
import { DueText, PaymentBadge } from "@/components/trade/badges"
import { TransferCheck } from "@/components/trade/transfer-check"
import { confirmTransfer, newIdempotencyKey } from "@/lib/api/client"
import type {
  AdminPaymentPage,
  AdminPaymentRow,
  AdminPaymentSort,
  Problem,
} from "@/lib/api/types"
import {
  LIST_DEFAULTS,
  dueOf,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_OPTIONS,
  PAYMENT_SORT_DEFAULT,
  PAYMENT_SORT_OPTIONS,
  paymentStatusOptions,
  isPaymentMethod,
} from "@/lib/b2b"
import { payments } from "@/lib/copy/payments"
import { formatDate, formatDateTime, formatWon } from "@/lib/format"

export type EmptyKind = "first" | "none" | "page"

/** 입금 확인을 기다리는 줄 — 무통장 · 결제 대기 · 주문 입금 대기 */
const awaiting = (r: AdminPaymentRow) =>
  r.method === "transfer" &&
  r.status === "pending" &&
  r.orderStatus === "awaiting_payment"
/** 기한 — 24:00 마감이라 날짜는 마감 1ms 앞(「2026-10-27까지」) */
const dueDay = (deadline: string) => formatDate(Date.parse(deadline) - 1)

export function PaymentsList({
  data,
  query,
  conds,
  fake,
  emptyKind,
  loading,
  now,
  review,
}: {
  data: AdminPaymentPage
  query: {
    q?: string
    method?: string
    status?: string
    sort: AdminPaymentSort
  }
  conds: Cond[]
  /** 검토 상태 none — 보이기용 조건(풀면 /payments로) */
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
  now: number
  review: string | null
}) {
  const nav = useListNav({
    sortDefault: PAYMENT_SORT_DEFAULT,
    defaults: LIST_DEFAULTS.payments,
  })
  const [pick, setPick] = useState<AdminPaymentRow | null>(null)
  // 입금 확인 뒤 초점 — 그 줄의 단추가 사라지고 「처리할 것 먼저」 정렬이면 줄도 내려간다. 연달아 확인하기 좋게
  // 새 목록이 그려질 때까지(확인한 줄의 단추가 사라질 때까지 · 최대 약 3초) 기다렸다가 다음 입금 대기 줄의 「입금 확인」으로, 없으면 그 주문번호 링크로
  const refocusAfterConfirm = (row: AdminPaymentRow) => {
    let tries = 0
    const tick = () => {
      const stale = document.querySelector(
        `[aria-label="${payments.confirmLabel(row.orderNumber)}"]`
      )
      if (stale && tries++ < 180) {
        requestAnimationFrame(tick)
        return
      }
      refocusAfterDialog(
        document.querySelector<HTMLElement>(
          `[aria-label$="${payments.confirmLabel("")}"]`
        ) ??
          document.querySelector<HTMLElement>(
            `a[href="/orders/${row.orderId}"]`
          )
      )
    }
    requestAnimationFrame(tick)
  }
  const clear = (keys: string[]) =>
    fake
      ? nav.go({ state: null, q: null, method: null, status: null })
      : nav.go(Object.fromEntries(keys.map((k) => [k, null])))

  const columns: Column<AdminPaymentRow>[] = [
    {
      id: "orderNumber",
      label: payments.columns.orderNumber,
      rowHeader: true,
      cell: (r) => (
        <CellLink href={`/orders/${r.orderId}`} className="tabular-nums">
          {r.orderNumber}
        </CellLink>
      ),
    },
    // 금액은 주문번호 바로 뒤(W8 ⑨ 운영-10 — 폰 폭에서 옆으로 밀지 않아도 보이게) · 「관리」는 폰 폭에서 오른쪽 끝에 붙듦
    {
      id: "amount",
      label: payments.columns.amount,
      numeric: true,
      cell: (r) => formatWon(r.amount),
    },
    {
      id: "companyName",
      label: payments.columns.company,
      cell: (r) => (
        <Truncate className="max-w-[12rem]">{r.companyName}</Truncate>
      ),
    },
    {
      id: "payer",
      label: payments.columns.payer,
      cell: (r) => <Truncate className="max-w-[8rem]">{r.payer}</Truncate>,
    },
    {
      id: "method",
      label: payments.columns.method,
      cell: (r) => (
        <span className="whitespace-nowrap">
          {PAYMENT_METHOD_LABEL[r.method]}
        </span>
      ),
    },
    {
      id: "status",
      label: payments.columns.status,
      cell: (r) => <PaymentBadge status={r.status} method={r.method} />,
    },
    {
      id: "deadline",
      label: payments.columns.deadline,
      cell: (r) =>
        r.deadline ? (
          <span className="flex flex-col gap-0.5">
            <span className="whitespace-nowrap tabular-nums">
              {payments.until(dueDay(r.deadline))}
            </span>
            <DueText deadline={r.deadline} now={now} />
          </span>
        ) : r.paidAt ? (
          <span className="whitespace-nowrap text-muted tabular-nums">
            {formatDateTime(r.paidAt)}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      id: "actions",
      label: payments.columns.actions,
      pin: "end",
      cell: (r) =>
        awaiting(r) ? (
          <Button
            size="sm"
            variant="outline"
            aria-label={payments.confirmLabel(r.orderNumber)}
            onPress={() => setPick(r)}
          >
            {payments.confirmAction}
          </Button>
        ) : r.method === "card" && r.status === "pending" ? (
          <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-muted">
            <CreditCard aria-hidden className="size-3.5" />
            {payments.cardPending}
          </span>
        ) : null,
    },
  ]

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={CreditCard} {...payments.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={payments.empty.page}
        action={{ label: payments.empty.firstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={payments.empty.none}
        action={{
          label: payments.empty.reset,
          href: fake
            ? "/payments"
            : nav.hrefWith({ q: null, method: null, status: null }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={payments.toolbar.label}>
        <ToolbarSearch
          label={payments.toolbar.search}
          placeholder={payments.toolbar.placeholder}
          value={query.q}
          onSubmit={(v) => nav.go({ q: v })}
          onClear={() => nav.go({ q: null })}
        />
        <FilterPick
          label={payments.columns.method}
          value={query.method}
          options={PAYMENT_METHOD_OPTIONS}
          onChange={(v) => nav.go({ method: v })}
        />
        <FilterPick
          label={payments.columns.status}
          value={query.status}
          options={paymentStatusOptions(
            isPaymentMethod(query.method) ? query.method : undefined
          )}
          onChange={(v) => nav.go({ status: v })}
        />
        <SortMenu
          value={query.sort}
          options={PAYMENT_SORT_OPTIONS}
          onChange={(v) => nav.go({ sort: v })}
          className="sm:ms-auto"
        />
      </Toolbar>
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        unit={payments.unit}
        onRemove={clear}
        onClearAll={() => clear(["q", "method", "status"])}
      />
      <div className="min-w-0">
        <DataTable
          label={payments.page.listLabel}
          columns={columns}
          rows={data.items.map((r) => ({ ...r, id: r.orderId }))}
          loading={loading}
          empty={empty}
        />
      </div>
      {!loading && data.total > 0 && (
        <ListPagination
          page={data.page}
          size={data.size}
          total={data.total}
          unit={payments.unit}
        />
      )}
      {pick && (
        <ConfirmTransferDialog
          key={pick.orderId}
          row={pick}
          now={now}
          review={review}
          onClose={(done) => {
            const row = pick
            setPick(null)
            if (done) refocusAfterConfirm(row)
          }}
        />
      )}
    </>
  )
}

function ConfirmTransferDialog({
  row: r,
  now,
  review,
  onClose,
}: {
  row: AdminPaymentRow
  now: number
  review: string | null
  onClose: (done: boolean) => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  // 닫힘 콜백이 이전 렌더의 값을 보지 않게 ref로
  const done = useRef(false)
  const over = r.deadline ? dueOf(r.deadline, now).tone === "over" : false
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => {
        if (o) return
        if (refusal) router.refresh()
        onClose(done.current)
      }}
      title={payments.dialog.title(r.orderNumber)}
      body={
        <div className="flex flex-col gap-3">
          <TransferCheck orderNumber={r.orderNumber} amount={r.amount} />
          <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-1.5">
            <dt className="text-muted">{payments.columns.company}</dt>
            <dd className="[overflow-wrap:anywhere]">{r.companyName}</dd>
            <dt className="text-muted">{payments.columns.payer}</dt>
            <dd className="[overflow-wrap:anywhere]">{r.payer}</dd>
            {r.deadline && (
              <>
                <dt className="text-muted">{payments.dialog.deadline}</dt>
                <dd className="flex flex-wrap items-center gap-x-2 tabular-nums">
                  {payments.until(dueDay(r.deadline))}
                  <DueText deadline={r.deadline} now={now} />
                </dd>
              </>
            )}
          </dl>
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : (
            <>
              {over && (
                <p className="flex items-start gap-1.5 font-medium text-danger">
                  <TriangleAlert
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  {payments.dialog.over}
                </p>
              )}
              <p>{payments.dialog.note}</p>
            </>
          )}
        </div>
      }
      action={payments.confirmAction}
      tone="primary"
      onConfirm={async () => {
        setRefusal(null)
        const res = await confirmTransfer(
          r.orderId,
          newIdempotencyKey(),
          review
        )
        if (!res.ok) {
          setRefusal(res.problem)
          throw new Error(res.problem.code)
        }
        done.current = true
        toast.success(payments.dialog.done(r.orderNumber, formatWon(r.amount)))
        router.refresh()
      }}
    />
  )
}
