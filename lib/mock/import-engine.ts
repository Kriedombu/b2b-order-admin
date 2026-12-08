// 목 CSV 가져오기 엔진(계약 1.10.0 · 백엔드 변경안 2절 · 백엔드 src/admin/imports.ts 엔진 부분과 같은 규칙) — 도메인 이름 없음(다른 어드민에도 쓸 수 있다)
//  - 받기: multipart 칸 file(바이트 그대로) · 본문이 1MiB + 여유를 넘으면 읽지 않는다
//  - 읽기: 1MiB · BOM · UTF-8을 먼저 보고 깨지면 CP949(lib/csv.ts decodeCsv) · 머리 줄 이름 · 순서 대조 · 줄 번호는 파일의 물리 줄(머리 줄 = 1) · 1,000줄
//  - 미리 보기 저장(kind · 만든 관리자 · 시각 · 오류 줄 있음 · 지문 · 계획) — 반영은 만든 관리자만(403 IMPORT_FORBIDDEN) · 10분 · 오류 줄이 있으면 409 · 1시간 지난 것은 다음 미리 보기 때 치운다
//  - 목 리셋이면 상태와 함께 사라지지 않는다(토큰이 맞지 않는 미리 보기는 반영 때 지문이 다르다 — 409)
import { randomBytes } from "node:crypto"

import type { Problem, UploadRejected } from "@/lib/api/types"
import { decodeCsv, parseCsvRecords } from "@/lib/csv"
import { guardBackendMode } from "@/lib/mock/guard"

import { invalid } from "./biz"
import { problem, type MockResponse } from "./http"

export const IMPORT_MAX_BYTES = 1_048_576
const MAX_ROWS = 1000
const TOKEN_MS = 10 * 60_000
const KEEP_MS = 60 * 60_000

export type CsvLine = { cells: string[]; line: number }

/** 받은 본문 — 파일 바이트 · 너무 큼(다 읽지 않음) · 파일 칸 없음 */
export type CsvForm = Uint8Array | "too_large" | null

/** multipart 본문의 file 칸 — Content-Length가 상한 + 여유를 넘으면 읽지 않는다(공급가는 4MiB — 6차 고침 12) */
export async function readCsvForm(
  req: Request,
  maxBytes = IMPORT_MAX_BYTES
): Promise<CsvForm> {
  guardBackendMode("readCsvForm")
  const length = Number(req.headers.get("content-length") ?? 0)
  if (length > maxBytes + 65_536) return "too_large"
  const form = await req.formData().catch(() => null)
  const f = form?.get("file")
  return f instanceof Blob ? new Uint8Array(await f.arrayBuffer()) : null
}

/** 파일 오류 — 422(field file) */
export const invalidFile = (message: string) =>
  invalid([{ field: "file", message }])
const fileErr = invalidFile

/** 파일마다 상한(백엔드 readFile limits와 같다 — 6차 고침 12: 공급가는 4MiB · 줄 수 상한 없음) */
export type CsvLimits = { bytes: number; rows: number | null; tooBig: string }
const DEFAULT_LIMITS: CsvLimits = {
  bytes: IMPORT_MAX_BYTES,
  rows: MAX_ROWS,
  tooBig: "파일이 1MB를 넘습니다. 나눠서 올려 주십시오.",
}

