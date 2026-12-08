// 검색 비교 한 곳 — 백엔드 src/search.ts와 같은 규칙(1.11.0 · 라 · 1.12.0 · 마). 목(lib/mock/search.ts)과 화면의 「입력할 때마다 거르기」(브라우저에서 거를 때)가 함께 쓴다.
// es-hangul 하나만 import한다(Node 점검 스크립트도 읽을 수 있게 — 「@/」 경로 없음) · 화면 글 없음
//  - 소문자로 · 빈칸 · 하이픈 · 가운뎃점 · 밑줄을 빼고 맞춘다(하이픈 없는 품번 bx0101 · 붙여 쓴 상호) · 원래 글 그대로도 맞춰 본다
//  - 한글은 자모로 풀어 부분 비교(1.12.0 · 마 · 6차 #16-18): 「박ㅅ」 · 「밗」 · 「ㅂ」 · 「바」가 「박스」를 찾는다(조합 중인 글자 — 안드로이드 Gboard).
//    es-hangul disassemble은 글자마다 따로 풀고 한글이 아닌 글자는 그대로 둔다 → 영문 · 숫자 · 기호 결과는 전과 같다(알고 받는 넓어짐: 「각」이 「가구」도 찾는다)
//  - 검색 칸 field: 상품(ProductSearchField) · 거래처 · 가입 신청(DealerSearchField) — 기본 all
import { disassemble } from "es-hangul"

/** 자모로 푼 글 — 조합형(NFD)으로 온 한글도 같게 */
export const jamo = (s: string): string => disassemble(s.normalize("NFC"))

/** 비교용으로 누른 글 */
export const squash = (s: string): string =>
  s.toLowerCase().replace(/[\s\-·_]/g, "")

/** 검색어가 글 가운데 하나에 들어 있나 */
export function matches(query: string, ...texts: string[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const n = squash(q)
  const nj = n === "" ? "" : jamo(n)
  return texts.some(
    (t) =>
      t.toLowerCase().includes(q) || (nj !== "" && jamo(squash(t)).includes(nj))
  )
}

/** 자모 비교만(빈칸 · 하이픈 무시는 더하지 않음 — 백엔드 hasText와 같다: 문의 · 공지 · 관리자 목록) */
export function hasText(query: string, ...texts: string[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const qj = jamo(q)
  return texts.some(
    (t) => t.toLowerCase().includes(q) || jamo(t.toLowerCase()).includes(qj)
  )
}

export const PRODUCT_SEARCH_FIELDS = ["all", "name", "sku", "spec"] as const
export const DEALER_SEARCH_FIELDS = [
  "all",
  "company",
  "bizNo",
  "manager",
  "email",
] as const

/** 상품(ProductSearchField) — all 품명 · 품번 · 규격 · 아니면 그 칸만 */
export const productTexts = (
  field: string | undefined,
  r: { name: string; sku: string; spec: string }
): string[] =>
  field === "name"
    ? [r.name]
    : field === "sku"
      ? [r.sku]
      : field === "spec"
        ? [r.spec]
        : [r.name, r.sku, r.spec]

/** 거래처 · 가입 신청(DealerSearchField) — q는 소문자로 다듬은 검색어 · 사업자등록번호는 숫자 3자 이상 */
export function dealerMatches(
  field: string | undefined,
  q: string,
  r: { companyName: string; managerName: string; bizNo: string },
  email: string
): boolean {
  const digits = q.replace(/[^0-9]/g, "")
  const biz = digits.length >= 3 && r.bizNo.includes(digits)
  if (field === "company") return matches(q, r.companyName)
  if (field === "manager") return matches(q, r.managerName)
  if (field === "email") return email.toLowerCase().includes(q)
  if (field === "bizNo") return biz
  return matches(q, r.companyName, r.managerName) || email.includes(q) || biz
}

/** 브라우저에서 거를 수 있는 거래처 칸 — 목록 줄에 로그인 이메일이 없어 all · email은 서버로 */
export const dealerLocal = (field: string | undefined) =>
  field === "company" || field === "bizNo" || field === "manager"
    ? (
        r: { companyName: string; managerName: string; bizNo: string },
        q: string
      ) => dealerMatches(field, q.trim().toLowerCase(), r, "")
    : null

/** 브라우저에서 거르는 상품 비교 */
export const productLocal =
  (field: string | undefined) =>
  (r: { name: string; sku: string; spec: string }, q: string) =>
    matches(q, ...productTexts(field, r))
