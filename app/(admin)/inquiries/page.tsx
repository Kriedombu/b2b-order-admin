// 문의 목록(M09 · R33) — 꼴은 다른 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · status · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listInquiries로 읽는다. 상호작용은 _components/inquiries-list.tsx
// 기본 정렬 「처리할 것 먼저」 — 답변 대기(오래된 것부터)가 맨 위. 대시보드 「답변 대기 문의」는 /inquiries?status=waiting으로 온다(MA21)
// 검토 상태(?state=): empty · none · loading · error · long · many
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { INQUIRY_LIST_STATES } from "@/lib/admin"
import { listInquiries } from "@/lib/api/server-biz"
import type { AdminInquiryPage, InquiryQuery } from "@/lib/api/types"
import { inquiries } from "@/lib/copy/inquiries"
import {
  INQUIRY_SORT_DEFAULT,
  INQUIRY_STATUS_LABEL,
  isInquirySort,
  isInquiryStatus,
  LIST_DEFAULTS,
  withDefault,
} from "@/lib/b2b"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { InquiriesList, type EmptyKind } from "./_components/inquiries-list"

export const metadata = { title: inquiries.list.meta }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AdminInquiryPage = {
  items: [],
  page: 1,
  size: PAGE_SIZE,
  total: 0,
}
// 검토 상태 none — 보이기용 걸린 조건(풀면 /inquiries)
const FAKE_CONDS: Cond[] = [{ key: "status", label: inquiries.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(INQUIRY_LIST_STATES, sp.state)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    status: withDefault(
      status,
      isInquiryStatus,
      LIST_DEFAULTS.inquiries.status
    ),
    sort: isInquirySort(sort) ? sort : INQUIRY_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies InquiryQuery
  const loading = st === "loading"
  const r = await listInquiries(query, st)

  const conds: Cond[] = [
    query.q ? [{ key: "q", label: inquiries.list.searchCond(query.q) }] : [],
    query.status
      ? [
          {
            key: "status",
            label: inquiries.list.statusCond(
              INQUIRY_STATUS_LABEL[query.status]
            ),
          },
        ]
      : [],
  ].flat()
  // 기본 거르기만 걸린 상태 = 메뉴로 연 첫 화면(비면 「처리할 것 없음」)
  const atDefault = !query.q && query.status === LIST_DEFAULTS.inquiries.status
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
        title={inquiries.list.title}
        description={inquiries.list.description}
      />
      <Card role="region" aria-label={inquiries.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <InquiriesList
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
