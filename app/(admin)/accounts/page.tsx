// 거래처 목록(M03) — 승인된 거래처. 꼴은 가입 신청 목록과 같다(쪽 머리 → 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · grade · status(1.10.0 — 거래 중 · 정지) · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listAccounts로 읽는다. 등급 거르기의 보기는 listGrades.
// 상호작용은 _components/accounts-list.tsx. 검토 상태(?state=): empty · none · loading · error · long · many
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { accounts } from "@/lib/copy/accounts"
import { ACCOUNT_LIST_STATES } from "@/lib/admin"
import { listAccounts, listGrades } from "@/lib/api/server-biz"
import type { AccountPage, AccountQuery } from "@/lib/api/types"
import {
  ACCOUNT_SORT_DEFAULT,
  DEALER_FIELD_LABEL,
  DEALER_STATUS_LABEL,
  isAccountSort,
  isDealerField,
  isDealerStatus,
  searchCondLabel,
} from "@/lib/b2b"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { AccountsList, type EmptyKind } from "./_components/accounts-list"

export const metadata = { title: accounts.title }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AccountPage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
// 검토 상태 none — 보이기용 걸린 조건(풀면 /accounts)
const FAKE_CONDS: Cond[] = [{ key: "grade", label: accounts.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(ACCOUNT_LIST_STATES, sp.state)
  const g = await listGrades()
  const grades = g.ok ? g.data : []
  const grade = one(sp.grade)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const field = one(sp.field)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    // 검색 칸(1.11.0 · 라 — 전체는 주소에서 뺀다)
    field: isDealerField(field) && field !== "all" ? field : undefined,
    grade: grades.some((x) => x.id === grade) ? grade : undefined,
    status: isDealerStatus(status) ? status : undefined,
    sort: isAccountSort(sort) ? sort : ACCOUNT_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies AccountQuery
  const loading = st === "loading"
  const r = await listAccounts(query, st)

  const gradeName = grades.find((x) => x.id === query.grade)?.name
  const conds: Cond[] = [
    query.q
      ? [
          {
            key: "q",
            label: searchCondLabel(
              query.q,
              query.field && DEALER_FIELD_LABEL[query.field],
              accounts.filter.search
            ),
          },
        ]
      : [],
    gradeName
      ? [{ key: "grade", label: accounts.filter.grade(gradeName) }]
      : [],
    query.status
      ? [
          {
            key: "status",
            label: accounts.filter.status(DEALER_STATUS_LABEL[query.status]),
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
        title={accounts.title}
        description={accounts.list.description}
      />
      <Card role="region" aria-label={accounts.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <AccountsList
            data={loading ? EMPTY : r.data}
            query={query}
            grades={grades.map((x) => ({ id: x.id, label: x.name }))}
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
