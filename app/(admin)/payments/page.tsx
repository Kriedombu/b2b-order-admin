// 결제 · 입금(M08 · R26 · R40) — 주문마다 결제 한 줄. 무통장 입금 확인은 줄에서 한 건씩(MA31). 꼴은 다른 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · method · status · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listPayments로 읽는다. 상호작용은 _components/payments-list.tsx
// 기본 정렬 「처리할 것 먼저」 — 무통장 입금 대기(기한 가까운 것부터)가 맨 위(숨은 거르기 대신 정렬 — 걸린 조건 칩이 늘 보이는 조건과 같게).
// 대시보드 「무통장 입금 대기」는 /payments?method=transfer&status=pending으로 온다(MA21). 검토 상태(?state=): empty · none · loading · error · long · many · conflict
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { PAYMENT_STATES } from "@/lib/admin"
import { listPayments } from "@/lib/api/server-biz"
import type { AdminPaymentPage, PaymentQuery } from "@/lib/api/types"
import {
  isPaymentMethod,
  isPaymentSort,
  isPaymentStatus,
  PAYMENT_METHOD_LABEL,
  PAYMENT_SORT_DEFAULT,
  PAYMENT_STATUS_LABEL,
  paymentStatusLabel,
  requestNow,
  LIST_DEFAULTS,
  withDefault,
} from "@/lib/b2b"
import { payments } from "@/lib/copy/payments"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { PaymentsList, type EmptyKind } from "./_components/payments-list"

export const metadata = { title: payments.page.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AdminPaymentPage = {
  items: [],
  page: 1,
  size: PAGE_SIZE,
  total: 0,
}
// 검토 상태 none — 보이기용 걸린 조건(풀면 /payments)
const FAKE_CONDS: Cond[] = [
  {
    key: "status",
    label: payments.conds.status(PAYMENT_STATUS_LABEL.refunded),
  },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(PAYMENT_STATES, sp.state)
  const method = one(sp.method)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    method: withDefault(method, isPaymentMethod, LIST_DEFAULTS.payments.method),
    status: withDefault(status, isPaymentStatus, LIST_DEFAULTS.payments.status),
    sort: isPaymentSort(sort) ? sort : PAYMENT_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies PaymentQuery
  const loading = st === "loading"
  const r = await listPayments(query, st)
  // 남은 때(오늘 마감 · n일 남음)는 이 시각으로 — 서버와 브라우저가 같은 글을 그린다
  const now = requestNow()

  const conds: Cond[] = [
    query.q ? [{ key: "q", label: payments.conds.q(query.q) }] : [],
    query.method
      ? [
          {
            key: "method",
            label: payments.conds.method(PAYMENT_METHOD_LABEL[query.method]),
          },
        ]
      : [],
    query.status
      ? [
          {
            key: "status",
            label: payments.conds.status(
              paymentStatusLabel(query.status, query.method)
            ),
          },
        ]
      : [],
  ].flat()
  // 기본 거르기만 걸린 상태 = 메뉴로 연 첫 화면(비면 「처리할 것 없음」)
  const atDefault =
    !query.q &&
    query.method === LIST_DEFAULTS.payments.method &&
    query.status === LIST_DEFAULTS.payments.status
  const fake = st === "none" && (conds.length === 0 || atDefault)
  const shown = fake ? FAKE_CONDS : conds
  let emptyKind: EmptyKind | undefined
  if (r.ok && r.data.items.length === 0)
    emptyKind =
      r.data.total > 0
        ? "page"
        : shown.length === 0 || (!fake && atDefault)
          ? "first"
          : "none"

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title={payments.page.title}
        description={payments.page.description}
      />
      <Card
        role="region"
        aria-label={payments.page.listLabel}
        className="gap-4"
      >
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <PaymentsList
            data={loading ? EMPTY : r.data}
            query={query}
            conds={shown}
            fake={fake}
            emptyKind={emptyKind}
            loading={loading}
            now={now}
            review={st}
          />
        )}
      </Card>
    </div>
  )
}
