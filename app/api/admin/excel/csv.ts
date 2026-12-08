// 엑셀(CSV) 내려받기 응답 — 성공이면 text/csv + 내려받기 이름, 실패면 목 응답 그대로(problem+json).
// 이름 = 이름-[거래처-][기간-]YYYY-MM-DD-HHmmss.csv(만든 한국 시각 — 계약 1.12.0 · 다 · 6차 #31 · 백엔드 src/admin/api.ts csvOf와 같다)
import type { MockResponse } from "@/lib/mock/http"
import { respond } from "@/lib/mock/http"

/** 만든 한국 시각 YYYY-MM-DD-HHmmss(백엔드 src/admin/csv.ts kstStamp와 같다) */
export const kstStamp = (ms: number): string => {
  const s = new Date(ms + 9 * 3_600_000).toISOString()
  return `${s.slice(0, 10)}-${s.slice(11, 13)}${s.slice(14, 16)}${s.slice(17, 19)}`
}

export function csvResponse(r: MockResponse<string>, name: string): Response {
  if (!r.ok) return respond(r)
  const parts = [name, r.fileParty, r.fileTag, kstStamp(Date.now())]
  const file = `${parts.filter(Boolean).join("-")}.csv`
  return new Response(r.body, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${encodeURIComponent(file)}"; filename*=UTF-8''${encodeURIComponent(file)}`,
      "cache-control": "no-store",
    },
  })
}
