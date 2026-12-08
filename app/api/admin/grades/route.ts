import { createGrade, listGrades } from "@/lib/mock/grades"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// GET /api/admin/grades — 계약 adminListGrades(등급 · 이용 권한 · 거래처 수)
// POST /api/admin/grades — 계약 createGrade. Idempotency-Key 필수 · 422 칸
export async function GET() {
  return respond(listGrades(await sessionCookie()))
}

export async function POST(req: Request) {
  const [cookie, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(createGrade(cookie, body, req.headers.get("Idempotency-Key")))
}
