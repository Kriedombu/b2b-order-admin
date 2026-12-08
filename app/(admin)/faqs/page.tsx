// FAQ(faqs — M09 · M10) — 서버 컴포넌트: 연결층  읽고 더하기 · 고치기 · 자리 · 지우기는 _components/faqs-view.tsx.
// 검토 상태(?state=): empty · loading · error · long
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { FAQ_STATES } from "@/lib/admin"
import { listFaqs } from "@/lib/api/server-biz"
import { faqs } from "@/lib/copy/faqs"

import { FaqsView } from "./_components/faqs-view"

export const metadata = { title: faqs.meta }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(FAQ_STATES, (await searchParams).state)
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        <FaqsView faqs={[]} loading />
      </div>
    )
  const r = await listFaqs(st)
  return (
    <div className="flex flex-col gap-5">
      {r.ok ? (
        <FaqsView faqs={r.data} />
      ) : (
        <>
          <PageHead title={faqs.title} description={faqs.description} />
          <Card role="region" aria-label={faqs.region}>
            <CardProblem problem={r.problem} />
          </Card>
        </>
      )}
    </div>
  )
}
