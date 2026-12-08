// 관리자 상세 — 플랫폼 쪽(최고 관리자만). 연결층 getAdmin으로 읽고 상호작용(역할 바꾸기 · 비활성화 · 다시 활성화)은 _components/admin-detail.tsx.
// 없는 id는 셸 안 404 · 운영자는 셸 안 403. 빵부스러기 마지막 칸은 사람 이름(SetCrumb).
// 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 이름 · 이메일
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { ForbiddenBody } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { ADMIN_DETAIL_STATES } from "@/lib/admin"
import { getAdmin, getMe, reviewInviteLink } from "@/lib/api/server"
import { admins } from "@/lib/copy/admins"

import { AdminDetailView } from "../_components/admin-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getAdmin(id)
  return { title: admins.detail.meta(r.ok ? r.data.name : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const st = reviewState(ADMIN_DETAIL_STATES, sp.state)
  if (st === "loading") return <DetailSkeleton what={admins.detail.skeleton} />
  const [r, me] = await Promise.all([getAdmin(id, st), getMe()])
  if (!r.ok) {
    if (r.status === 404) notFound()
    if (r.status === 403) return <ForbiddenBody problem={r.problem} />
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: "/admins", label: admins.back }}
      />
    )
  }
  const inviteLink =
    r.data.status === "invited" ? await reviewInviteLink(r.data.email) : null
  return (
    <>
      <SetCrumb label={r.data.name} />
      <AdminDetailView
        // 상태 · 역할이 바뀌면(다른 창에서 바뀐 뒤 거절을 보고 닫으면 router.refresh — W6 재검토 AR-05) 새 값으로 다시 그린다 — 부품이 처음 받은 값을 쥐고 있어서
        key={`${id}:${st}:${r.data.status}:${r.data.role}`}
        admin={r.data}
        self={me.ok && me.data.id === r.data.id}
        review={st}
        inviteLink={inviteLink}
      />
    </>
  )
}
