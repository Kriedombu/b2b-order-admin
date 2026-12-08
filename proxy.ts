// 경로 보호 — Next 16 proxy(옛 middleware · node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md).
// 낙관 검사만 한다(문서 guides/authentication 「Optimistic checks with Proxy」): 세션 쿠키가 **있는지**만 보고 값은 풀지 않는다.
// 세션이 살아 있는지는 데이터 가까이에서 다시 본다 — (admin) 레이아웃의 getMe() · 목 API의 세션 확인(401).
//   - 세션 쿠키가 없으면 /login과 그에 필요한 것(로그인 · 로그아웃 API · /_next · 정적 파일 · 검토 모드의 /api/admin/review/*)을 뺀
//     모든 주소를 /login?from=<경로+쿼리>로 보낸다 — 로그인 전에는 쪽이 있는지조차 드러나지 않는다(없는 주소도 로그인으로)
//   - API(/api/*)는 보내지 않고 401 problem+json(API를 직접 불러도 막힌다 · 납품 조건 7-6)
//   - 쿠키가 있으면 지금 주소를 요청 머리글(PATH_HEADER)로 레이아웃에 건넨다 — 세션이 끝났을 때 레이아웃이 ?from=을 만든다
// from은 로그인 쪽이 같은 출처 경로만 받는다(lib/api/session.ts safeFrom — 문서 next-response 「?from=」 · backend-for-frontend 「같은 출처만」)
//
// 같은 출처 연결(W5 — 사용자 웹 proxy.ts 꼴): 백엔드 모드(lib/api/backend.ts API_BACKEND_URL)면 위 낙관 검사를 지난 /api/*를 백엔드로 넘긴다(공유 비밀 머리글).
//   next.config의 rewrites가 아니라 Proxy인 까닭: rewrites는 요청 머리글을 더하지 못한다. Proxy는 파일 라우트(app/api 목) 앞에서 돌고, 넘기는 법은 fetch로 받아 그대로 돌려주기(toBackend — rewrite는 응답에 백엔드 주소를 드러낸다)
//   (문서 proxy.md 「NextResponse」 · 「Execution order」). 쿠키는 그대로 간다(요청 Cookie · 백엔드 응답 Set-Cookie). 목 모드면 넘기지 않는다(W1 그대로)
//   넘기는 것은 어드민 연산 /api/admin/*뿐(허용 목록 — 검수 7-6 · W6 지적 A-W01): 같은 백엔드의 거래처 연산(/api/products · /api/auth/login …) ·
//     사용자 웹 시험 약속(/api/review/* — DB 비우기)은 쿠키가 있어도 없는 주소처럼 404. 쿠키가 없으면 다른 주소와 같이 401(낙관 검사가 먼저)
//   일반 빌드(검토 모드 꺼짐)는 어드민 검토 API(/api/admin/review/*)도 넘기지 않고 404 — 백엔드가 검토 모드로 잘못 떠도 목 리셋(DB 비우기)이 열리지 않게
//   경로에 퍼센트 인코딩(%)이 있으면 넘기지 않고 404 — 백엔드와 같은 글로 판정(인코딩으로 막이를 비키지 못하게 · AR-01)
import { NextResponse, type NextRequest } from "next/server"

import { REVIEW_MODE } from "@/components/review/mode"
import { BACKEND_URL, withSecret } from "@/lib/api/backend"
import { newNonce, pageCsp } from "@/lib/csp"
import {
  INVITE_PATH,
  LOGIN_PATH,
  loginHref,
  PATH_HEADER,
  SESSION_COOKIE,
} from "@/lib/api/session"

const ADMIN_API = "/api/admin/"
const REVIEW_API = "/api/admin/review/"

/** 세션 없이 들이는 주소 — 로그인 · 초대 수락(1.3.0 — 초대 메일 링크의 쪽과 그 연산) */
function isPublic(path: string): boolean {
  if (path === LOGIN_PATH) return true
  if (path === "/api/admin/session") return true
  if (path === INVITE_PATH || path === "/api/admin/invites/accept") return true
  if (REVIEW_MODE && path.startsWith(REVIEW_API)) return true
  return false
}

const isApi = (path: string) => path === "/api" || path.startsWith("/api/")

/** 홉 사이 머리글 — 다음 연결로 옮기지 않는다(RFC 9110 7.6.1) · Host는 fetch가 대상 주소로 붙인다(사용자 웹 proxy.ts와 같은 목록) */
const HOP = [
  "connection",
  "keep-alive",
  "proxy-connection",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "host",
]

