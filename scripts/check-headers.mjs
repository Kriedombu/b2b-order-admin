// 응답 머리글 검사 — next.config.ts의 headers() · poweredByHeader · experimental.mcpServer가 실제 응답에 걸렸는가(사용자 웹 scripts/check-headers.mjs 꼴)
//   1. 일반 빌드(next start): 문서(로그인 · 셸 안 주소 — 세션 없이 경로 보호 proxy.ts의 넘김 · 가짜 쿠키로 레이아웃의 넘김) · 404 문서 ·
//      Route Handler(로그인 API 400 · 나 API 401) · 경로 보호가 막은 API(401) · 정적 파일(로그인 쪽이 부르는 /_next/static 스크립트 하나) ·
//      없는 정적 파일(파비콘 — 이 레포에는 없다)마다 보안 머리글 넷 + HSTS · X-Robots-Tag가 아래 값 그대로 · X-Powered-By 없음
//   2. 개발 서버(next dev · 빈 포트): Origin 없는 POST /_next/mcp(tools/list) → 404 — 켜져 있으면 200 · text/event-stream(Next 16.3.8 실측 — 사용자 웹)
//      · 사업자등록증 파일 응답(시험 로그인 → 첫 가입 신청의 biz-cert)의 CSP가 잠금 값 그대로(W5 — 백엔드 모드에서는 Proxy가 넘긴 백엔드 응답의
//        같은 이름 머리글이 next.config 값을 이긴다 · 실측 2026-10-25. 그래서 두 모드 모두 응답 그대로를 잰다)
//   3. 일반 빌드 · Proxy 본문(W7 실측 — 배포에서 사진 본문 11MB가 500 · 약 31초): 본문을 끝까지 읽는 받는 쪽을 API_BACKEND_URL로 두고 11MB를 보내 다 닿는가.
//      experimental.proxyClientMaxBodySize가 기본 10MB면 Next가 본문을 자르고 Content-Length는 그대로 넘겨 받는 쪽이 나머지를 기다리며 매달린다.
//      실제 백엔드는 머리글만 보고 먼저 409를 내서 로컬에서는 드러나지 않는다 — 그래서 끝까지 읽는 쪽으로 잰다
//   + W7 D08: 로그인 쪽 HTML의 <link rel="manifest"> · <link rel="apple-touch-icon"> → 세션 없이 200 · application/manifest+json(name · icons) · image/png · /manifest.webmanifest 바로도 200(넘김 아님)
//   + W8 D24: 쪽 CSP nonce 꼴 · 요청마다 다른 nonce · 쪽 <script>의 nonce · Permissions-Policy
//   + HSTS 1년(Preload · includeSubDomains 없음) · X-Robots-Tag noindex(운영에도 — W7). 머리글 값을 바꾸면 아래 표도 같이 바꾼다
// 사용: pnpm build 뒤 `pnpm check:headers`(다른 폴더로 빌드했으면 같은 NEXT_DIST_DIR — 머리글은 일반 · 검토 빌드에 같다)
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import path from "node:path"

import { sessionCookie } from "./lib/login.mjs"
import { root, startServer } from "./lib/server.mjs"

// CSP: API · 정적 파일 · 넘김은 아래 네 줄 그대로(next.config.ts) · 쪽(문서 200)은 proxy.ts가 덮은 nonce 꼴(lib/csp.ts — W8 D24):
//   default-src 'self' · script-src에 요청마다 다른 nonce + 'strict-dynamic' + 첫 화면 스크립트 해시(unsafe-inline 없음) · 끝은 같은 네 줄.
//   쪽 HTML의 <script>는 모두 그 nonce(첫 화면 스크립트 하나만 해시로)
const CSP_BASE =
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
const PAGE_CSP =
  /^default-src 'self'; script-src 'self' 'nonce-([A-Za-z0-9+/=]+)' 'strict-dynamic' 'sha256-[A-Za-z0-9+/=]+'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https:[^;]*; font-src 'self' data:; connect-src 'self'[^;]*; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'$/
