// 견적 목록(M06 · R24 · R25) — 꼴은 다른 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · status · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listQuotes로 읽는다. 상호작용은 _components/quotes-list.tsx
// 기본 정렬 「처리할 것 먼저」 — 요청됨(오래된 요청부터)이 맨 위(숨은 거르기 대신 정렬). 대시보드 「견적 요청」은 /quotes?status=requested로 온다(MA21)
// 검토 상태(?state=): empty · none · loading · error · long · many
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { QUOTE_LIST_STATES } from "@/lib/admin"
import { listQuotes } from "@/lib/api/server-biz"
import type { AdminQuotePage, QuoteQuery } from "@/lib/api/types"
import {
  isQuoteSort,
  isQuoteStatus,
  QUOTE_SORT_DEFAULT,
  QUOTE_STATUS_LABEL,
  LIST_DEFAULTS,
  withDefault,
} from "@/lib/b2b"
import { quotes } from "@/lib/copy/quotes"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { QuotesList, type EmptyKind } from "./_components/quotes-list"

export const metadata = { title: quotes.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AdminQuotePage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
// 검토 상태 none — 보이기용 걸린 조건(풀면 /quotes)
const FAKE_CONDS: Cond[] = [{ key: "status", label: quotes.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(QUOTE_LIST_STATES, sp.state)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    status: withDefault(status, isQuoteStatus, LIST_DEFAULTS.quotes.status),
    sort: isQuoteSort(sort) ? sort : QUOTE_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies QuoteQuery
  const loading = st === "loading"
  const r = await listQuotes(query, st)

  const conds: Cond[] = [
    query.q ? [{ key: "q", label: quotes.list.conds.search(query.q) }] : [],
    query.status
      ? [
          {
            key: "status",
            label: quotes.list.conds.status(QUOTE_STATUS_LABEL[query.status]),
          },
        ]
      : [],
  ].flat()
  // 기본 거르기만 걸린 상태 = 메뉴로 연 첫 화면(비면 「처리할 것 없음」)
  const atDefault = !query.q && query.status === LIST_DEFAULTS.quotes.status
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
      <PageHead title={quotes.title} description={quotes.list.description} />
      <Card role="region" aria-label={quotes.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <QuotesList
            data={loading ? EMPTY : r.data}
            query={query}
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
