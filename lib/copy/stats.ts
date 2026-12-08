// 화면 문구 — 통계. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const stats = {
  page: {
    title: "통계",
    description:
      "결제일 기준 매출(무통장은 입금 확인일 · 카드는 결제 승인일 · 부가세 포함)과 주문 수 · 거래처별 구매입니다. 환불은 처리일에 뺍니다.",
    loading: "통계 — 불러오는 중",
  },
  terms: {
    paidTotal: "결제 합계",
    net: "순매출",
    orderCount: "주문 수",
    byAccount: "거래처별 구매",
    company: "거래처",
  },
  format: {
    month: (m: number) => `${m}월`,
    tenThousand: (n: string) => `${n}만`,
    count: (n: string) => `${n}건`,
  },
  columns: { orders: "주문" },
  nav: {
    label: "집계 단위",
    period: "기간",
    custom: "직접 입력",
    download: "CSV 다운로드",
  },
  custom: {
    form: "기간 직접 입력",
    from: "시작일",
    to: "종료일",
    toHelp: (today: string) => `오늘(${today})까지`,
    apply: "적용",
    close: "닫기",
    limits:
      "일 단위는 92일 · 주 단위는 53주 · 월 단위는 36개월까지 고를 수 있습니다.",
  },
  summary: {
    label: (window: string) => `${window} 요약`,
    refunded: "환불",
    refundedZero: "0원",
    refundedHint: "처리일",
    netHint: "결제 − 환불",
    ordersHint: "주문일 기준",
    refundNote: "환불 = 무통장 환불 완료 + 결제 뒤 카드 취소(처리한 날)",
  },
  charts: {
    region: "통계 차트",
    empty: (window: string) => ({
      title: `${window} 동안 주문 · 결제가 없습니다.`,
      text: "다른 단위를 선택해 더 긴 기간을 보십시오.",
    }),
    paidTitle: (unit: string) => `${unit}별 결제 합계`,
    paidText: (range: string, best: string, total: string) =>
      `가장 많은 칸은 ${range} ${best}입니다. 합계 ${total}.`,
    ordersTitle: (unit: string) => `${unit}별 주문 수`,
    ordersText: (window: string, n: string) =>
      `${window} 주문 ${n}건(취소 포함 — 들어온 주문).`,
    withWindow: (title: string, window: string) => `${title} — ${window}`,
  },
  accounts: {
    description: (window: string) =>
      `${window} 전체 — 열 제목을 눌러 정렬합니다`,
    toolbar: "거래처 필터",
    search: "거래처 검색",
    placeholder: "상호",
    filtered: (all: string, shown: string) => `${all}곳 중 ${shown}곳`,
    /** qWa — 「검색어」와/과(조사는 부르는 쪽이 josa로 — 6차 ④ 물음 4) */
    noMatch: (qWa: string) => `${qWa} 맞는 거래처가 없습니다.`,
    empty: (window: string) => `${window} 동안 구매한 거래처가 없습니다.`,
  },
} as const
