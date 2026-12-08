// 목 검색 — 비교는 lib/search.ts 한 곳(백엔드 src/search.ts와 같은 규칙 · 화면의 브라우저 거르기와 같은 함수) · 여기는 400 글만(1.11.0 · 라)
export {
  dealerMatches,
  DEALER_SEARCH_FIELDS,
  hasText,
  matches,
  productTexts,
  PRODUCT_SEARCH_FIELDS,
  squash,
} from "@/lib/search"

/** field 값 검사 — 틀리면 400 글 · 맞거나 없으면 null(백엔드 fieldProblem과 같은 글) */
export const fieldProblem = (
  field: string | undefined,
  allowed: readonly string[]
): string | null =>
  field === undefined || allowed.includes(field)
    ? null
    : `검색 칸(field)은 ${allowed.join(" · ")} 가운데 하나입니다.`
