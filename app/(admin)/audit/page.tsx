// 감사 기록 — 플랫폼 쪽(최고 관리자만 · 읽기만). 누가 · 언제 · 무엇을 · 대상. 최근 것부터(정렬을 고르지 않는다).
// 서버 컴포넌트: 주소 쿼리(actor · action · from · to · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listAudit으로 읽는다.
// 행위자 거르기의 보기는 관리자 목록(listAdmins)에서. 운영자가 주소로 바로 오면 셸 안 403. 상호작용은 _components/audit-list.tsx
// 검토 상태(?state=): none · loading · error · long
import { Card } from "@heroui/react"

import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem, ForbiddenBody } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { AUDIT_STATES } from "@/lib/admin"
import { listAdmins, listAudit } from "@/lib/api/server"
import type { AuditPage, AuditQuery } from "@/lib/api/types"
import {
  AUDIT_ACTION_LABEL,
  isAuditAction,
  PAGE_MAX,
  PAGE_SIZE,
} from "@/lib/platform"
import { PERIODS, periodOf } from "@/lib/period"

import { AuditList, type EmptyKind } from "./_components/audit-list"
import { audit } from "@/lib/copy/audit"

export const metadata = { title: audit.title }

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
const EMPTY: AuditPage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
const FAKE_CONDS: Cond[] = [
  {
    key: "action",
    label: audit.cond.action(AUDIT_ACTION_LABEL["admin.disable"]),
  },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(AUDIT_STATES, sp.state)
  const action = one(sp.action)
  let from = day(one(sp.from))
  let to = day(one(sp.to))
  // 날짜가 거꾸로면(손으로 고친 주소) 바꿔 읽는다 — 오류 쪽이 아니라 기록
  if (from && to && from > to) [from, to] = [to, from]
  const target = one(sp.target)
  const query = {
    actor: one(sp.actor)?.toLowerCase(),
    action: isAuditAction(action) ? action : undefined,
    // 대상 「종류:id」(1.10.0 · R29 — 대상 칸의 「이 대상만 보기」 링크가 건다 · 꼴이 틀리면 버린다)
    target: target && /^[a-z_]+:.+$/.test(target) ? target : undefined,
    from,
    to,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies AuditQuery
  const loading = st === "loading"
  const [r, people] = await Promise.all([
    listAudit(query, st),
    listAdmins({ size: PAGE_MAX }),
  ])
  if (!r.ok && r.status === 403) return <ForbiddenBody problem={r.problem} />
  const actors = people.ok
    ? people.data.items.map((a) => ({ id: a.email, label: a.name }))
    : []
  const actorName =
    actors.find((a) => a.id === query.actor)?.label ?? query.actor
  const period = periodOf(query.from, query.to)

  // 대상 이름 — 그 대상의 기록에 남은 이름(없으면 「종류:id」 그대로)
  const targetName =
    (r.ok &&
      r.data.items.find(
        (x) => x.target && `${x.target.type}:${x.target.id}` === query.target
      )?.target?.label) ||
    query.target
  const conds: Cond[] = [
    query.actor
      ? [{ key: "actor", label: audit.cond.actor(actorName ?? "") }]
      : [],
    query.target
      ? [{ key: "target", label: audit.cond.target(targetName ?? "") }]
      : [],
    query.action
      ? [
          {
            key: "action",
            label: audit.cond.action(AUDIT_ACTION_LABEL[query.action]),
          },
        ]
      : [],
    query.from || query.to
      ? [
          {
            key: "from,to",
            label: audit.cond.period(
              `${
                period
                  ? PERIODS.find((p) => p.id === period)?.label
                  : `${query.from ?? audit.cond.start} ~ ${query.to ?? audit.cond.today}`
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
    emptyKind = r.data.total > 0 ? "page" : shown.length ? "none" : "first"

  return (
    <div className="flex flex-col gap-5">
      <PageHead title={audit.title} description={audit.description} />
      <Card role="region" aria-label={audit.listLabel} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <AuditList
            data={loading ? EMPTY : r.data}
            query={query}
            period={period}
            actors={actors}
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
