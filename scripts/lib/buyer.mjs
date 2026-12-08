// 거래처 쪽 동작(사용자 웹 연산)을 게이트 줄 안에서 만든다 — 1.11.0 · 가 「같은 품목으로 다시 요청」(requoteQuote).
//   목 판: 검토 모드 목 도구 POST /api/admin/review/requote(계약 밖 — app/api/admin/review/requote)
//   백엔드 판: 백엔드에 직접 — 거래처 시험 로그인(testLogin · /api/review/login) + POST /api/quotes/{id}/requote
//     Next 경유(API_BACKEND_URL — 공유 비밀 머리글) · 백엔드 직접(FLOW_BASE — 판정 표 --direct · 공유 비밀 없음)
//   어드민 Next(proxy.ts)는 거래처 연산을 넘기지 않는다(허용 목록 /api/admin/*) — 그래서 백엔드 판은 백엔드 주소로 바로
/** base = 게이트가 띄운 주소(목 판 · 판정 표 직접이면 백엔드). 돌려줌 { status, body } */
export async function buyerRequote(base, quoteId, memo = null) {
  const backend =
    process.env.FLOW_BASE?.trim() || process.env.API_BACKEND_URL?.trim()
  if (!backend) {
    const r = await fetch(base + "/api/admin/review/requote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quoteId, memo }),
    })
    return { status: r.status, body: await r.json().catch(() => null) }
  }
  const be = backend.replace(/\/+$/, "")
  const h = { "content-type": "application/json" }
  if (process.env.INTERNAL_SECRET && !process.env.FLOW_BASE?.trim())
    h["x-internal-secret"] = process.env.INTERNAL_SECRET
  const lg = await fetch(be + "/api/review/login", {
    method: "POST",
    headers: h,
    body: JSON.stringify({ userId: "acc-hanbit" }),
  })
  if (lg.status !== 204)
    return { status: lg.status, body: { detail: "거래처 시험 로그인 실패" } }
  const shop = lg.headers.getSetCookie()[0]?.split(";")[0] ?? ""
  const r = await fetch(
    be + `/api/quotes/${encodeURIComponent(quoteId)}/requote`,
    {
      method: "POST",
      headers: {
        ...h,
        cookie: shop,
        "idempotency-key": `gate-requote-${quoteId}-${Date.now()}`,
      },
      body: JSON.stringify({ memo }),
    }
  )
  return { status: r.status, body: await r.json().catch(() => null) }
}