/** 백엔드 모드 — 같은 경로 · 쿼리로 백엔드에 넘긴다(요청 머리글 그대로 + 공유 비밀).
 *  NextResponse.rewrite가 아니라 fetch로 받아 그대로 돌려준다(사용자 웹 W8 D18과 같은 꼴 · 데모 전환 2026-11-17): rewrite는 외부 주소로 넘길 때
 *  응답에 x-middleware-rewrite(백엔드 주소 그대로)를 붙이고 끌 설정이 없다(node_modules/next/dist/server/lib/router-utils/resolve-routes.js:468-471 ·
 *  scripts/check-proxy.mjs가 잰다). Proxy는 응답을 바로 돌려줄 수 있다(문서 proxy.md 「Producing a response」).
 *  옛 rewrite와 같게: Host는 백엔드 · x-forwarded-host · 요청 머리글 · 본문(스트림) 그대로 · 30초 끊음 · 백엔드 응답의 상태 · 머리글(Set-Cookie 여러 줄 ·
 *  content-type — problem+json) · 본문 그대로. 홉 머리글과 content-encoding · content-length는 여기서 뺀다 — fetch(undici)가 압축을 풀어 둔 본문이라
 *  두 머리글이 남으면 본문과 맞지 않는다(아래 return 앞 · Vercel 데모 실측 2026-11-17) */
async function toBackend(req: NextRequest): Promise<Response> {
  const target = new URL(
    req.nextUrl.pathname + req.nextUrl.search,
    `${BACKEND_URL}/`
  )
  const headers = withSecret(new Headers(req.headers))
  for (const h of HOP) headers.delete(h)
  if (!headers.has("x-forwarded-host"))
    headers.set("x-forwarded-host", req.headers.get("host") ?? "")
  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  try {
    const res = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // @ts-expect-error — Node fetch(undici)는 스트림 본문에 duplex: "half"를 요구한다(DOM 타입에 없다)
      duplex: hasBody ? "half" : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(30_000)]),
    })
    // fetch(undici)는 압축을 풀어 본문을 준다 — content-encoding · content-length를 그대로 두면 브라우저가 날 본문을 다시 풀다 실패한다
    // (Vercel 데모 실측 2026-11-17: 백엔드 응답이 br인데 본문은 날 JSON · 로컬 next start는 Next가 걸러 줘 드러나지 않았다 — pnpm check:proxy 압축 줄이 잰다)
    const out = new Headers(res.headers)
    for (const h of [...HOP, "content-encoding", "content-length"])
      out.delete(h)
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: out,
    })
  } catch {
    // 백엔드에 닿지 못함 · 30초 넘김 — 주소 · 오류 글은 싣지 않는다(사용자 웹과 같은 답)
    return Response.json(
      { type: "about:blank", title: "Bad Gateway", status: 502 },
      { status: 502, headers: { "content-type": "application/problem+json" } }
    )
  }
}

/** 쪽(문서) 응답 — 요청마다 nonce를 싣는다(lib/csp.ts · W8 D24). Next는 요청 머리글 CSP에서 nonce를 읽어 제 스크립트에 붙인다 */
async function page(req: NextRequest, extra?: (h: Headers) => void) {
  const csp = await pageCsp(newNonce())
  const headers = new Headers(req.headers)
  headers.set("content-security-policy", csp)
  extra?.(headers)
  const res = NextResponse.next({ request: { headers } })
  res.headers.set("content-security-policy", csp)
  return res
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  const api = isApi(pathname)
  if (isPublic(pathname))
    return api
      ? BACKEND_URL
        ? toBackend(req)
        : NextResponse.next()
      : page(req)

  if (!req.cookies.get(SESSION_COOKIE)?.value) {
    if (api)
      return Response.json(
        {
          type: "/problems/unauthorized",
          title: "로그인이 필요합니다",
          status: 401,
          code: "UNAUTHORIZED",
          detail:
            "로그인하지 않았거나 로그인이 끝났습니다. 다시 로그인해 주세요.",
        },
        {
          status: 401,
          headers: {
            "content-type": "application/problem+json",
            "cache-control": "no-store",
          },
        }
      )
    return NextResponse.redirect(new URL(loginHref(pathname + search), req.url))
  }

  // 퍼센트 인코딩이 든 API 경로는 없는 주소처럼 404(두 모드 같은 답) — 백엔드는 %를 풀어 라우트를 고르므로 「/api/admin/%72eview/…」가
  // 아래 막이를 비켜 검토 API에 닿았다(W6 재검토 AR-01 실측 · 백엔드 R-02와 같은 규칙 — 어드민 연산 경로에는 %가 들어갈 일이 없다)
  if (api && pathname.includes("%")) return new Response(null, { status: 404 })

  if (api && BACKEND_URL) {
    if (
      !pathname.startsWith(ADMIN_API) ||
      (!REVIEW_MODE && pathname.startsWith(REVIEW_API))
    )
      return new Response(null, { status: 404 })
    return toBackend(req)
  }

  if (api) return NextResponse.next()
  return page(req, (h) => h.set(PATH_HEADER, pathname + search))
}

export const config = {
  // 정적 파일 · Next 내부(_next — 빌드 조각 · 이미지 · 개발 서버 HMR · __nextjs 개발 도구)는 보지 않는다(문서 proxy.md 「Negative matching」)
  // .webmanifest(app/manifest.ts — W7 D08): 세션 없는 로그인 쪽이 부른다. 보면 /login으로 넘겨 manifest 자리에 로그인 HTML 200이 왔다
  matcher: [
    "/((?!_next/|__nextjs|favicon\\.ico$|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|xml|webmanifest|woff2?|css|js|map)$).*)",
  ],
}
