// 엑셀 업로드 탭(1.10.0) — 주소 ?tab= 값(상품은 기본 · 주소에 없음). 서버 화면 · 브라우저 쪽이 같이 쓴다("use client" 파일에 두지 않는다 — 서버에서 값이 참조가 된다)
export const EXCEL_TABS = ["products", "prices", "orders"] as const
export type ExcelTab = (typeof EXCEL_TABS)[number]
