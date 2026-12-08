import { accountBizCertFile, replaceBizCert } from "@/lib/mock/dealers"
import { respond, sessionCookie, slow } from "@/lib/mock/http"

// GET /api/admin/accounts/{id}/biz-cert — 계약 adminGetAccountBizCert(1.10.0 · 8-③ — 최고 관리자만). 꼴은 가입 신청 등록증(signups/[id]/biz-cert)과 같다
// 잠금 CSP는 next.config.ts의 같은 경로 규칙이 덮는다(아래 값은 그 규칙이 없을 때의 한 겹)
// PUT — 계약 adminReplaceAccountBizCert(1.11.0 · 아 — 최고 관리자만 · multipart file + reason · 200 AccountDetail · 400 · 403 · 404 · 422)
type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const r = accountBizCertFile(await sessionCookie(), id)
  if (!r.ok) return respond(r)
  const svg = r.contentType === "image/svg+xml"
  return new Response(r.body as BodyInit, {
    status: 200,
    headers: {
      "content-type": `${r.contentType ?? "application/octet-stream"}${svg ? "; charset=utf-8" : ""}`,
      "content-disposition": "inline",
      "cache-control": "no-store",
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'",
    },
  })
}

/** multipart가 아니면 null · 파일이 아닌 file 칸은 파일 없음 */
async function readCertForm(req: Request) {
  const form = await req.formData().catch(() => null)
  if (!form) return null
  const f = form.get("file")
  const file = f instanceof File ? f : null
  return {
    file,
    bytes: file ? new Uint8Array(await file.arrayBuffer()) : null,
    reason: form.get("reason"),
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const [{ id }, cookie, form] = await Promise.all([
    params,
    sessionCookie(),
    readCertForm(req),
  ])
  await slow()
  return respond(
    replaceBizCert(cookie, id, form, req.headers.get("Idempotency-Key"))
  )
}
