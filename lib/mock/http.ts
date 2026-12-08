// 목 서버 공용 — 응답 모양(성공은 JSON, 실패는 RFC 9457 problem+json + code) · 세션 쿠키 · 검토 상태 머리글 · 명령 늦춤.
// 도메인과 무관하다(사용자 웹 lib/mock/http.ts 꼴). 목을 새로 짤 때도 그대로 쓴다
import { guardBackendMode } from "@/lib/mock/guard"
import { cookies } from "next/headers"

import { REVIEW_MODE, REVIEW_STATE_HEADER } from "@/components/review/mode"
import { SESSION_COOKIE } from "@/lib/api/session"
import type { Problem } from "@/lib/api/types"

/** 목 함수의 반환 — HTTP 응답과 같은 정보(상태 코드 + 본문 + 덧붙일 머리글) */
export type MockResponse<T, P extends Problem = Problem> =
  | {
      status: number
      ok: true
      body: T
      headers?: Record<string, string>
      /** 내려받기 파일 이름의 기간(6차 고침 24 · 백엔드 FileReply.fileTag와 같다) */
      fileTag?: string
      /** 내려받기 파일 이름의 거래처(1.12.0 · 다 — 공급가 양식 accountId · 백엔드 FileReply.fileParty와 같다) */
      fileParty?: string
    }
  | { status: number; ok: false; body: P; headers?: Record<string, string> }

// problem type — 상대 주소 /problems/<slug>(RFC 9457 §3.1.1 URI 참조 · 계약 Problem.type uri-reference — 사용자 웹 계약과 같다).
// 도메인이 없어 그 주소의 문서 페이지는 만들지 않는다
const PROBLEM_BASE = "/problems/"

export function ok<T>(body: T, status = 200): MockResponse<T, never> {
  return { status, ok: true, body }
}

/** 내려받기 파일 — 이름에 들 기간(fileTag) · 거래처(fileParty)가 있으면 단다(6차 고침 24 · 1.12.0 · 다) */
export function okFile(
  body: string,
  fileTag?: string,
  fileParty?: string
): MockResponse<string, never> {
  return {
    status: 200,
    ok: true,
    body,
    ...(fileTag ? { fileTag } : {}),
    ...(fileParty ? { fileParty } : {}),
  }
}

/** 실패 응답 — detail은 「이유 + 다음에 할 일」. slug는 code를 소문자 · 하이픈으로 */
export function problem<E extends object = object>(
  status: number,
  code: string,
  title: string,
  detail: string,
  extra?: E
) {
  return {
    status,
    ok: false as const,
    body: {
      type: PROBLEM_BASE + code.toLowerCase().replace(/_/g, "-"),
      title,
      status,
      code,
      detail,
      ...extra,
    },
  }
}

/** 목 결과 → Response. 204는 본문 없음 · 실패는 problem+json · 늘 no-store */
export function respond(
  r: MockResponse<unknown, Problem>,
  more?: Record<string, string>
): Response {
  guardBackendMode("respond")
  const headers = new Headers({ "cache-control": "no-store", ...r.headers })
  for (const [k, v] of Object.entries(more ?? {})) headers.append(k, v)
  if (r.status === 204) return new Response(null, { status: 204, headers })
  if (!r.ok) headers.set("content-type", "application/problem+json")
  return Response.json(r.body, { status: r.status, headers })
}

/** 요청의 세션 쿠키 값(없으면 undefined) — 누구인지는 목의 세션(lib/mock/session.ts)이 정한다 */
export async function sessionCookie(): Promise<string | undefined> {
  guardBackendMode("sessionCookie")
  return (await cookies()).get(SESSION_COOKIE)?.value
}

/** 검토 상태 머리글(X-Review-State) — 검토 모드에서만 읽는다(일반 빌드는 늘 없음) */
export function reviewOf(req: Request): string | undefined {
  if (!REVIEW_MODE) return undefined
  return req.headers.get(REVIEW_STATE_HEADER) ?? undefined
}

// ── 멱등(플랫폼 연산) ────────────────────────────────────────────────
// 견본 항목은 자기 표(lib/mock/store.ts)에 따로 기억한다 — 견본을 지워도 이 기억은 남는다

type Remembered = { fingerprint: string; status: number; body: unknown }
const gm = globalThis as unknown as {
  __adminMockRemembered?: Map<string, Remembered>
}
const remembered = () => {
  guardBackendMode("remembered")
  return (gm.__adminMockRemembered ??= new Map())
}

/** 멱등 기억을 비운다(목 리셋) */
export function resetRemembered() {
  remembered().clear()
}

/** 같은 키 · 같은 본문 → 처음 결과 그대로(두 번 눌러도 한 번 — 납품 조건 2-5) · 같은 키 · 다른 본문 → 422. 키가 없으면 그냥 한다.
 *  keep이 false를 돌려준 결과는 기억하지 않는다 — 아무것도 바꾸지 않은 바깥(결제 대행사) 실패는 같은 키로 다시 해 볼 수 있어야 한다(백엔드는 던져 키 줄이 되돌아간다) */
export function once<T, P extends Problem>(
  scope: string,
  key: string | null,
  body: unknown,
  run: () => MockResponse<T, P>,
  keep: (r: MockResponse<T, P>) => boolean = () => true
): MockResponse<T, P | Problem> {
  if (!key) return run()
  const id = `${scope}:${key}`
  const fingerprint = JSON.stringify(body ?? null)
  const seen = remembered().get(id)
  if (seen) {
    if (seen.fingerprint !== fingerprint)
      return problem(
        422,
        "IDEMPOTENCY_KEY_REUSED",
        "같은 요청 키를 다른 내용에 썼습니다",
        "화면을 새로 고친 뒤 다시 시도해 주십시오."
      )
    return {
      status: seen.status,
      ok: seen.status < 400,
      body: seen.body,
    } as MockResponse<T, P>
  }
  const r = run()
  if (keep(r))
    remembered().set(id, { fingerprint, status: r.status, body: r.body })
  return r
}

/** 처리 중 상태가 눈에 보이도록 명령에만 늦춤을 둔다(목 서버 전용) */
export const slow = (ms = 400) => new Promise((r) => setTimeout(r, ms))

/** 본문 JSON — 깨졌으면 undefined(목이 400으로 답한다) */
export async function jsonBody(req: Request): Promise<unknown> {
  guardBackendMode("jsonBody")
  return req.json().catch(() => undefined)
}

/** https로 왔는가 — 세션 쿠키에 Secure를 붙일지(앞단 프록시의 x-forwarded-proto도 본다). 개발 서버(http)에서는 붙이지 않는다 */
export function isHttps(req: Request): boolean {
  const fwd = req.headers.get("x-forwarded-proto")?.split(",")[0].trim()
  return (fwd ?? new URL(req.url).protocol.replace(":", "")) === "https"
}
