// 화면 문구 — 운영 설정. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const config = {
  page: {
    title: "운영 설정",
    description:
      "입금 기한 · 입금 계좌 · 반품 기한 · 견적 유효 일수 · 약관 버전을 변경합니다. 변경한 값은 다음 주문 · 견적부터 쓰이고, 이미 접수된 주문 · 보낸 견적서는 그대로입니다.",
  },
  fields: {
    transferDeadline: "입금 기한",
    depositAccount: "입금 계좌",
    returnPeriod: "반품 기한",
    quoteValid: "견적 유효 일수",
    holder: "예금주",
    number: "계좌번호",
    termsVersion: "이용약관 버전",
    privacyVersion: "개인정보 처리방침 버전",
    vatRate: "세율",
  },
  format: {
    days: (n: number) => `${n}일`,
    daysLabel: (label: string) => `${label}(일)`,
    dayRange: (min: number, max: number) => `${min}-${max}일`,
    afterShipping: (n: number) => `출고 후 ${n}일`,
    todayPlus: (n: number) => `오늘 + ${n}일`,
    vat: (percent: number) => `${percent}%(공급가 합계 × 세율 · 원 미만 버림)`,
  },
  errors: {
    daysRange: (labelEun: string, min: number, max: number) =>
      `${labelEun} ${min}일부터 ${max}일까지입니다.`,
    number: "계좌 번호는 숫자 · 하이픈 6-20자로 넣어 주십시오.",
    holder: "예금주를 넣어 주십시오.",
    docVersion: (doc: string) =>
      `${doc} 판은 날짜(YYYY-MM-DD)로 넣어 주십시오.`,
    unchanged: "변경된 내용이 없습니다.",
  },
  changes: {
    days: (label: string, from: number | null, to: number | null) =>
      `${label} ${from}일 → ${to}일`,
    account: (label: string, from: string, to: string) =>
      `${label} ${from} → ${to}`,
    docVersion: (doc: string, from: string | undefined, to: string) =>
      `${doc} 버전 ${from} → ${to}`,
  },
  sections: {
    transfer: {
      title: "입금",
      description:
        "무통장 입금 — 주문일 + 기한 일수의 24:00까지(지나면 자동 취소)",
    },
    return: {
      title: "반품",
      description: "출고 후 반품 신청을 받는 기간",
    },
    quote: {
      title: "견적",
      description:
        "견적서를 새로 쓸 때 유효기한의 기본값 — 견적서마다 바꿀 수 있습니다",
    },
    docs: {
      title: "약관 버전",
      description:
        "본문은 변경하지 않고 버전명(날짜)만 — 새 버전이면 이후 주문의 동의가 그 버전으로 남습니다",
    },
    vat: {
      title: "부가세",
      description: "법정 세율 — 여기서 변경하지 않습니다",
    },
  },
  bank: {
    numberHelp: "숫자 · 하이픈",
  },
  confirm: {
    title: "운영 설정을 변경하시겠습니까?",
    note: "다음 주문 · 견적부터 쓰입니다. 이미 접수된 주문의 입금 기한 · 반품 기한과 보낸 견적서는 그대로입니다.",
    action: "변경",
    done: "운영 설정을 변경했습니다",
  },
} as const
