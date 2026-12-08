import { bizState } from "@/lib/mock/biz"
import { getProduct, updateProduct } from "@/lib/mock/catalog"
import {
  jsonBody,
  respond,
  reviewOf,
  sessionCookie,
  slow,
} from "@/lib/mock/http"

// GET · PATCH /api/admin/products/{id} — 계약 adminGetProduct · updateProduct(보낸 칸만 · MOQ는 단위의 배수 · 품번은 못 바꿈)
type Ctx = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params
  return respond(getProduct(await sessionCookie(), id, bizState(reviewOf(req))))
}

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    updateProduct(
      cookie,
      id,
      body,
      req.headers.get("Idempotency-Key"),
      bizState(reviewOf(req))
    )
  )
}
