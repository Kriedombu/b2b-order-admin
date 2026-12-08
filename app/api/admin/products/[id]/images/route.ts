import { bizState } from "@/lib/mock/biz"
import { respond, reviewOf, sessionCookie, slow } from "@/lib/mock/http"
import { jsonBody } from "@/lib/mock/http"
import { arrangeImages, readImageForm, uploadImage } from "@/lib/mock/images"

// POST · PATCH /api/admin/products/{id}/images — 계약 adminUploadProductImage(multipart small · large · 키 없음) · adminArrangeProductImages({ base, keys })
type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Ctx) {
  const [{ id }, cookie, form] = await Promise.all([
    params,
    sessionCookie(),
    readImageForm(req),
  ])
  await slow()
  return respond(uploadImage(cookie, id, form, bizState(reviewOf(req))))
}

export async function PATCH(req: Request, { params }: Ctx) {
  const [{ id }, cookie, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(arrangeImages(cookie, id, body, bizState(reviewOf(req))))
}