/** 읽기 — 크기 · 머리 줄 · 줄 수. 틀리면 422(field file) */
export function readCsvFile(
  form: CsvForm,
  headers: readonly string[],
  what: string,
  limits: CsvLimits = DEFAULT_LIMITS
): CsvLineResult {
  if (form === "too_large" || (form && form.length > limits.bytes))
    return fileErr(limits.tooBig)
  if (!form || !form.length) return fileErr("CSV 파일을 선택해 주십시오.")
  let rows: CsvLine[]
  try {
    rows = parseCsvRecords(decodeCsv(form))
  } catch (err) {
    return fileErr(
      `CSV를 읽지 못했습니다 — ${(err as Error).message}. 내려받은 양식에 맞춰 다시 저장해 주십시오.`
    )
  }
  if (!rows.length)
    return fileErr(
      `빈 파일입니다. 양식의 머리 줄과 ${what} 줄을 넣어 주십시오.`
    )
  const head = rows[0].cells.map((x) => x.trim())
  if (head.length !== headers.length || head.some((h, i) => h !== headers[i]))
    return fileErr(
      `머리 줄이 양식과 다릅니다 — 「${headers.join(",")}」 그대로(이름 · 순서) 두십시오. 머리 줄 한글이 깨져 보이면 엑셀에서 「CSV UTF-8」로 다시 저장해 주십시오.`
    )
  const lines = rows.slice(1)
  if (!lines.length)
    return fileErr(`${what} 줄이 없습니다. 머리 줄 아래에 넣어 주십시오.`)
  if (limits.rows !== null && lines.length > limits.rows)
    return fileErr(
      `${what} 줄이 ${limits.rows.toLocaleString("ko-KR")}줄을 넘습니다. 나눠서 올려 주십시오.`
    )
  return lines
}
type CsvLineResult = CsvLine[] | MockResponse<never, Problem>

export const isMockResponse = (v: unknown): v is MockResponse<never> =>
  typeof v === "object" && v !== null && "status" in v && "ok" in v

type Saved = {
  kind: string
  owner: string
  at: number
  hasErrors: boolean
  fingerprint: string
  plan: unknown
}
const g = globalThis as unknown as { __adminImports?: Map<string, Saved> }
const saved = () => {
  guardBackendMode("imports")
  return (g.__adminImports ??= new Map<string, Saved>())
}

/** 미리 보기 저장 — 1시간 지난 것은 이때 치운다. token을 돌려준다 */
export function savePlan(
  kind: string,
  owner: string,
  hasErrors: boolean,
  fingerprint: string,
  plan: unknown
): string {
  const now = Date.now()
  for (const [t, s] of saved()) if (now - s.at > KEEP_MS) saved().delete(t)
  const token = randomBytes(12).toString("base64url")
  saved().set(token, { kind, owner, at: now, hasErrors, fingerprint, plan })
  return token
}

export const uploadStale = (detail: string) =>
  problem(
    409,
    "UPLOAD_STALE",
    "미리 보기가 지났습니다",
    detail
  ) as MockResponse<never, UploadRejected>
export const importForbidden = () =>
  problem(
    403,
    "IMPORT_FORBIDDEN",
    "다른 관리자의 미리 보기입니다",
    "이 미리 보기는 다른 관리자가 만들었습니다. 파일을 다시 올려 주십시오."
  ) as MockResponse<never, UploadRejected>
export const uploadHasErrors = () =>
  problem(
    409,
    "UPLOAD_HAS_ERRORS",
    "오류 줄이 있어 반영하지 않았습니다",
    "오류 줄이 하나라도 있으면 아무 줄도 반영하지 않습니다. 파일을 고쳐 다시 올려 주십시오."
  ) as MockResponse<never, UploadRejected>

/** 반영할 미리 보기 — 없음 · 10분 지남 · 지문 다름 409 UPLOAD_STALE · 남이 만듦 403 IMPORT_FORBIDDEN · 오류 줄 409 UPLOAD_HAS_ERRORS.
 *  fingerprint는 지금 값을 만드는 함수(미리 보기 때 계획에서 대상을 꺼내 다시 잰다) */
export function takePlan<P>(
  kind: string,
  me: { id: string },
  token: string,
  current: (plan: P) => string,
  staleDetail: string
): { plan: P; done: () => void } | MockResponse<never, UploadRejected> {
  const s = saved().get(token)
  if (!s || s.kind !== kind || Date.now() - s.at > TOKEN_MS)
    return uploadStale(staleDetail)
  if (s.owner !== me.id) return importForbidden()
  if (s.hasErrors) return uploadHasErrors()
  if (current(s.plan as P) !== s.fingerprint) return uploadStale(staleDetail)
  return { plan: s.plan as P, done: () => saved().delete(token) }
}

/** 반영 요청 키 없음 — 400 */
export const needKey = () =>
  problem(
    400,
    "IDEMPOTENCY_KEY_REQUIRED",
    "요청 키가 없습니다",
    "반영은 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
  )
