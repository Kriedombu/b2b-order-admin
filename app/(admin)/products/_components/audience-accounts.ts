// 공개 대상 고르기의 보기(1.10.0 · 요청서 2) — 서버 화면이 거래처 목록(승인 · 정지 — 계약 adminListAccounts)을 쪽마다 모아 넘긴다.
// 상한 500곳(쪽 100 × 5 — 넘으면 앞 500곳만 · 지금 거래처 수로는 닿지 않음)
import "server-only"

import { listAccounts } from "@/lib/api/server-biz"
import { formatBizNo } from "@/lib/b2b"
import { products } from "@/lib/copy/products"

import type { AudienceAccount } from "./audience-field"

const PAGES = 5

export async function audienceAccounts(): Promise<AudienceAccount[]> {
  const out: AudienceAccount[] = []
  for (let page = 1; page <= PAGES; page++) {
    const r = await listAccounts({ page, size: 100, sort: "companyName" })
    if (!r.ok) break
    out.push(
      ...r.data.items.map((a) => ({
        id: a.id,
        label:
          a.status === "suspended"
            ? products.audience.suspended(a.companyName)
            : a.companyName,
        bizNo: formatBizNo(a.bizNo),
      }))
    )
    if (out.length >= r.data.total || !r.data.items.length) break
  }
  return out
}
