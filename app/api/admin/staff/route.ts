import type { NextRequest } from "next/server"

import type { AdminQuery } from "@/lib/api/types"
import { inviteAdmin, listAdmins, platformState } from "@/lib/mock/admins"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/staff — 계약 adminListStaff(최고 관리자만 — 아니면 403). 조건이 틀리면 400
// POST /api/admin/staff — 계약 adminInviteStaff. Idempotency-Key 필수 · 같은 이메일 409
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    role: text("role"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as AdminQuery
  return respond(
    listAdmins(await sessionCookie(), query, platformState(reviewOf(req)))
  )
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    inviteAdmin(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      platformState(reviewOf(req))
    )
  )
}
