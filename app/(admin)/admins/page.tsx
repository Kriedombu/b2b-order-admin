// 관리자 계정 목록 — 플랫폼 쪽(업무와 무관 · 최고 관리자만). 꼴은 견본 목록과 같다(쪽 머리 초대 · 카드 안 툴바 → 걸린 조건 칩 → 표 → 쪽 넘김).
// 서버 컴포넌트: 주소 쿼리(q · role · status · sort · page · size — API 쿼리와 같은 이름)를 걸러 연결층 listAdmins로 읽는다.
// 운영자가 주소로 바로 오면 목의 403 → 셸 안 403(메뉴는 이미 숨김). 상호작용은 _components/admins-list.tsx
// 검토 상태(?state=): none · loading · error · long
import { Card } from "@heroui/react"
import { UserPlus } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import type { Cond } from "@/components/kit/filter-chips"
import { PageHead } from "@/components/kit/page-head"
import { CardProblem, ForbiddenBody } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { ADMIN_LIST_STATES } from "@/lib/admin"
import { listAdmins } from "@/lib/api/server"
import type { AdminPage, AdminQuery } from "@/lib/api/types"
import { admins } from "@/lib/copy/admins"
import {
  ADMIN_SORT_DEFAULT,
  ADMIN_STATUS_LABEL,
  isAdminSort,
  isAdminStatus,
  isRole,
  PAGE_MAX,
  PAGE_SIZE,
  ROLE_LABEL,
} from "@/lib/platform"

import { AdminsList, type EmptyKind } from "./_components/admins-list"

export const metadata = { title: admins.list.meta }

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}
const EMPTY: AdminPage = { items: [], page: 1, size: PAGE_SIZE, total: 0 }
// 검토 상태 none — 보이기용 걸린 조건(풀면 /admins)
const FAKE_CONDS: Cond[] = [{ key: "status", label: admins.list.fakeCond }]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(ADMIN_LIST_STATES, sp.state)
  const role = one(sp.role)
  const status = one(sp.status)
  const sort = one(sp.sort)
  const query = {
    q: one(sp.q)?.slice(0, 80),
    role: isRole(role) ? role : undefined,
    status: isAdminStatus(status) ? status : undefined,
    sort: isAdminSort(sort) ? sort : ADMIN_SORT_DEFAULT,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies AdminQuery
  const loading = st === "loading"
  const r = await listAdmins(query, st)
  if (!r.ok && r.status === 403) return <ForbiddenBody problem={r.problem} />

  const conds: Cond[] = [
    query.q ? [{ key: "q", label: admins.list.searchCond(query.q) }] : [],
    query.role
      ? [{ key: "role", label: admins.list.roleCond(ROLE_LABEL[query.role]) }]
      : [],
    query.status
      ? [
          {
            key: "status",
            label: admins.list.statusCond(ADMIN_STATUS_LABEL[query.status]),
          },
        ]
      : [],
  ].flat()
  const fake = st === "none" && conds.length === 0
  const shown = fake ? FAKE_CONDS : conds
  let emptyKind: EmptyKind | undefined
  if (r.ok && r.data.items.length === 0)
    emptyKind = r.data.total > 0 ? "page" : "none"

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title={admins.list.title}
        description={admins.list.description}
        actions={
          <ButtonLink href="/admins/new">
            <UserPlus aria-hidden />
            {admins.list.invite}
          </ButtonLink>
        }
      />
      <Card role="region" aria-label={admins.list.region} className="gap-4">
        {!r.ok ? (
          <CardProblem problem={r.problem} />
        ) : (
          <AdminsList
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
