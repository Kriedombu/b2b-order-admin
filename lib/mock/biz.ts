// 업무 목 공용 — 검토 상태 · 실패 응답 · 쪽 검사. 꼴은 플랫폼 목(lib/mock/admins.ts)과 같다(거기 조각이 파일 안에 묶여 있어 여기 다시 썼다)
import { REVIEW_MODE } from "@/components/review/mode"
import type { FieldError } from "@/lib/api/types"
import { PAGE_MAX, PAGE_SIZE } from "@/lib/platform"

import { problem } from "./http"

/** 업무 화면이 흉내 내는 상태(검토 모드 ?state= → 머리글 X-Review-State). 화면마다 쓰는 것만 고른다 — lib/admin.ts *_STATES */
const STATES = [
  "error",
  "none",
  "empty",
  "long",
  "many",
  "resubmitted",
  "rejected",
  // 거래처가 가입 신청을 취소함(1.10.0 · 정책 ⑬ — 승인 · 반려가 409 SIGNUP_CANCELED · 취소는 사용자 웹 cancelSignup이라 어드민 목만으로는 만들 수 없다)
  "canceled",
  "conflict",
  // 배너 노출이 거래처 홈 상한(3)을 넘은 이전 자료(W7 D03 — 이제 서버 · 목이 넷째 노출을 422로 막아 화면으로 만들 수 없다)
  "over",
  // 결제 대행사 흉내(주문 상세 — 카드 결제의 취소 완료 · 환불 완료): 받지 않음 409 PG_CANCEL_FAILED · 답하지 않음 502 PG_UNAVAILABLE(1.3.0)
  "pg_fail",
  "pg_down",
  // 카드 결제 확인 · 담당자 취소의 결제 대행사 조회(1.8.0 B06 — 백엔드 src/admin/biz.ts와 같은 이름): 승인됨 · 승인 없음(ABORTED) · 승인 금액 다름
  "pg_paid",
  "pg_none",
  "pg_mismatch",
  // 상품 사진(1.4.0): 올리기의 저장소 쓰기 실패 503 STORAGE_UNAVAILABLE(lib/mock/images.ts)
  "photo_fail",
] as const
export type BizState = (typeof STATES)[number] | undefined

/** 화면 상태 글 → 목이 흉내 낼 상태(검토 모드가 아니면 늘 없음) */
export function bizState(raw: string | null | undefined): BizState {
  if (!REVIEW_MODE || !raw) return undefined
  return STATES.find((s) => s === raw)
}

export const failure = () =>
  problem(
    500,
    "INTERNAL",
    "잠시 문제가 생겼습니다",
    "서버에서 처리하지 못했습니다. 잠시 뒤 다시 시도해 주십시오."
  )

export const badRequest = (detail: string) =>
  problem(400, "BAD_REQUEST", "요청이 올바르지 않습니다", detail)

export const invalid = (errors: FieldError[]) =>
  problem(
    422,
    "VALIDATION",
    "입력을 확인해 주십시오",
    `고칠 칸이 ${errors.length}개 있습니다. 칸마다 적힌 이유를 보고 고친 뒤 다시 저장해 주십시오.`,
    { errors }
  )

/** 쪽 · 쪽 크기 검사 — 틀리면 400 문구, 맞으면 [쪽, 깎은 크기] */
export function paging(q: {
  page?: number
  size?: number
}): [number, number] | string {
  const page = q.page ?? 1
  const size = q.size ?? PAGE_SIZE
  if (!Number.isInteger(page) || page < 1)
    return "쪽(page)은 1 이상의 정수입니다."
  if (!Number.isInteger(size) || size < 1)
    return "쪽 크기(size)는 1 이상의 정수입니다."
  return [page, Math.min(PAGE_MAX, size)]
}

/** 목록 응답 꼴 { items, page, size, total } */
export const pageOf = <T>(rows: T[], page: number, size: number) => ({
  items: rows.slice((page - 1) * size, page * size),
  page,
  size,
  total: rows.length,
})

/** 긴 문자열 상태(long)의 견본 — 표 · 머리가 깨지지 않는지 */
export const LONG_COMPANY =
  "주식회사아주긴이름을가진포장재산업소모품도매유통거래처시험용상호"
