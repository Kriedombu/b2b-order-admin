import type { NextRequest } from "next/server"

import { bizState } from "@/lib/mock/biz"
import { pricingImpact } from "@/lib/mock/dealers"
import { respond, reviewOf, sessionCookie } from "@/lib/mock/http"

// GET /api/admin/accounts/{id}/pricing/impact — 계약 adminGetPricingImpact(1.10.0 · 정책 ⑰ — 읽기만 · 운영자도). 200 · 400 · 404
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params
  const p = req.nextUrl.searchParams
  return respond(
    pricingImpact(
      await sessionCookie(),
      id,
      {
        mode: p.get("mode") ?? undefined,
        except: p.getAll("except"),
        categories: p.getAll("categories"),
      },
      bizState(reviewOf(req))
    )
  )
}
