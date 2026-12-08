// 거래처 상세(M03) — 연결층 getAccount(보면 감사 기록에 조회) · listAccountPrices(상품별 지금 가격과 근거 — 주소 쿼리 q · only · page) · listGrades로 읽고
// 상호작용(등급 · 할인율 바꾸기 · 가격 표 거르기)은 _components/account-detail.tsx. 승인 전 · 반려 · 없는 id는 셸 안 404. 빵부스러기 마지막 칸은 상호
// 정지 · 정지 해제 단추와 사업자등록증 열기는 최고 관리자에게만 그린다(1.10.0 · 결정 ① · 8-③ — 목 · 서버도 403)
// 검토 상태(?state=): loading → Skeleton · error → 본문 오류 · long → 긴 상호 · 주소
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DetailSkeleton, ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { accounts } from "@/lib/copy/accounts"
import { ACCOUNT_DETAIL_STATES } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import {
  getAccount,
  listAccountPrices,
  listCategories,
  listGrades,
} from "@/lib/api/server-biz"
import type { AccountPriceQuery } from "@/lib/api/types"
import { isPriceFilter, isProductField } from "@/lib/b2b"
import { can, PAGE_MAX } from "@/lib/platform"

import { AccountDetailView } from "../_components/account-detail"

type SP = Record<string, string | string[] | undefined>
type Props = { params: Promise<{ id: string }>; searchParams: Promise<SP> }

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined
const int = (v: string | undefined, min: number, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= min ? Math.min(n, max) : undefined
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getAccount(id)
  return { title: accounts.detail.metaTitle(r.ok ? r.data.companyName : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const st = reviewState(ACCOUNT_DETAIL_STATES, sp.state)
  if (st === "loading")
    return <DetailSkeleton what={accounts.detail.skeleton} />
  const only = one(sp.only)
  const field = one(sp.field)
  const priceQuery = {
    q: one(sp.q)?.slice(0, 50),
    // 검색 칸(1.11.0 · 라 — 전체는 주소에서 뺀다)
    field: isProductField(field) && field !== "all" ? field : undefined,
    only: isPriceFilter(only) ? only : undefined,
    page: int(one(sp.page), 1, Number.MAX_SAFE_INTEGER),
    size: int(one(sp.size), 1, PAGE_MAX),
  } satisfies AccountPriceQuery
  const [r, prices, g, cats, me] = await Promise.all([
    getAccount(id, st),
    listAccountPrices(id, priceQuery, st),
    listGrades(),
    listCategories(),
    getMe(),
  ])
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: "/accounts", label: accounts.back }}
      />
    )
  }
  return (
    <>
      <SetCrumb label={r.data.companyName} />
      <AccountDetailView
        account={r.data}
        prices={prices}
        priceQuery={priceQuery}
        grades={g.ok ? g.data : []}
        categories={cats.ok ? cats.data : []}
        review={st}
        canSuspend={me.ok && can(me.data.role, "suspend_account")}
        canBizCert={me.ok && can(me.data.role, "biz_cert")}
      />
    </>
  )
}
