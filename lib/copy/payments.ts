// 화면 문구 — 결제 · 입금. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const payments = {
  page: {
    title: "결제 · 입금",
    description:
      "무통장 입금은 계좌 내역에서 입금자 · 금액을 확인한 뒤 줄의 「입금 확인」을 누릅니다(한 건씩). 카드 결제는 결제 대행사(PG사)가 확인합니다.",
    listLabel: "결제 목록",
  },
  conds: {
    q: (q: string) => `검색: ${q}`,
    method: (label: string) => `수단: ${label}`,
    status: (label: string) => `결제 상태: ${label}`,
  },
  columns: {
    orderNumber: "주문번호",
    amount: "금액",
    company: "거래처",
    payer: "주문자",
    method: "수단",
    status: "결제 상태",
    deadline: "결제 기한 · 결제일",
    actions: "관리",
  },
  until: (day: string) => `${day}까지`,
  confirmAction: "입금 확인",
  /** 줄 단추의 접근 이름 — 초점 옮기기의 선택자도 이 글로 찾는다(빈 주문번호 = 끝 글 「 입금 확인」) */
  confirmLabel: (orderNumber: string) => `${orderNumber} 입금 확인`,
  cardPending: "결제 대행사(PG사) 확인",
  empty: {
    first: {
      title: "결제가 없습니다.",
      text: "거래처가 주문하면 여기에 보입니다.",
    },
    firstPage: "첫 페이지로",
    page: "이 페이지에는 결제가 없습니다.",
    reset: "필터 초기화",
    none: "조건에 맞는 결제가 없습니다.",
  },
  toolbar: {
    label: "결제 필터",
    search: "결제 검색",
    placeholder: "주문번호 · 상호 · 주문자",
  },
  unit: "건",
  dialog: {
    title: (orderNumber: string) => `${orderNumber} 입금을 확인하시겠습니까?`,
    deadline: "입금 기한",
    over: "입금 기한이 지났습니다. 자동 취소 전이라 아직 대기입니다 — 기한 안에 들어온 입금인지 계좌 내역의 입금 시각을 확인하십시오.",
    note: "계좌 내역에서 입금자 · 금액을 확인한 뒤 누르십시오. 확인하면 주문이 「결제 완료」가 되고 거래처에 입금 확인 메일이 갑니다.",
    done: (orderNumber: string, won: string) =>
      `${orderNumber} 입금을 확인했습니다 — ${won}`,
  },
} as const
