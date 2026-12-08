import type { NextRequest } from "next/server"

import type { NoticeQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { createNotice, listNotices } from "@/lib/mock/content"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET /api/admin/notices — 계약 adminListNotices(q · page · size — 고정 먼저 · 최근 것부터)
// POST /api/admin/notices — 계약 createNotice. Idempotency-Key 필수 · 422
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: p.get("q") ?? undefined,
    page: num("page"),
    size: num("size"),
  } as NoticeQuery
  return respond(
    listNotices(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    createNotice(
      cookie,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
