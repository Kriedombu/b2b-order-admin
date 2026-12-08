// 목 대시보드 — 계약 adminGetDashboard(처리할 일 · 오늘 · 이번 달 매출)
//  - 처리할 일(MA21): 가입 대기 · 견적 요청 · 무통장 입금 대기 · 송장 대기 · 취소 요청 · 반품 요청 · 답변 대기 문의 — 수와 그 목록 주소(거르기 그대로)
//  - 매출(MA14): 결제일 기준 결제 합계(무통장 입금 확인일 · 카드 결제 승인일 = paidAt · 부가세 포함) − 환불(처리한 날 = refundedAt) = 순매출. 한국 날짜.
//    목 데이터의 환불 완료(or-13)는 처리한 날을 몰라 빼지 않는다
//  - 검토 상태: empty(처리할 일 0 · 매출 0) · error
import type { AdminDashboard, SalesFigure } from "@/lib/api/types"

import { failure, type BizState } from "./biz"
import { ok, type MockResponse } from "./http"
import { enter } from "./session"
import { state } from "./store"

const KST = 9 * 3_600_000
const kstDay = (ms: number) => new Date(ms + KST).toISOString().slice(0, 10)

function sales(inRange: (day: string) => boolean): SalesFigure {
  const orders = state().orders
  const paidRows = orders.filter(
    (o) => o.payment.paidAt && inRange(kstDay(Date.parse(o.payment.paidAt)))
  )
  const paid = paidRows.reduce((n, o) => n + o.totals.total, 0)
  const refunded = orders
    .filter(
      (o) =>
        o.payment.refundedAt &&
        inRange(kstDay(Date.parse(o.payment.refundedAt)))
    )
    .reduce((n, o) => n + o.totals.total, 0)
  return { paid, refunded, net: paid - refunded, count: paidRows.length }
}

/** GET /admin/dashboard */
export function getDashboard(
  cookie: string | undefined,
  st?: BizState
): MockResponse<AdminDashboard> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const s = state()
  const today = kstDay(Date.now())
  const month = today.slice(0, 7)
  const zero = st === "empty"
  const count = (n: number) => (zero ? 0 : n)
  const orders = (status: string) =>
    s.orders.filter((o) => o.status === status).length
  const todo: AdminDashboard["todo"] = [
    {
      key: "signups",
      count: count(s.accounts.filter((a) => a.status === "pending").length),
      href: "/signups?status=pending",
    },
    {
      key: "quotes",
      count: count(s.quotes.filter((q) => q.status === "requested").length),
      href: "/quotes?status=requested",
    },
    {
      key: "transfers",
      count: count(
        s.orders.filter(
          (o) =>
            o.status === "awaiting_payment" && o.payment.method === "transfer"
        ).length
      ),
      href: "/payments?method=transfer&status=pending",
    },
    // 출고 준비 대기(1.8.0 R10) — 결제 완료(무통장 입금 확인 · 카드 승인 뒤) · 「출고 준비」를 누를 주문
    {
      key: "prepares",
      count: count(orders("paid")),
      href: "/orders?status=paid",
    },
    {
      key: "shipments",
      count: count(orders("preparing")),
      href: "/orders?status=preparing",
    },
    {
      key: "cancels",
      count: count(orders("cancel_requested")),
      href: "/orders?status=cancel_requested",
    },
    {
      key: "returns",
      count: count(orders("return_requested")),
      href: "/orders?status=return_requested",
    },
    // 환불 대기(1.8.0 R17) — 결제 refund_pending(무통장 취소 · 반품 완료 뒤 이체가 남음)
    {
      key: "refunds",
      count: count(
        s.orders.filter((o) => o.payment.status === "refund_pending").length
      ),
      href: "/payments?status=refund_pending",
    },
    {
      key: "inquiries",
      count: count(s.inquiries.filter((q) => q.answer === null).length),
      href: "/inquiries?status=waiting",
    },
  ]
  const none: SalesFigure = { paid: 0, refunded: 0, net: 0, count: 0 }
  return ok({
    todo,
    sales: zero
      ? { today: none, month: none }
      : {
          today: sales((d) => d === today),
          month: sales((d) => d.startsWith(month)),
        },
  })
}
