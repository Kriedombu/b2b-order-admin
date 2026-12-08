import { respond, sessionCookie } from "@/lib/mock/http"
import { bizCertFile } from "@/lib/mock/signups"

// GET /api/admin/signups/{id}/biz-cert — 계약 adminGetSignupBizCert. 목은 견본 그림(SVG)을 inline으로(새 탭에서 연다)
type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params
  const r = bizCertFile(await sessionCookie(), id)
  if (!r.ok) return respond(r)
  return new Response(r.body, {
    status: 200,
    headers: {
      "content-type": `${r.contentType ?? "application/octet-stream"}; charset=utf-8`,
      "content-disposition": "inline",
      "cache-control": "no-store",
      // 파일 안의 스크립트가 돌지 않게(SVG) — 이 응답만 잠근다
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'",
    },
  })
}
