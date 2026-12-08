// 가입 신청 상세(M02) — 연결층 getSignup(보면 감사 기록에 조회가 남는다) · listGrades(승인 때 등급)로 읽고 상호작용(승인 · 반려)은 _components/signup-detail.tsx.
// 승인된 계정 · 없는 id는 셸 안 404(거래처 화면으로). 빵부스러기 마지막 칸은 상호(SetCrumb).
// 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 상호 · 주소 · 파일 이름 · resubmitted → 다시 신청 · rejected → 승인 · 반려가 409
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { listBack } from "@/lib/list-back"
import { SetCrumb } from "@/components/shell/crumb"
import { SIGNUP_DETAIL_STATES } from "@/lib/admin"
import { signups } from "@/lib/copy/signups"
import { getSignup, listGrades } from "@/lib/api/server-biz"

import { SignupDetailView } from "../_components/signup-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getSignup(id)
  return { title: signups.detail.metaTitle(r.ok ? r.data.companyName : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const back = listBack(sp.from, "/signups", ["/signups"])
  const st = reviewState(SIGNUP_DETAIL_STATES, sp.state)
  if (st === "loading") return <DetailSkeleton what={signups.title} />
  const [r, g] = await Promise.all([getSignup(id, st), listGrades()])
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: back, label: signups.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={r.data.companyName} />
      <SignupDetailView
        listHref={back}
        signup={r.data}
        grades={g.ok ? g.data : []}
        review={st}
      />
    </>
  )
}
