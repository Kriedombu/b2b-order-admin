// 운영 설정(M13 · 검수 2-6 · MA15) — 서버 컴포넌트: 연결층 getSettings로 읽고 구역 고치기는 _components/config-view.tsx.
// 검토 상태(?state=): loading · error
import { Card } from "@heroui/react"

import { PageHead } from "@/components/kit/page-head"
import { CardProblem } from "@/components/platform/problem-body"
import { DetailSkeleton } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { CONFIG_STATES } from "@/lib/admin"
import { getSettings } from "@/lib/api/server-biz"
import { config } from "@/lib/copy/config"

import { ConfigView } from "./_components/config-view"

export const metadata = { title: config.page.title }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(CONFIG_STATES, (await searchParams).state)
  if (st === "loading") return <DetailSkeleton what={config.page.title} />
  const r = await getSettings(st)
  if (!r.ok)
    return (
      <div className="flex flex-col gap-5">
        <PageHead title={config.page.title} />
        <Card role="region" aria-label={config.page.title}>
          <CardProblem problem={r.problem} />
        </Card>
      </div>
    )
  return <ConfigView settings={r.data} />
}
