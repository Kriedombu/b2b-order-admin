// 플랫폼 상세 쪽의 화면 상태 — 로딩(Skeleton) · 오류(본문 알림 + 다시 시도). 서버 컴포넌트(견본 상세의 꼴 — 업무와 무관)
import { Alert, Skeleton } from "@heroui/react"

import { RetryButton } from "@/components/kit/nav-buttons"
import { PageHead } from "@/components/kit/page-head"
import type { Problem } from "@/lib/api/types"
import { eul } from "@/lib/b2b"
import { common } from "@/lib/copy/common"

const Line = ({ w = "w-full", h = "h-4" }: { w?: string; h?: string }) => (
  <Skeleton className={`${h} ${w} rounded-[4px]`} />
)
const Box = ({ lines }: { lines: number }) => (
  <div className="flex flex-col gap-3 rounded-[var(--card-radius)] bg-surface p-5 shadow-surface">
    <Line w="w-24" h="h-5" />
    {Array.from({ length: lines }, (_, i) => (
      <div key={i} className="grid grid-cols-[7rem_1fr] gap-4">
        <Line w="w-16" />
        <Line w={i % 2 ? "w-2/3" : "w-1/2"} />
      </div>
    ))}
  </div>
)

/** 로딩 — 머리 · 구역 둘 · 옆칸 하나 자리에 Skeleton. 화면 읽기에는 「불러오는 중」 한 번 */
export function DetailSkeleton({ what }: { what: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        {common.loading.what(eul(what))}
      </p>
      <div aria-hidden className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Line w="w-14" h="h-9" />
        <div className="flex min-w-0 flex-1 basis-60 flex-col gap-2">
          <Line w="w-64 max-w-full" h="h-7" />
          <Line w="w-40" h="h-3" />
        </div>
        <Line w="w-28" h="h-9" />
      </div>
      <div
        aria-hidden
        className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="flex flex-col gap-4">
          <Box lines={5} />
          <Box lines={2} />
        </div>
        <Box lines={4} />
      </div>
    </div>
  )
}

/** 오류 — 이유 + 「다시 시도」(쪽을 다시 그린다) */
export function ErrorBody({
  problem,
  title,
  back,
}: {
  problem: Problem
  title: string
  back: { href: string; label: string }
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHead back={back} title={title} />
      <Alert status="danger" role="alert" className="max-w-2xl">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{problem.title}</Alert.Title>
          <Alert.Description>{problem.detail}</Alert.Description>
          <div className="mt-3">
            <RetryButton action="refresh" />
          </div>
        </Alert.Content>
      </Alert>
    </div>
  )
}
