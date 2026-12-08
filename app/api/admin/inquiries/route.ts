import type { NextRequest } from "next/server"

import type { InquiryQuery } from "@/lib/api/types"
import { bizState } from "@/lib/mock/biz"
import { listInquiries } from "@/lib/mock/content"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/inquiries — 계약 adminListInquiries(q · status · sort · page · size). 조건이 틀리면 400
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const query = {
    q: text("q"),
    status: text("status"),
    sort: text("sort"),
    page: num("page"),
    size: num("size"),
  } as InquiryQuery
  return respond(
    listInquiries(await sessionCookie(), query, bizState(reviewOf(req)))
  )
}
