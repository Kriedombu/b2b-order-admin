// 같은 출처 연결 검사(proxy.ts toBackend — 사용자 웹 W8 D18과 같은 꼴 · 데모 전환 2026-11-17) — 가짜 백엔드(이 프로세스의 작은 HTTP 서버)를
// API_BACKEND_URL로 주고 일반 빌드(next start)를 띄워 잰다(사용자 웹 scripts/check-proxy.mjs 꼴)
//   1. 넘긴 응답의 머리글에 백엔드 주소가 드러나지 않는다(x-middleware-rewrite 없음 · 어떤 머리글 이름 · 값에도 백엔드 호스트:포트 없음)
//   2. 백엔드 응답 그대로 — 상태 · content-type(problem+json 포함) · 본문 · Set-Cookie 여러 줄 · 백엔드 머리글
//   3. 요청 그대로 — 방법(GET · POST · PATCH · DELETE) · 질의 · Cookie · Idempotency-Key · x-forwarded-proto · Host는 백엔드 · x-forwarded-host ·
//      공유 비밀은 서버 값(브라우저가 보낸 같은 이름 머리글은 바뀜)
//   4. 본문 상한 — 사진 두 장(2MB × 2 + 여유 · 1.14.0) · 등록증 교체(4MB) · 공급가 CSV(4MB) · 11MB(proxyClientMaxBodySize 20mb)가 끝까지 닿는다(sha256 같음)
//   5. 백엔드에 닿지 못하면 502 problem+json(주소 · 오류 글 없음)
//   6. 넘긴 응답의 압축 머리글(Vercel 데모 실측: 백엔드 br 응답에 content-encoding이 남아 브라우저가 이미 풀린 본문을 다시 풀다 실패) —
//      next start는 Proxy 응답의 content-encoding · content-length를 스스로 걸러 서버 경유로는 드러나지 않는다(사용자 웹 check-proxy 3 실측).
//      그래서 proxy()를 함수째로 불러(scripts/lib/alias-hooks.mjs) 돌려준 Response를 본다: 백엔드가 gzip · br로 보낸 답에
//      content-encoding · content-length가 남지 않고 본문은 풀린 JSON(사용자 웹 scripts/check-proxy.mjs 3과 같은 꼴)
// 사용: pnpm build 뒤 `pnpm check:proxy`(게이트 안 — check:headers 다음). 판정은 종료 코드
import { createHash, randomBytes } from "node:crypto"
import { once } from "node:events"
import { createServer, request } from "node:http"
import { register } from "node:module"
import { brotliCompressSync, gzipSync } from "node:zlib"

import { startServer } from "./lib/server.mjs"

const failures = []
const fail = (m) => failures.push(m)

// 가짜 백엔드 — 받은 요청을 적고, 경로마다 정한 답을 준다
const seen = []
const backend = createServer((req, res) => {
  const chunks = []
  req.on("data", (c) => chunks.push(c))
  req.on("end", () => {
    const body = Buffer.concat(chunks)
    seen.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      size: body.length,
      sha: createHash("sha256").update(body).digest("hex"),
    })
    // 압축 답(gzip · br) — 길이(content-length)도 압축된 길이로 싣는다(6이 content-length가 남는지도 본다)
    const packed = req.url.startsWith("/api/admin/br")
      ? [
          "br",
          brotliCompressSync(
            JSON.stringify({ br: true, pad: "가".repeat(2000) })
          ),
        ]
      : req.url.startsWith("/api/admin/gz")
        ? [
            "gzip",
            gzipSync(JSON.stringify({ gz: true, pad: "가".repeat(2000) })),
          ]
        : null
    if (packed) {
      res
        .writeHead(200, {
          "content-type": "application/json",
          "content-encoding": packed[0],
          "content-length": String(packed[1].length),
        })
        .end(packed[1])
      return
    }
    if (req.url.startsWith("/api/admin/problem")) {
      res.writeHead(409, { "content-type": "application/problem+json" }).end(
        JSON.stringify({
          type: "/problems/conflict",
          title: "충돌",
          status: 409,
          code: "CONFLICT",
        })
      )
      return
    }
    res.setHeader("set-cookie", [
      "admin_session=a1; Path=/; HttpOnly; SameSite=Lax",
      "b=2; Path=/",
    ])
    res
      .writeHead(200, {
        "content-type": "application/json",
        "x-backend-mark": "1",
      })
      .end(JSON.stringify({ backend: true, url: req.url, size: body.length }))
  })
})
backend.listen(0, "127.0.0.1")
await once(backend, "listening")
const hostPort = `127.0.0.1:${backend.address().port}`
const SECRET = randomBytes(24).toString("hex")

