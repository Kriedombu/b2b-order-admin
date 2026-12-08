// 공지사항 목록(M09 · R35) — 고정한 것 먼저 · 게시일 최근 것부터(거래처 화면과 같은 순서). 검색 · 쪽 넘김.
// 서버 컴포넌트: 주소 쿼리(q · page · size)를 연결층 listNotices로 읽는다. 상호작용은 _components/notices-list.tsx. 쓰기 · 고치기는 /notices/new · /notices/[id]
// 검토 상태(?state=): empty · none · loading · error · long
import { Card } from "@heroui/react"
import { Plus } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { NOTICE_LIST_STATES } from "@/lib/admin"
import { listNotices } from "@/lib/api/server-biz"
import type { NoticePage, NoticeQuery } from "@/lib/api/types"
import { notices } from "@/lib/copy/notices"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { NoticesList, type EmptyKind } from "./_components/notices-list"

export const metadata = { title: notices.list.meta }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: NoticePage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
const FAKE_CONDS: Cond[] = [{ key: "q", label: notices.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(NOTICE_LIST_STATES, sp.state)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies NoticeQuery
  const loading = st === "loading"
  const r = await listNotices(query, st)
  const conds: Cond[] = query.q
    ? [{ key: "q", label: notices.list.searchCond(query.q) }]
    : []
  const fake = st === "none" && conds.length === 0
  const shown = fake ? FAKE_CONDS : conds
  let emptyKind: EmptyKind | undefined
  if (r.ok && r.data.items.length === 0)
    emptyKind =
      r.data.total > 0 ? "page" : shown.length === 0 ? "first" : "none"

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title={notices.list.title}
        description={notices.list.description}
        actions={
          <ButtonLink href="/notices/new">
            <Plus aria-hidden />
            {notices.list.write}
          </ButtonLink>
        }
      />
      <Card role="region" aria-label={notices.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <NoticesList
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