const EXPECTED = {
  "content-security-policy": CSP_BASE,
  "permissions-policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "x-robots-tag": "noindex",
}
// 거래처가 올린 파일(SVG 등 — 안의 스크립트)을 inline으로 여는 응답의 잠금 CSP(next.config.ts /api/admin/signups/:id/biz-cert)
const BIZ_CERT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox"
const SESSION_COOKIE = readFileSync(
  path.join(root, "lib/api/session.ts"),
  "utf8"
).match(/SESSION_COOKIE = "([^"]+)"/)?.[1]
const fake = `${SESSION_COOKIE}=headers-check`

const failures = []
const nonces = []
const look = (label, res, text = "") => {
  for (const [key, want] of Object.entries(EXPECTED)) {
    const got = res.headers.get(key)
    if (key === "content-security-policy") {
      const html =
        res.status === 200 &&
        (res.headers.get("content-type") ?? "").includes("text/html")
      const m = got?.match(PAGE_CSP)
      if (html && !m)
        failures.push(`${label}: 쪽 CSP가 nonce 꼴이 아니다 「${got}」`)
      else if (!html && got !== want && !m)
        failures.push(
          `${label}: CSP 「${got}」(기대 「${want}」 또는 nonce 꼴)`
        )
      if (html && m) {
        nonces.push(m[1])
        const tags = [...text.matchAll(/<script\b[^>]*>/g)].map((x) => x[0])
        const bare = tags.filter((t) => !t.includes(`nonce="${m[1]}"`))
        if (!tags.length || bare.length > 1)
          failures.push(
            `${label}: nonce 없는 <script> ${bare.length}개 / ${tags.length}개 — ${bare.slice(0, 2).join(" ")}`
          )
      }
      continue
    }
    if (got !== want)
      failures.push(
        `${label}: ${key} ${got === null ? "없음" : `「${got}」`}(기대 「${want}」)`
      )
  }
  const powered = res.headers.get("x-powered-by")
  if (powered !== null)
    failures.push(
      `${label}: X-Powered-By: ${powered} — 서버 이름을 흘린다(poweredByHeader: false)`
    )
}

// [이름, 경로, fetch 설정] — 상태 코드는 이름 옆에 적는다(무엇에 걸렸는지 보이게)
const REQUESTS = [
  ["문서 · 로그인 쪽", "/login", {}],
  ["문서 · 셸 안(세션 없이 — 경로 보호 넘김)", "/", {}],
  ["문서 · 셸 안(가짜 쿠키 — 레이아웃 넘김)", "/forbidden", { cookie: fake }],
  ["문서 · 없는 주소(404)", "/__headers-check-missing", { cookie: fake }],
  [
    "Route Handler · 로그인 API(빈 본문)",
    "/api/admin/session",
    { method: "POST", body: "{}" },
  ],
  ["Route Handler · 나 API(가짜 쿠키)", "/api/admin/me", { cookie: fake }],
  ["경로 보호 · API(세션 없이)", "/api/admin/me", {}],
  ["없는 정적 파일 · 파비콘", "/favicon.ico", {}],
]
// 초대 수락 쪽(1.3.0)은 Referrer-Policy만 no-referrer(next.config.ts) — 나머지 셋은 같은 값
const INVITE = { ...EXPECTED, "referrer-policy": "no-referrer" }