/** 원시 요청 — 응답 { status, rawHeaders, headers, body } */
function raw(base, path, { method = "GET", headers = {}, body } = {}) {
  const u = new URL(base)
  return new Promise((resolve, reject) => {
    const req = request(
      { host: u.hostname, port: u.port, method, path, headers },
      (res) => {
        const chunks = []
        res.on("data", (c) => chunks.push(c))
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            rawHeaders: res.rawHeaders,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          })
        )
      }
    )
    req.on("error", reject)
    req.setTimeout(30_000, () => req.destroy(new Error("30초 넘김")))
    if (body) req.end(body)
    else req.end()
  })
}

/** 머리글 이름 · 값 어디에도 백엔드 주소가 없어야 한다 */
function noLeak(label, res) {
  if ("x-middleware-rewrite" in res.headers)
    fail(
      `${label}: x-middleware-rewrite 「${res.headers["x-middleware-rewrite"]}」 — 백엔드 주소가 브라우저에 보인다`
    )
  for (let i = 0; i < res.rawHeaders.length; i += 2) {
    const [k, v] = [res.rawHeaders[i], res.rawHeaders[i + 1]]
    if (k.includes(hostPort) || v.includes(hostPort))
      fail(`${label}: 머리글 ${k}: ${v} — 백엔드 주소 ${hostPort}가 보인다`)
  }
}

