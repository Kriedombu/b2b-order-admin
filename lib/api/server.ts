// 서버 화면이 부르는 조회 — 계약(contract/openapi.yaml)의 연산 이름 · 응답 모양 그대로(타입은 schema.d.ts에서). 사용자 웹 lib/api/server.ts 꼴
// 목 모드는 같은 프로세스의 목을 바로 부른다 — 서버 컴포넌트는 자기 Route Handler를 HTTP로 거치지 않고 원천에서 가져온다
// (Next 문서 guides/backend-for-frontend 「Server Components」). 세션 쿠키를 읽어 목에 넘긴다.
// 백엔드 모드(W5 — lib/api/backend.ts의 API_BACKEND_URL)는 call이 fetch(백엔드 주소 + /api + 계약 경로, 쿠키 admin_session만 + 공유 비밀 머리글 x-internal-secret)로 간다 — 부르는 쪽 화면은 그대로다.
//   쿠키를 admin_session만 넘기는 까닭: 같은 브라우저의 거래처 쿠키(session)로 어드민 연산이 열리면 안 된다(검수 7-6 — 백엔드도 admin_session만 읽는다)
// 그때 응답은 브라우저 명령과 같은 규칙으로 읽는다: lib/api/client.ts의 interpret(2xx는 JSON만 성공 · problem은 Content-Type까지)
// Next 데이터 캐시(fetch 캐시 옵션 · unstable_cache · "use cache")는 쓰지 않는다
//
// 이 파일은 플랫폼(세션 · 관리자 계정 · 감사 기록)만 — 업무 조회(거래처 · 상품 · 주문 …)는 lib/api/server-biz.ts.
// 둘로 나눈 까닭: (admin) 레이아웃의 세션 확인 · 계정 · 감사 기록 쪽은 업무 계약과 무관하게 돌아야 한다
// review는 검토 상태(?state=) — 계약 밖 값이다(검토 모드가 아니면 버린다). 목 모드는 목 인자로 · 백엔드 모드는 머리글 x-review-state로(백엔드도 검토 모드에서만 목과 같게 흉내 — 백엔드 권고 B-44)
import "server-only"

import { cookies } from "next/headers"

import {
  REVIEW_DELAY_COOKIE,
  REVIEW_MODE,
  REVIEW_STATE_HEADER,
} from "@/components/review/mode"
import { BACKEND_URL, withSecret } from "@/lib/api/backend"
import { NETWORK_PROBLEM, interpret } from "@/lib/api/client"
import { SESSION_COOKIE } from "@/lib/api/session"
import * as platform from "@/lib/mock/admins"
import { sessionCookie, type MockResponse } from "@/lib/mock/http"
import { sentMails } from "@/lib/mock/mails"
import * as session from "@/lib/mock/session"

import type {
  AdminQuery,
  ApiResult,
  AuditQuery,
  OkBody,
  Problem,
  TestMail,
} from "./types"

/** 계약 경로(쿼리 포함 — /api 앞 없이) — 값이 없는 칸은 뺀다 */
export function pathOf(path: string, query?: object): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === null || v === "") continue
    for (const one of Array.isArray(v) ? v : [v]) q.append(k, String(one))
  }
  const s = q.toString()
  return s ? `${path}?${s}` : path
}

/** 백엔드 모드 — 백엔드 GET(쿠키 admin_session만 전달 · 공유 비밀 · 검토 상태 머리글). 캐시 없음(App Router 보수적 규칙) */
async function backend<T, P extends Problem>(
  path: string,
  review?: string | null
): Promise<ApiResult<T, P>> {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value
  const headers = withSecret(new Headers({ accept: "application/json" }))
  if (cookie)
    headers.set("cookie", `${SESSION_COOKIE}=${encodeURIComponent(cookie)}`)
  if (REVIEW_MODE && review) headers.set(REVIEW_STATE_HEADER, review)
  try {
    const res = await fetch(`${BACKEND_URL}/api${path}`, {
      headers,
      cache: "no-store",
    })
    return interpret<T, P>(
      res.status,
      res.headers.get("content-type"),
      await res.text()
    ) as ApiResult<T, P>
  } catch {
    // 백엔드에 닿지 못함 · 응답 읽기 끊김 — 브라우저 명령과 같은 연결 끊김(status 0 · 다시 시도할 수 있다)
    return { ok: false, status: 0, problem: NETWORK_PROBLEM } as ApiResult<T, P>
  }
}

