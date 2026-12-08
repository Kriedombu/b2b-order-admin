// 엑셀(M12 · R37 · 검수 2-7 · MA13 · MA25 · MA27) — CSV만(사용자 확인 2026-10-24). 서버 컴포넌트: 역할을 보고(주문 내려받기는 최고 관리자만) 화면을 그린다.
// 업로드 탭(상품 · 공급가 · 주문 일괄 등록 — 1.10.0 · ?tab=) · 공급가 양식의 거래처 보기는 승인 · 정지 거래처(audienceAccounts). 내려받기는 목록 화면의 거르기 그대로가 기본 — 여기에는 전체 내려받기
// 검토 상태(?state=): error(미리 보기 실패)
import { reviewState } from "@/components/review/mode"
import { EXCEL_STATES } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import { excel } from "@/lib/copy/excel"
import { can } from "@/lib/platform"

import { audienceAccounts } from "../products/_components/audience-accounts"
import { ExcelView } from "./_components/excel-view"
import { EXCEL_TABS, type ExcelTab } from "./_components/tabs"

export const metadata = { title: excel.title }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const st = reviewState(EXCEL_STATES, sp.state)
  // 업로드 탭(1.10.0 — ?tab=prices · orders · 모르는 값은 상품)
  const tab = (EXCEL_TABS as readonly string[]).includes(String(sp.tab))
    ? (sp.tab as ExcelTab)
    : "products"
  const [me, accounts] = await Promise.all([getMe(), audienceAccounts()])
  return (
    <ExcelView
      canExportOrders={me.ok && can(me.data.role, "pii_export")}
      review={st}
      tab={tab}
      accounts={accounts.map((a) => ({
        id: a.id,
        label: a.label,
        bizNo: a.bizNo,
      }))}
    />
  )
}
