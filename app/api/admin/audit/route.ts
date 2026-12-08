import type { NextRequest } from "next/server"

import type { AuditQuery } from "@/lib/api/types"
import { listAudit, platformState } from "@/lib/mock/admins"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/audit — 계약 adminListAudit(최고 관리자만 · 읽기만). 최근 것부터 · 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    actor: text("actor"),
    action: text("action"),
    target: text("target"),
    from: text("from"),
    to: text("to"),
    page: num("page"),
    size: num("size"),
  } as AuditQuery
  return respond(
    listAudit(await sessionCookie(), query, platformState(reviewOf(req)))
  )
}