/** 검토 모드에서만 — 늦춤 쿠키(REVIEW_DELAY_COOKIE)만큼 기다린다(화면 이동 중 기다림 표시를 게이트가 보려고 · 최대 5초) */
async function reviewDelay() {
  const ms = Number((await cookies()).get(REVIEW_DELAY_COOKIE)?.value)
  if (ms > 0) await new Promise((r) => setTimeout(r, Math.min(ms, 5000)))
}

/** 조회 하나 — 목 모드는 목 함수에 세션 쿠키 값을 넘기고, 백엔드 모드는 계약 경로(path)를 부른다(run은 부르지 않는다) */
export async function call<T, P extends Problem>(
  run: (cookie: string | undefined) => MockResponse<T, P>,
  path: string,
  review?: string | null
): Promise<ApiResult<T, P>> {
  if (REVIEW_MODE) await reviewDelay()
  if (BACKEND_URL) return backend<T, P>(path, review)
  const r = run(await sessionCookie())
  return r.ok
    ? { ok: true, status: r.status, data: r.body }
    : { ok: false, status: r.status, problem: r.body }
}

/** GET /admin/me — 로그인하지 않았거나 세션이 끝났으면 401 */
export function getMe(): Promise<ApiResult<OkBody<"adminGetMe">>> {
  return call((c) => session.getMe(c), "/admin/me")
}

/** 검토 막대(로그인 쪽)에 보일 견본 계정 안내 — 계약 밖 · 검토 모드가 아니면 null. 목의 상수 글이다(상태를 읽지 않는다) —
 *  백엔드 모드도 같은 글: 백엔드 견본 계정 · 초대 첫 비밀번호가 목과 같다(백엔드 src/admin/seed.ts — 「어드민 목과 같다」) */
export async function reviewAccountNote(): Promise<string | null> {
  return session.reviewAccountNote()
}

/** GET /admin/staff — 최고 관리자만(아니면 403) */
export function listAdmins(
  query: AdminQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListStaff">>> {
  return call(
    (c) => platform.listAdmins(c, query, platform.platformState(review)),
    pathOf("/admin/staff", query),
    review
  )
}

/** GET /admin/staff/{id} — 없으면 404 */
export function getAdmin(
  id: string,
  review?: string | null
): Promise<ApiResult<OkBody<"adminGetStaff">>> {
  return call(
    (c) => platform.getAdmin(c, id, platform.platformState(review)),
    `/admin/staff/${encodeURIComponent(id)}`,
    review
  )
}

/** GET /admin/audit — 최근 것부터 · 최고 관리자만 */
export function listAudit(
  query: AuditQuery,
  review?: string | null
): Promise<ApiResult<OkBody<"adminListAudit">>> {
  return call(
    (c) => platform.listAudit(c, query, platform.platformState(review)),
    pathOf("/admin/audit", query),
    review
  )
}

/** 검토 도구(계약 밖 화면 · 검토 모드에서만) — 그 이메일에 마지막으로 보낸 초대 링크(`/invite#token=…`). 사람이 W2 검토에서 메일 JSON을 열지 않게.
 *  시험 약속 adminTestListMails를 읽는다(목 모드는 목 메일함 · 백엔드 모드는 백엔드). 검토 모드가 아니거나 없으면 null */
export async function reviewInviteLink(email: string): Promise<string | null> {
  if (!REVIEW_MODE) return null
  let mails: TestMail[] = []
  if (BACKEND_URL) {
    const r = await backend<TestMail[], Problem>("/admin/review/mails")
    if (r.ok) mails = r.data
  } else mails = sentMails()
  const mail = mails.find(
    (m) => m.to === email && /\/invite#token=/.test(m.body)
  )
  return mail?.body.match(/\/invite#token=[\w-]+/)?.[0] ?? null
}
