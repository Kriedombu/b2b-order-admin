// 가입 신청 목록(M02 · R15) — 승인 대기 · 반려. 꼴은 관리자 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · status · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listSignups로 읽는다. 상호작용은 _components/signups-list.tsx
// 대시보드 「가입 대기」는 /signups?status=pending으로 온다(어드민 화면 정리 MA21)
// 검토 상태(?state=): empty · none · loading · error · long · many · resubmitted
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { SIGNUP_LIST_STATES } from "@/lib/admin"
import { listSignups } from "@/lib/api/server-biz"
import type { SignupPage, SignupQuery } from "@/lib/api/types"
import {
  isSignupSort,
  isSignupStatus,
  SIGNUP_SORT_DEFAULT,
  SIGNUP_STATUS_LABEL,
  DEALER_FIELD_LABEL,
  isDealerField,
  searchCondLabel,
  LIST_DEFAULTS,
  withDefault,
} from "@/lib/b2b"
import { signups } from "@/lib/copy/signups"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { SignupsList, type EmptyKind } from "./_components/signups-list"

export const metadata = { title: signups.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: SignupPage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
// 검토 상태 none — 보이기용 걸린 조건(풀면 /signups)
const FAKE_CONDS: Cond[] = [{ key: "status", label: signups.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(SIGNUP_LIST_STATES, sp.state)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const field = one(sp.field)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    // 검색 칸(1.11.0 · 라 — 전체는 주소에서 뺀다)
    field: isDealerField(field) && field !== "all" ? field : undefined,
    status: withDefault(status, isSignupStatus, LIST_DEFAULTS.signups.status),
    sort: isSignupSort(sort) ? sort : SIGNUP_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies SignupQuery
  const loading = st === "loading"
  const r = await listSignups(query, st)

  const conds: Cond[] = [
    query.q
      ? [
          {
            key: "q",
            label: searchCondLabel(
              query.q,
              query.field && DEALER_FIELD_LABEL[query.field],
              signups.filter.search
            ),
          },
        ]
      : [],
    query.status
      ? [
          {
            key: "status",
            label: signups.filter.status(SIGNUP_STATUS_LABEL[query.status]),
          },
        ]
      : [],
  ].flat()
  // 기본 거르기만 걸린 상태 = 메뉴로 연 첫 화면(비면 「처리할 것 없음」)
  const atDefault = !query.q && query.status === LIST_DEFAULTS.signups.status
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
      <PageHead title={signups.title} description={signups.list.description} />
      <Card role="region" aria-label={signups.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <SignupsList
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
