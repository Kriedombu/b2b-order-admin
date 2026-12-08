// 목 운영 설정(M13 · 검수 2-6) — 계약 adminGetSettings · updateSettings
//  - 보낸 칸만 바꾼다 · 범위 밖은 422(입금 기한 1~14일 · 반품 기한 1~30일 · 견적 유효 1~90일 · 계좌 번호 꼴 · 약관 판 YYYY-MM-DD)
//  - 바꾼 값은 다음 주문 · 견적부터(MA15) — 이미 낸 주문의 입금 기한 · 반품 기한 · 보낸 견적서는 그대로(저장된 값이라 다시 셈하지 않는다).
//    견적 유효 일수는 어드민 견적서 쓰기의 기본 유효기한에 바로 쓰인다. 부가세율은 읽기만
//  - 사용자 웹 목은 설정을 고정 값으로 읽는다 — 어드민에서 바꾼 것은 W4b부터 거래처 화면에 보인다
import type { AdminSettings, FieldError, Problem } from "@/lib/api/types"
import {
  BANKS,
  DOC_LABEL,
  isBank,
  DOC_VERSION,
  josa,
  QUOTE_VALID_DAYS_DEFAULT,
  SETTINGS_LIMITS,
} from "@/lib/b2b"

import { record } from "./audit"
import { badRequest, failure, invalid, type BizState } from "./biz"
import { once, ok, type MockResponse } from "./http"
import { enter } from "./session"
import { state } from "./store"

const view = (): AdminSettings => {
  const s = state().settings
  return {
    ...structuredClone(s),
    quoteValidDays: s.quoteValidDays ?? QUOTE_VALID_DAYS_DEFAULT,
    banks: [...BANKS],
  }
}
const LABEL = {
  transferDeadlineDays: "입금 기한",
  returnPeriodDays: "반품 기한",
  quoteValidDays: "견적 유효 일수",
} as const

/** GET /admin/settings */
export function getSettings(
  cookie: string | undefined,
  st?: BizState
): MockResponse<AdminSettings> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  return ok(view())
}

/** PATCH /admin/settings — 보낸 칸만. 200 · 400 · 422 */
export function updateSettings(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminSettings, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("바꿀 설정을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  const keys = [
    "transferDeadlineDays",
    "returnPeriodDays",
    "quoteValidDays",
    "depositAccount",
    "documents",
  ]
  if (keys.every((k) => b[k] === undefined))
    return badRequest("바꿀 칸이 없습니다.")
  return once<AdminSettings, Problem>(`settings:${e.me.id}`, key, b, () => {
    const s = state().settings
    const before = view()
    const errors: FieldError[] = []
    const next: Partial<AdminSettings> = {}
    for (const k of Object.keys(LABEL) as (keyof typeof LABEL)[]) {
      if (b[k] === undefined) continue
      const [min, max] = SETTINGS_LIMITS[k]
      const v = b[k]
      if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
        errors.push({
          field: k,
          message: `${josa(LABEL[k], "은/는")} ${min}일부터 ${max}일까지입니다.`,
        })
      else next[k] = v
    }
    if (b.depositAccount !== undefined) {
      const a = (b.depositAccount ?? {}) as Record<string, unknown>
      const t = (v: unknown) => (typeof v === "string" ? v.trim() : "")
      // 은행은 목록 안 이름 또는 「기타: 은행 이름」 · 30자까지(1.10.0 · 결정 ⑭ — 백엔드 isBank와 같은 판정 · 같은 글)
      if (!isBank(t(a.bank)))
        errors.push({
          field: "depositAccount.bank",
          message:
            "은행을 목록에서 고르거나, 목록에 없으면 「기타: 은행 이름」으로 넣어 주십시오(30자까지).",
        })
      if (!/^[0-9-]{6,20}$/.test(t(a.number)))
        errors.push({
          field: "depositAccount.number",
          message: "계좌 번호는 숫자 · 하이픈 6-20자로 넣어 주십시오.",
        })
      // 예금주 30자까지(계약 BankAccount.holder maxLength 30 — 백엔드 src/admin/settings.ts와 같음)
      if (!t(a.holder) || t(a.holder).length > 30)
        errors.push({
          field: "depositAccount.holder",
          message: "예금주를 30자까지 넣어 주십시오.",
        })
      next.depositAccount = {
        bank: t(a.bank),
        number: t(a.number),
        holder: t(a.holder),
      }
    }
    if (b.documents !== undefined) {
      const docs = Array.isArray(b.documents)
        ? (b.documents as { doc?: unknown; version?: unknown }[])
        : null
      const seen = new Set<string>()
      if (!docs) return badRequest("약관 판(documents)은 배열로 보내 주십시오.")
      const list = structuredClone(s.documents)
      for (const d of docs) {
        const doc = d.doc as keyof typeof DOC_LABEL
        if (!Object.hasOwn(DOC_LABEL, doc) || seen.has(doc))
          return badRequest(
            "약관 판의 doc은 terms · privacy 가운데 하나씩입니다."
          )
        seen.add(doc)
        if (typeof d.version !== "string" || !DOC_VERSION.test(d.version))
          errors.push({
            field: `documents.${doc}`,
            message: `${DOC_LABEL[doc]} 판은 날짜(YYYY-MM-DD)로 넣어 주십시오.`,
          })
        else {
          const row = list.find((x) => x.doc === doc)
          if (row) row.version = d.version
        }
      }
      next.documents = list
    }
    if (errors.length) return invalid(errors)
    const said: string[] = []
    for (const k of Object.keys(LABEL) as (keyof typeof LABEL)[])
      if (next[k] !== undefined && next[k] !== before[k])
        said.push(`${LABEL[k]} ${before[k]}일 → ${next[k]}일`)
    if (
      next.depositAccount &&
      JSON.stringify(next.depositAccount) !==
        JSON.stringify(before.depositAccount)
    )
      said.push(
        `입금 계좌 ${before.depositAccount.bank} ${before.depositAccount.number} → ${next.depositAccount.bank} ${next.depositAccount.number}`
      )
    for (const d of next.documents ?? []) {
      const was = before.documents.find((x) => x.doc === d.doc)?.version
      if (was !== d.version)
        said.push(`${DOC_LABEL[d.doc]} 판 ${was} → ${d.version}`)
    }
    Object.assign(s, next)
    if (said.length)
      record(
        e.me,
        "settings.update",
        { type: "settings", id: "settings", label: "운영 설정" },
        said.join(" · ")
      )
    return ok(view())
  })
}
