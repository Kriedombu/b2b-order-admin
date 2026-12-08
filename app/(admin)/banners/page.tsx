// 배너 · 기획전(banners — M09 · M10) — 서버 컴포넌트: 연결층  읽고 더하기 · 고치기 · 자리 · 지우기는 _components/banners-view.tsx.
// 검토 상태(?state=): empty · loading · error · long
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { BANNER_STATES } from "@/lib/admin"
import { listBanners } from "@/lib/api/server-biz"
import { banners } from "@/lib/copy/banners"

import { BannersView } from "./_components/banners-view"

export const metadata = { title: banners.meta }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(BANNER_STATES, (await searchParams).state)
  if (st === "loading")
    return (
      <div className="flex flex-col gap-5">
        <BannersView banners={[]} loading />
      </div>
    )
  const r = await listBanners(st)
  return (
    <div className="flex flex-col gap-5">
      {r.ok ? (
        <BannersView banners={r.data} />
      ) : (
        <>
          <PageHead
            title={banners.title}
            description={banners.errorDescription}
          />
          <Card role="region" aria-label={banners.region}>
            <CardProblem problem={r.problem} />
          </Card>
        </>
      )}
    </div>
  )
}
