// 화면 문구 — 1:1 문의. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const inquiries = {
  back: "목록",
  list: {
    meta: "문의",
    title: "문의",
    description:
      "거래처가 상품 · 주문에 대해 남긴 문의에 답합니다. 등록한 답변도 수정할 수 있고 수정일시가 기록됩니다(거래처에게 알림은 가지 않습니다).",
    region: "문의 목록",
    table: "문의 목록",
    toolbar: "문의 필터",
    search: "문의 검색",
    searchPlaceholder: "제목 · 상호",
    status: "상태",
    searchCond: (q: string) => `검색: ${q}`,
    statusCond: (label: string) => `상태: ${label}`,
    fakeCond: "상태: 답변 완료",
    unit: "건",
    columns: {
      subject: "제목",
      companyName: "거래처",
      about: "관련 항목",
      createdAt: "접수일시",
      status: "상태",
    },
    aboutProduct: (sku: string) => `상품 ${sku}`,
    aboutOrder: (number: string) => `주문 ${number}`,
    empty: {
      first: {
        title: "문의가 없습니다.",
        text: "거래처가 문의를 남기면 여기에 보입니다.",
      },
      page: "이 페이지에는 문의가 없습니다.",
      none: "조건에 맞는 문의가 없습니다.",
      firstPage: "첫 페이지로",
      reset: "필터 초기화",
    },
  },
  detail: {
    meta: (subject: string) => `${subject} · 문의`,
    skeleton: "문의",
    crumb: "문의 상세",
    head: (company: string) => `${company} · 문의`,
    body: "문의 내용",
    answer: "답변",
    answered: (at: string, edited: string) =>
      `답변일시 ${at}${edited} — 거래처의 문의 화면에 보입니다(알림은 가지 않습니다)`,
    edited: (at: string) => ` · 수정일시 ${at}`,
    unanswered: "거래처의 문의 화면에 보입니다(알림은 가지 않습니다)",
    submit: "답변 등록",
    save: "저장",
    none: "아직 답변하지 않았습니다.",
    help: (min: number, max: number) => `${min}-${max}자`,
    errors: {
      min: (min: number) => `답변은 ${min}자 이상 적어 주십시오.`,
      max: (max: number) => `답변은 ${max}자까지입니다. 줄여 주십시오.`,
      unchanged: "변경된 내용이 없습니다.",
    },
    toast: {
      sent: "답변을 보냈습니다",
      updated: "답변을 수정했습니다",
    },
    aside: {
      label: "문의 요약",
      title: "문의",
      company: "거래처",
      product: "상품",
      order: "주문",
    },
  },
} as const
