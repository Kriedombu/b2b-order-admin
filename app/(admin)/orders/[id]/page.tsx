// 주문 상세(M07 · R22 · R27 · R28 · R34) — 연결층 getOrder로 읽고(보면 감사 기록 「주문 조회」) 상호작용(상태 넘기기 · 되돌리기 · 송장 · 입금 확인 · 담당자 메모)은 _components/order-detail.tsx.
// 없는 id는 셸 안 404. 빵부스러기 마지막 칸은 주문번호. 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 상호 · 품명 · 요청 · conflict → 행동이 409(다른 곳에서 바뀜)
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { listBack } from "@/lib/list-back"
import { SetCrumb } from "@/components/shell/crumb"
import { ORDER_DETAIL_STATES } from "@/lib/admin"
import { getOrder, getSettings } from "@/lib/api/server-biz"
import { orders } from "@/lib/copy/orders"
import { BANKS, requestNow } from "@/lib/b2b"

import { OrderDetailView } from "../_components/order-detail"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  // 같은 요청의 쪽 조회와 함께 감사 기록 「주문 조회」는 한 번으로 묶인다(.view는 잇달아 쌓이지 않는다)
  const r = await getOrder(id)
  return { title: orders.detail.metaTitle(r.ok ? r.data.number : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const back = listBack(sp.from, "/orders", ["/orders", "/payments"])
  const st = reviewState(ORDER_DETAIL_STATES, sp.state)
  if (st === "loading") return <DetailSkeleton what={orders.noun} />
  // 환불 계좌 은행 보기는 운영 설정의 banks(설정을 못 읽으면 백엔드와 같은 상수 — 6차 ④ 8)
  const [r, cfg] = await Promise.all([getOrder(id, st), getSettings()])
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: back, label: orders.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={r.data.number} />
      <OrderDetailView
        listHref={back}
        key={`${id}:${st}`}
        order={r.data}
        now={requestNow()}
        review={st}
        banks={cfg.ok ? cfg.data.banks : BANKS}
      />
    </>
  )
}
