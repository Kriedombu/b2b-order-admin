// 견적 상세(M06 · R03 · R24 · R25) — 연결층 getQuote로 읽고 상호작용(견적서 쓰기 · 보내기 · 다시 보내기)은 _components/quote-detail.tsx.
// 없는 id는 셸 안 404. 빵부스러기 마지막 칸은 견적 번호. 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 상호 · 품명 · 메모 · conflict → 보내기가 409(이미 전환됨)
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { listBack } from "@/lib/list-back"
import { SetCrumb } from "@/components/shell/crumb"
import { QUOTE_DETAIL_STATES } from "@/lib/admin"
import { getQuote } from "@/lib/api/server-biz"
import { quotes } from "@/lib/copy/quotes"

import { QuoteDetailView } from "../_components/quote-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getQuote(id)
  return { title: quotes.detail.metaTitle(r.ok ? r.data.number : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const back = listBack(sp.from, "/quotes", ["/quotes"])
  const st = reviewState(QUOTE_DETAIL_STATES, sp.state)
  if (st === "loading") return <DetailSkeleton what={quotes.title} />
  const r = await getQuote(id, st)
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: back, label: quotes.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={r.data.number} />
      <QuoteDetailView
        listHref={back}
        key={`${id}:${st}`}
        quote={r.data}
        review={st}
      />
    </>
  )
}
