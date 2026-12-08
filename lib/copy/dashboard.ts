// 화면 문구 — 대시보드(app/(admin)/page.tsx). 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const dashboard = {
  title: "대시보드",
  description:
    "오늘 처리할 일과 매출을 모아 봅니다. 항목을 누르면 해당 조건의 목록으로 이동합니다.",
  todo: {
    title: "처리할 일",
    loading: "처리할 일 — 불러오는 중",
    count: (n: string) => `${n}건`,
    none: "없음",
    allDone: "처리할 일이 없습니다. 새로 접수되면 여기에 건수가 표시됩니다.",
  },
  sales: {
    title: "매출",
    today: "오늘",
    month: "이번 달",
    net: "순매출",
    paid: "결제 합계",
    count: (n: string) => `(${n}건)`,
    refunded: "환불",
    zero: "0원",
    note: "결제일 기준(무통장은 입금 확인일 · 카드는 결제 승인일) · 부가세 포함 · 환불은 처리일에 뺍니다.",
  },
} as const