const last = (path) => seen.filter((s) => s.url.split("?")[0] === path).at(-1)
const COOKIE = "admin_session=s1"
let checked = 0
const server = await startServer("proxy", {
  start: true,
  env: { API_BACKEND_URL: `http://${hostPort}`, INTERNAL_SECRET: SECRET },
})
try {
  // 1 · 2 · 3 — GET
  {
    const res = await raw(
      server.base,
      "/api/admin/products?q=%EB%B0%95&page=2",
      {
        headers: {
          cookie: COOKIE,
          "x-forwarded-proto": "https",
          "x-internal-secret": "from-browser",
          "user-agent": "check-proxy",
        },
      }
    )
    noLeak("GET /api/admin/products", res)
    if (res.status !== 200 || !res.body.includes('"backend":true'))
      fail(`GET: ${res.status} ${res.body.slice(0, 120)} — 백엔드 답이 아니다`)
    const cookies = res.rawHeaders.filter(
      (_, i) => i % 2 === 0 && res.rawHeaders[i].toLowerCase() === "set-cookie"
    ).length
    if (cookies !== 2) fail(`GET: Set-Cookie ${cookies}개(기대 2)`)
    if (res.headers["x-backend-mark"] !== "1")
      fail("GET: 백엔드 응답 머리글(x-backend-mark)이 오지 않았다")
    if (!String(res.headers["content-type"]).startsWith("application/json"))
      fail(`GET: content-type ${res.headers["content-type"]}`)
    const got = last("/api/admin/products")
    if (!got) fail("GET: 백엔드에 닿지 않았다")
    else {
      if (got.url !== "/api/admin/products?q=%EB%B0%95&page=2")
        fail(`GET: 백엔드가 받은 주소 ${got.url}(질의가 바뀜)`)
      if (got.headers.cookie !== COOKIE)
        fail(`GET: Cookie ${got.headers.cookie}`)
      if (got.headers["x-internal-secret"] !== SECRET)
        fail(
          `GET: 공유 비밀이 ${got.headers["x-internal-secret"] === "from-browser" ? "브라우저 값 그대로" : "없음"}(기대 서버 값)`
        )
      if (!String(got.headers["x-forwarded-proto"] ?? "").startsWith("https"))
        fail(`GET: x-forwarded-proto ${got.headers["x-forwarded-proto"]}`)
      if (got.headers.host !== hostPort)
        fail(`GET: Host ${got.headers.host}(기대 ${hostPort})`)
      if (!got.headers["x-forwarded-host"]) fail("GET: x-forwarded-host 없음")
      if (got.headers["user-agent"] !== "check-proxy")
        fail(`GET: user-agent ${got.headers["user-agent"]}`)
    }
    checked++
  }
  // 2 — problem+json · 상태 그대로
  {
    const res = await raw(server.base, "/api/admin/problem", {
      headers: { cookie: COOKIE },
    })
    noLeak("GET /api/admin/problem", res)
    if (
      res.status !== 409 ||
      !String(res.headers["content-type"]).startsWith(
        "application/problem+json"
      ) ||
      !res.body.includes('"code":"CONFLICT"')
    )
      fail(
        `problem: ${res.status} ${res.headers["content-type"]} ${res.body.slice(0, 80)}(기대 409 problem+json 그대로)`
      )
    checked++
  }
  // 3 — 방법 · Idempotency-Key · 본문(JSON)
  for (const method of ["POST", "PATCH", "DELETE"]) {
    const body = method === "DELETE" ? undefined : JSON.stringify({ a: 1 })
    const res = await raw(server.base, "/api/admin/staff/U-1002", {
      method,
      headers: {
        cookie: COOKIE,
        "idempotency-key": `k-${method}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body,
    })
    noLeak(`${method} /api/admin/staff/U-1002`, res)
    const got = last("/api/admin/staff/U-1002")
    if (
      res.status !== 200 ||
      !got ||
      got.method !== method ||
      got.headers["idempotency-key"] !== `k-${method}` ||
      (body && got.size !== Buffer.byteLength(body))
    )
      fail(
        `${method}: ${res.status} · 백엔드가 받은 ${got ? `${got.method} ${got.size}바이트 · 키 ${got.headers["idempotency-key"]}` : "없음"}`
      )
    checked++
  }
  // 4 — 본문 상한(끝까지 · 바이트 그대로)
  for (const [label, path, bytes] of [
    [
      "사진 두 장(2MB × 2 + 여유 — 1.14.0)",
      "/api/admin/products/bx-0101/images",
      2 * 2 * 1024 * 1024 + 64 * 1024,
    ],
    [
      "등록증 교체(4MB)",
      "/api/admin/accounts/acc-hanbit/biz-cert",
      4 * 1024 * 1024 + 32 * 1024,
    ],
    [
      "공급가 CSV(4MB)",
      "/api/admin/excel/prices/preview",
      4 * 1024 * 1024 + 32 * 1024,
    ],
    [
      "11MB(proxyClientMaxBodySize 20mb)",
      "/api/admin/products/bx-0102/images",
      11 * 1024 * 1024,
    ],
  ]) {
    const big = randomBytes(bytes)
    const t0 = Date.now()
    try {
      const res = await raw(server.base, path, {
        method: "POST",
        headers: {
          cookie: COOKIE,
          "content-type": "application/octet-stream",
          "content-length": String(big.length),
        },
        body: big,
      })
      noLeak(`POST ${path}`, res)
      const got = last(path)
      const sha = createHash("sha256").update(big).digest("hex")
      if (res.status !== 200 || !got || got.sha !== sha)
        fail(
          `${label}: ${res.status} · 백엔드가 받은 ${got ? `${got.size}바이트` : "없음"}(기대 ${big.length}바이트 그대로 · ${Date.now() - t0}ms)`
        )
    } catch (e) {
      fail(`${label}: ${e.message} — 끝까지 닿지 않았다`)
    }
    checked++
  }
  // 6 — 넘긴 응답의 압축 머리글(proxy()를 함수째로 — 백엔드 주소 · 공유 비밀은 이 프로세스 env로)
  {
    process.env.API_BACKEND_URL = `http://${hostPort}`
    process.env.INTERNAL_SECRET = SECRET
    register("./lib/alias-hooks.mjs", import.meta.url)
    const { proxy } = await import("../proxy.ts")
    const { NextRequest } = await import("next/server")
    for (const [path, key] of [
      ["/api/admin/gz", "gz"],
      ["/api/admin/br", "br"],
    ]) {
      const res = await proxy(
        new NextRequest(`http://localhost${path}`, {
          headers: { "accept-encoding": "gzip, deflate, br", cookie: COOKIE },
        })
      )
      const enc = res.headers.get("content-encoding")
      const len = res.headers.get("content-length")
      const text = await res.text()
      let ok = false
      try {
        ok = JSON.parse(text)[key] === true
      } catch {
        ok = false
      }
      if (!last(path))
        fail(`proxy() ${path}: 백엔드에 닿지 않았다(${res.status})`)
      else if (enc || len || !ok)
        fail(
          `proxy() ${path}(백엔드 ${key === "gz" ? "gzip" : "br"}): 넘긴 응답에 content-encoding 「${enc ?? "없음"}」 · content-length 「${len ?? "없음"}」 · 풀린 본문 ${ok} — 압축 머리글은 빼고 풀린 본문만(Vercel은 걸러 주지 않는다)`
        )
      checked++
    }
  }
  // 5 — 백엔드에 닿지 못함 → 502 problem+json(주소 없음)
  {
    backend.closeAllConnections()
    await new Promise((r) => backend.close(r))
    const res = await raw(server.base, "/api/admin/products", {
      headers: { cookie: COOKIE },
    })
    noLeak("백엔드 꺼짐", res)
    if (
      res.status !== 502 ||
      !String(res.headers["content-type"]).startsWith(
        "application/problem+json"
      ) ||
      res.body.includes(hostPort)
    )
      fail(
        `백엔드 꺼짐: ${res.status} ${res.headers["content-type"]} ${res.body.slice(0, 80)}(기대 502 problem+json · 주소 없음)`
      )
    checked++
  }
} finally {
  await server.stop()
  backend.closeAllConnections?.()
  backend.close()
}

if (failures.length) {
  console.error(
    `같은 출처 연결 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `같은 출처 연결 검사 통과 — ${checked}줄(백엔드 주소 머리글 0 · 응답 · 요청 그대로 · 본문 2MB × 2 · 4MB · 4MB · 11MB · 압축 머리글 빼기 gzip · br · 백엔드 꺼짐 502)`
)
