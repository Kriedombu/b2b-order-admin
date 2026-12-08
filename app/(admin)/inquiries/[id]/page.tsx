// 문의 상세(M09 · R33) — 연결층 getInquiry로 읽고 답변 쓰기 · 고치기는 _components/inquiry-detail.tsx.
// 없는 id는 셸 안 404. 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 제목 · 본문 · 상호
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { listBack } from "@/lib/list-back"
import { SetCrumb } from "@/components/shell/crumb"
import { INQUIRY_DETAIL_STATES } from "@/lib/admin"
import { getInquiry } from "@/lib/api/server-biz"
import { inquiries } from "@/lib/copy/inquiries"

import { InquiryDetailView } from "../_components/inquiry-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getInquiry(id)
  return { title: inquiries.detail.meta(r.ok ? r.data.subject : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const back = listBack(sp.from, "/inquiries", ["/inquiries"])
  const st = reviewState(INQUIRY_DETAIL_STATES, sp.state)
  if (st === "loading")
    return <DetailSkeleton what={inquiries.detail.skeleton} />
  const r = await getInquiry(id, st)
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: back, label: inquiries.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={inquiries.detail.crumb} />
      <InquiryDetailView
        listHref={back}
        key={`${id}:${st}`}
        inquiry={r.data}
        review={st}
      />
    </>
  )
}
