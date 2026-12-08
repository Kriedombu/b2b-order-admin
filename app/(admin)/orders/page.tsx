// 주문 · 배송 목록(M07 · R34) — 꼴은 다른 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · status · method · from · to · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listOrders로 읽는다. 상호작용은 _components/orders-list.tsx
// 거래처 상세 「주문 전체 보기」는 /orders?accountId=<id>로 온다(1.10.0 · 13-③ — 칩 「거래처: 상호」 · 내려받기도 같은 거르기)
// 대시보드 「송장 대기」 · 「취소 · 반품 요청」은 /orders?status=preparing · cancel_requested · return_requested로 온다(MA21). 목록에는 연락처 · 환불 계좌를 내지 않는다(MA18 — 상세에서)
// 검토 상태(?state=): empty · none · loading · error · long · many
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { ORDER_LIST_STATES } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import { listOrders } from "@/lib/api/server-biz"
import type { AdminOrderPage, OrderQuery } from "@/lib/api/types"
import {
  isOrderSort,
  isOrderStatus,
  isPaymentMethod,
  ORDER_SORT_DEFAULT,
  orderStatusLabel,
  PAYMENT_METHOD_LABEL,
} from "@/lib/b2b"
import { PERIODS, periodOf } from "@/lib/period"
import { orders } from "@/lib/copy/orders"
import { can, PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { OrderExportButton } from "./_components/export-button"
import { OrdersList, type EmptyKind } from "./_components/orders-list"

export const metadata = { title: orders.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const day = (v: string | undefined) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
    ? v
    : undefined
const EMPTY: AdminOrderPage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
// 검토 상태 none — 보이기용 걸린 조건(풀면 /orders)
const FAKE_CONDS: Cond[] = [{ key: "status", label: orders.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(ORDER_LIST_STATES, sp.state)
  const status = one(sp.status)
  const method = one(sp.method)
  const sort = one(sp.sort)
  let from = day(one(sp.from))
  let to = day(one(sp.to))
  // 날짜가 거꾸로면(손으로 고친 주소) 바꿔 읽는다 — 오류 쪽이 아니라 주문
  if (from && to && from > to) [from, to] = [to, from]
  const query = {
    q: one(sp.q)?.slice(0, 80),
    accountId: one(sp.accountId)?.slice(0, 80),
    status: isOrderStatus(status) ? status : undefined,
    method: isPaymentMethod(method) ? method : undefined,
    from,
    to,
    sort: isOrderSort(sort) ? sort : ORDER_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies OrderQuery
  const loading = st === "loading"
  const [r, me] = await Promise.all([listOrders(query, st), getMe()])
  // 주문 내려받기는 개인정보 — 최고 관리자에게만 단추(MA01 · MA25 — 서버도 403)
  const canExport = me.ok && can(me.data.role, "pii_export")
  const period = periodOf(query.from, query.to)

  // 거래처 칩의 상호 — 목록 줄에서(없으면 id). 거래처 상세를 따로 읽지 않는다(감사 기록 「거래처 조회」가 남는다)
  const accountName =
    query.accountId &&
    (r.ok
      ? r.data.items.find((x) => x.accountId === query.accountId)?.companyName
      : undefined)
  const conds: Cond[] = [
    query.q ? [{ key: "q", label: orders.list.conds.search(query.q) }] : [],
    query.accountId
      ? [
          {
            key: "accountId",
            label: orders.list.conds.account(accountName || query.accountId),
          },
        ]
      : [],
    query.status
      ? [
          {
            key: "status",
            label: orders.list.conds.status(
              orderStatusLabel(query.status, query.method)
            ),
          },
        ]
      : [],
    query.method
      ? [
          {
            key: "method",
            label: orders.list.conds.method(PAYMENT_METHOD_LABEL[query.method]),
          },
        ]
      : [],
    query.from || query.to
      ? [
          {
            key: "from,to",
            label: orders.list.conds.placedAt(
              `${
                period
                  ? PERIODS.find((p) => p.id === period)?.label
                  : `${query.from ?? orders.list.conds.rangeStart} ~ ${query.to ?? orders.list.conds.rangeEnd}`
              }`
            ),
          },
        ]
      : [],
  ].flat()
  const fake = st === "none" && conds.length === 0
  const shown = fake ? FAKE_CONDS : conds
  let emptyKind: EmptyKind | undefined
  if (r.ok && r.data.items.length === 0)
    emptyKind =
      r.data.total > 0 ? "page" : shown.length === 0 ? "first" : "none"

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title={orders.title}
        description={orders.list.description}
        actions={
          canExport ? (
            <OrderExportButton
              filters={{
                q: query.q,
                accountId: query.accountId,
                status: query.status,
                method: query.method,
                from: query.from,
                to: query.to,
              }}
              summary={
                conds.length
                  ? orders.list.exportSummary.filtered(
                      conds.map((c) => c.label).join(" · ")
                    )
                  : orders.list.exportSummary.all
              }
            />
          ) : undefined
        }
      />
      <Card role="region" aria-label={orders.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <OrdersList
            data={loading ? EMPTY : r.data}
            query={query}
            period={period}
            conds={shown}
            fake={fake}
            emptyKind={emptyKind}
            loading={loading}
          />
        )}
      </Card>
    </div>
  )
}
