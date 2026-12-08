// 등급 · 권한(M04 · R16 · A18) — 등급은 이용 권한(견적 요청 · 카드 · 무통장)만 정한다(가격은 거래처 화면에서 — A5).
// 서버 컴포넌트: 연결층 listGrades로 읽고, 더하기 · 고치기 · 지우기는 _components/grades-view.tsx.
// 검토 상태(?state=): loading · error · long
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { GRADE_STATES } from "@/lib/admin"
import { listGrades } from "@/lib/api/server-biz"
import { GRADES_DESCRIPTION } from "@/lib/b2b"
import { grades } from "@/lib/copy/grades"

import { GradesView } from "./_components/grades-view"

export const metadata = { title: grades.page.title }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(GRADE_STATES, (await searchParams).state)
  const head = (
    <PageHead title={grades.page.title} description={GRADES_DESCRIPTION} />
  )
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        <GradesView grades={[]} loading />
      </div>
    )
  const r = await listGrades(st)
  return (
    <div className="flex flex-col gap-5">
      {r.ok ? (
        <GradesView grades={r.data} />
      ) : (
        <>
          {head}
          <Card role="region" aria-label={grades.page.listLabel}>
            <CardProblem problem={r.problem} />
          </Card>
        </>
      )}
    </div>
  )
}