const seen = []
try {
  const server = await startServer("headers", { start: true })
  try {
    let asset = null
    const hit = async ([label, p, { cookie, method, body }]) => {
      const res = await fetch(server.base + p, {
        method,
        body,
        redirect: "manual",
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(body ? { "content-type": "application/json" } : {}),
        },
      })
      const text = await res.text()
      look(`${label} ${p} (${res.status})`, res, text)
      seen.push(`${p} ${res.status}`)
      return text
    }
    for (const r of REQUESTS) {
      const text = await hit(r)
      asset ??= text.match(/\/_next\/static\/[^"'\s?]+\.js/)?.[0] ?? null
    }
    // 요청마다 nonce가 달라야 한다(W8 D24 — 같으면 맞힐 수 있다)
    await hit(["문서 · 로그인 쪽(다시)", "/login", {}])
    if (nonces.length < 2 || new Set(nonces).size !== nonces.length)
      failures.push(`쪽 nonce ${nonces.length}개 중 겹침 — ${nonces.join(" ")}`)
    if (asset) await hit(["정적 파일", asset, {}])
    else
      failures.push("로그인 쪽 문서에서 /_next/static의 스크립트를 찾지 못했다")
    {
      const res = await fetch(server.base + "/invite", { redirect: "manual" })
      await res.arrayBuffer()
      seen.push(`/invite ${res.status}`)
      for (const [key, want] of Object.entries(INVITE)) {
        const got = res.headers.get(key)
        if (key === "content-security-policy") {
          if (!PAGE_CSP.test(got ?? ""))
            failures.push(
              `초대 수락 쪽 /invite: 쪽 CSP가 nonce 꼴이 아니다 「${got}」`
            )
          continue
        }
        if (got !== want)
          failures.push(
            `초대 수락 쪽 /invite (${res.status}): ${key} ${got === null ? "없음" : `「${got}」`}(기대 「${want}」)`
          )
      }
    }
    // W7 D08 — 홈 화면 아이콘 · 웹 앱 manifest(세션 없이 — 로그인 쪽이 부른다). 로그인 쪽 HTML의 링크 → 그 주소가 200 · 맞는 형식
    {
      const html = await (
        await fetch(server.base + "/login", { redirect: "manual" })
      ).text()
      const href = (rel) =>
        html
          .match(
            new RegExp(
              `<link[^>]*rel="${rel}"[^>]*href="([^"]+)"|<link[^>]*href="([^"]+)"[^>]*rel="${rel}"`
            )
          )
          ?.slice(1)
          .find(Boolean) ?? null
      for (const [rel, want, check] of [
        [
          "manifest",
          /^application\/manifest\+json/,
          (body) => {
            const m = JSON.parse(body.toString("utf8"))
            return m.name && m.icons?.length
              ? null
              : `name · icons 없음 ${JSON.stringify(m).slice(0, 120)}`
          },
        ],
        [
          "apple-touch-icon",
          /^image\/png/,
          (body) =>
            body.subarray(1, 4).toString() === "PNG"
              ? null
              : "PNG 파일이 아니다",
        ],
      ]) {
        const at = href(rel)
        if (!at) {
          failures.push(`로그인 쪽 HTML에 <link rel="${rel}">가 없다`)
          continue
        }
        const res = await fetch(new URL(at, server.base), {
          redirect: "manual",
        })
        const body = Buffer.from(await res.arrayBuffer())
        const type = res.headers.get("content-type") ?? ""
        seen.push(`${at} ${res.status}`)
        look(`${rel} ${at} (${res.status})`, res)
        if (res.status !== 200 || !want.test(type))
          failures.push(
            `${rel} ${at}: ${res.status} 「${type}」(기대 200 ${want})`
          )
        else {
          let bad
          try {
            bad = check(body)
          } catch (e) {
            bad = e.message
          }
          if (bad) failures.push(`${rel} ${at}: ${bad}`)
        }
      }
      // 링크 없이 바로 오는 주소도(브라우저 · 검사기가 관례로 부른다) — 로그인 쪽 HTML로 넘기지 않는다
      const direct = await fetch(server.base + "/manifest.webmanifest", {
        redirect: "manual",
      })
      await direct.arrayBuffer()
      if (direct.status !== 200)
        failures.push(
          `/manifest.webmanifest 바로: ${direct.status} 「${direct.headers.get("content-type")}」(기대 200)`
        )
    }
  } finally {
    await server.stop()
  }
} catch (e) {
  failures.push(`일반 빌드 실행 오류: ${e.message.split("\n")[0]}`)
}

// 3. Proxy가 본문을 자르지 않는가 — 받는 쪽은 끝까지 읽은 바이트 수를 돌려준다
const BODY_BYTES = 11 * 1024 * 1024
let bodyNote = "재지 못함"
{
  const sink = createServer((req, res) => {
    let got = 0
    req.on("data", (c) => (got += c.length))
    req.on("end", () => {
      res.writeHead(200, { "content-type": "application/json" })
      res.end(JSON.stringify({ got }))
    })
  })
  await new Promise((r) => sink.listen(0, "127.0.0.1", r))
  try {
    const server = await startServer("headers-body", {
      start: true,
      env: { API_BACKEND_URL: `http://127.0.0.1:${sink.address().port}` },
    })
    try {
      const t0 = Date.now()
      const res = await fetch(`${server.base}/api/admin/products/x/images`, {
        method: "POST",
        headers: { cookie: fake, "content-type": "application/octet-stream" },
        body: new Uint8Array(BODY_BYTES),
        signal: AbortSignal.timeout(15000),
      })
      const got = (await res.json().catch(() => null))?.got
      bodyNote = `${res.status} · ${got}바이트 · ${Date.now() - t0}ms`
      if (res.status !== 200 || got !== BODY_BYTES)
        failures.push(
          `Proxy 본문 11MB: ${bodyNote}(기대 200 · ${BODY_BYTES}바이트) — proxyClientMaxBodySize`
        )
    } catch (e) {
      failures.push(
        `Proxy 본문 11MB가 받는 쪽에 다 닿지 않고 매달렸다(${e.name}) — next.config.ts experimental.proxyClientMaxBodySize가 기본 10MB인가`
      )
    } finally {
      await server.stop()
    }
  } catch (e) {
    failures.push(`Proxy 본문 실행 오류: ${e.message.split("\n")[0]}`)
  } finally {
    sink.closeAllConnections()
    sink.close()
  }
}

let mcp = "재지 못함"
let bizCert = "재지 못함"
try {
  const dev = await startServer("headers-dev")
  try {
    const res = await fetch(`${dev.base}/_next/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    })
    const text = await res.text()
    const tools = new Set(
      [...text.matchAll(/"name":"([^"]+)"/g)].map((m) => m[1])
    ).size
    mcp = `${res.status}`
    if (res.status !== 404)
      failures.push(
        `개발 서버 POST /_next/mcp → ${res.status}(${res.headers.get("content-type")} · 도구 ${tools})(기대 404) — 개발 서버 MCP가 열려 있다(experimental.mcpServer: false)`
      )
    const cookie = await sessionCookie(dev.base)
    const list = await fetch(`${dev.base}/api/admin/signups`, {
      headers: { cookie },
    }).then((r) => r.json())
    const id = list.items?.[0]?.id
    if (!id) failures.push("가입 신청 목록이 비었다 — 등록증 응답을 재지 못함")
    else {
      const cert = await fetch(
        `${dev.base}/api/admin/signups/${encodeURIComponent(id)}/biz-cert`,
        { headers: { cookie } }
      )
      await cert.arrayBuffer()
      const csp = cert.headers.get("content-security-policy")
      bizCert = `${cert.status}`
      if (cert.status !== 200 || csp !== BIZ_CERT_CSP)
        failures.push(
          `사업자등록증 응답 /api/admin/signups/${id}/biz-cert (${cert.status}): content-security-policy ${csp === null ? "없음" : `「${csp}」`}(기대 「${BIZ_CERT_CSP}」) — 올린 파일의 스크립트 · 틀 안 열기를 잠그지 못한다`
        )
    }
  } finally {
    await dev.stop()
  }
} catch (e) {
  failures.push(`개발 서버 실행 오류: ${e.message.split("\n")[0]}`)
}

if (failures.length) {
  console.error(
    `응답 머리글 검사 실패 ${failures.length}건\n- ${failures.slice(0, 40).join("\n- ")}${failures.length > 40 ? `\n- … ${failures.length - 40}건 더` : ""}`
  )
  process.exit(1)
}
console.log(
  `응답 머리글 검사 통과 — 일반 빌드 ${seen.length}개 응답(${seen.join(" · ")})에 보안 머리글 넷 + HSTS · noindex · X-Powered-By 없음 · 개발 서버 POST /_next/mcp → ${mcp} · 사업자등록증 응답 ${bizCert} 잠금 CSP · Proxy 본문 11MB ${bodyNote}`
)
