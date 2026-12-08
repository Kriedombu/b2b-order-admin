import { exportAudit } from "@/lib/mock/admins"
import { jsonBody, sessionCookie, slow } from "@/lib/mock/http"

import { csvResponse } from "../../excel/csv"

// POST /api/admin/audit/export — 계약 adminExportAudit(1.10.0 · R29 · 결정 ⑬ — 최고 관리자 · 비밀번호 다시 확인 · 목록 거르기 그대로 · CSV)
export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return csvResponse(exportAudit(cookie, body), "감사-기록")
}
