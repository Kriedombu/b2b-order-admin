// 화면 문구 — 견적. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const quotes = {
  /** 「견적」 — 쪽 제목 · 뼈대 */
  title: "견적",
  back: "목록",
  /** 조사 함수(josa)에 넘기는 짝 */
  /** 유효기한 날짜 → 「…까지」 */
  until: (day: string) => `${day}까지`,
  /** 품목 수 → 「…개」 */
  count: (n: number) => `${n}개`,
  list: {
    description:
      "거래처의 견적 요청에 품목마다 견적 단가 · 유효기한을 적어 견적서를 보냅니다. 거래처는 유효기한까지 그 단가로 주문할 수 있습니다.",
    region: "견적 목록",
    fakeCond: "상태: 기한 지남",
    conds: {
      search: (q: string) => `검색: ${q}`,
      status: (label: string) => `상태: ${label}`,
    },
    columns: {
      number: "견적 번호",
      companyName: "거래처",
      requestedAt: "요청일",
      firstLineName: "품목",
      total: "견적 합계",
      validUntil: "유효기한",
      convertedAt: "전환일",
      status: "상태",
    },
    moreLines: (n: number) => `외 ${n}개`,
    viewOrder: "주문 보기",
    viewOrderLabel: (number: string) => `${number} 주문 보기`,
    empty: {
      first: {
        title: "견적 요청이 없습니다.",
        text: "거래처가 견적함에서 요청하면 여기에 보입니다.",
      },
      page: "이 페이지에는 견적이 없습니다.",
      firstPage: "첫 페이지로",
      none: "조건에 맞는 견적이 없습니다.",
      reset: "필터 초기화",
    },
    toolbar: {
      label: "견적 필터",
      search: "견적 검색",
      searchPlaceholder: "견적 번호 · 상호",
      status: "상태",
    },
    unit: "건",
  },
  detail: {
    metaTitle: (number: string) => `${number} · 견적`,
    title: (number: string) => `견적 ${number}`,
    requested: "요청",
    send: "견적서 발송",
    resend: "견적서 재발송",
    reject: "견적 거절",
    keep: "거래처는 유효기한까지 이 단가로 주문할 수 있습니다. 이미 들어온 주문의 금액은 바뀌지 않습니다.",
    blocked: {
      discontinued: "판매 중지 상품",
      notSold: "이 거래처에 판매하지 않는 상품",
    },
    errors: {
      price: (sku: string) =>
        `${sku} 견적 단가를 0 이상 정수(원 · 묶음 하나)로 넣어 주십시오.`,
      untilRequired: "유효기한을 날짜로 넣어 주십시오.",
      untilPast:
        "유효기한은 오늘 이후로 넣어 주십시오(지난 날짜면 거래처가 전환할 수 없습니다).",
      untilMax: (day: string) =>
        `유효기한은 1년 안으로 넣어 주십시오(${day}까지).`,
      replyMax: (max: string) =>
        `담당자 답변은 ${max}자까지입니다. 줄여 주십시오.`,
    },
    converted: {
      title: "전환 현황",
      description:
        "거래처가 이 견적서로 주문했습니다 — 견적서는 더 수정할 수 없습니다",
      order: "전환한 주문",
      at: "전환일",
      status: "주문 상태",
    },
    /** 다시 요청으로 이어진 견적(1.11.0 · 가) */
    requote: {
      title: "다시 요청",
      previousDescription:
        "거래처가 이전 견적과 같은 품목 · 수량으로 다시 요청한 견적입니다",
      nextDescription:
        "거래처가 같은 품목으로 다시 요청했습니다 — 견적서 발송 · 거절은 새 견적에서 합니다",
      previous: "이전 견적",
      previousReason: "이전 견적 거절 사유",
      next: "거래처가 다시 요청한 견적",
    },
    rejected: {
      title: "거절 사유",
      description:
        "거래처가 견적 상세에서 이 사유를 읽습니다 — 거절한 견적은 더 발송할 수 없습니다",
    },
    offer: {
      title: "견적서",
      writable:
        "품목마다 견적 단가(묶음 하나 · 원 · 부가세 별도)를 입력합니다 — 처음 값은 현재 이 거래처에게 보이는 가격입니다",
      converted: "발송한 견적서 — 거래처가 이 단가로 주문했습니다",
      rejected: "거절한 견적 — 견적서를 더 발송할 수 없습니다",
      withdrawn: "거래처가 요청을 취소한 견적 — 견적서를 더 발송할 수 없습니다",
      requoted: "거래처가 다시 요청한 견적 — 견적서는 새 견적에서 발송합니다",
      /** skus = josa(품번 목록, 은/는) */
      blockedWarn: (skus: string) =>
        `${skus} 현재 이 거래처가 살 수 없는 상품입니다 — 견적서를 발송해도 거래처의 주문 전환이 거절됩니다. 거래처 화면에서 판매 가능 상품을 먼저 변경하거나 상품의 판매를 다시 여십시오.`,
      /** skus = josa(품번 목록, 은/는) */
      shortWarn: (skus: string) =>
        `${skus} 재고가 요청 수량보다 적습니다 — 견적서는 발송할 수 있지만, 재고가 들어오기 전에는 거래처가 주문으로 변경하지 못합니다. 재고를 채우거나 거래처와 수량을 맞추십시오.`,
      spec: (spec: string, per: string, unit: string) =>
        `${spec} · 묶음 ${per}${unit} · 요청`,
      bundles: (n: string) => `${n}묶음`,
      current: (won: string, source: string) => `현재 가격 ${won}(${source})`,
      noCurrent: "현재 가격 없음",
      stockShort: (n: string) => `· 재고 ${n}묶음 — 요청보다 적음`,
      priceLabel: (sku: string) => `${sku} 견적 단가`,
      quotedPrice: "견적 단가",
      validUntil: "유효기한",
      untilHelp: "그날 24:00까지 — 지나면 거래처가 전환할 수 없습니다 · 1년 안",
    },
    totals: {
      subtotal: "공급가 합계",
      vat: "부가세",
      total: "합계",
    },
    reply: {
      title: "담당자 답변",
      sent: "발송한 답변입니다 — 거래처 견적 상세에 견적서와 함께 보입니다. 재발송하면 칸의 내용으로 바뀝니다",
      notSent:
        "거래처 견적 상세에 견적서와 함께 보입니다 — 요청 메모에 대한 답변을 남깁니다",
      help: (max: string) => `${max}자까지 · 비워 두면 답변 없이 발송합니다`,
      none: "발송한 답변이 없습니다.",
    },
    /** 떠날 때 안내 창의 글(6차 초안 결정 — 제목 · 단추는 common.leave) */
    leaveBody: "발송하지 않은 견적 단가 · 유효기한 · 담당자 답변은 사라집니다.",
    memo: {
      title: "요청 메모",
      empty: "메모가 없습니다.",
    },
    aside: {
      label: "요청 요약",
      title: "요청",
      account: "거래처",
      grade: "등급",
      requestedAt: "요청일",
      lines: "품목",
      total: "견적 합계",
      none: "아직 없음",
    },
  },
  offerDialog: {
    title: (company: string, again: boolean) =>
      `『${company}』에 견적서를 ${again ? "재발송" : "발송"}하시겠습니까?`,
    lines: "품목",
    total: "합계",
    vatIncluded: "부가세 포함",
    validUntil: "유효기한",
    reply: "담당자 답변",
    none: "없음",
    /** 보내기 전 경고(6차 #10 — 보내기는 막지 않는다) */
    warn: {
      title: "주문으로 바꿀 수 없는 품목이 있습니다",
      label: "주문 전환 경고",
      blocked:
        "판매 중지 · 이 거래처 비공개 품목이 있으면 거래처는 이 견적서를 주문으로 바꿀 수 없습니다.",
      short:
        "재고가 요청 수량보다 적은 품목은 재고가 들어오기 전까지 주문으로 바꿀 수 없습니다.",
      send: "발송은 할 수 있습니다 — 사정을 담당자 답변에 적어 두기를 권합니다.",
      /** 줄 — 「BX-0105 품명 — 재고 12묶음 · 요청 20묶음」 */
      line: (sku: string, name: string, why: string) =>
        `${sku} ${name} — ${why}`,
      stockShort: (stock: string, qty: string) =>
        `재고 부족(재고 ${stock}묶음 · 요청 ${qty}묶음)`,
    },
    overwrite: "발송한 견적서를 이 내용으로 덮습니다.",
    mail: "거래처에 견적서 도착 메일이 갑니다.",
    resend: "재발송",
    send: "발송",
    done: (number: string, again: boolean, won: string) =>
      `${number} 견적서를 ${again ? "재발송" : "발송"}했습니다 — ${won}`,
  },
  rejectDialog: {
    subject: (number: string) => `견적 ${number}`,
    /** subject = josa(「견적 번호」, 을/를) */
    title: (subject: string) => `${subject} 거절하시겠습니까?`,
    body: (company: string) =>
      `『${company}』에 거절 메일이 갑니다. 거절한 견적은 견적서를 더 발송할 수 없습니다(되돌릴 수 없습니다).`,
    reason: "거절 사유",
    help: (min: number, max: number) =>
      `거래처가 견적 상세에서 그대로 읽습니다 · ${min}-${max}자`,
    error: (min: number, max: number) =>
      `거절 사유를 ${min}자 이상 ${max}자 이하로 넣어 주십시오.`,
    action: "거절",
    done: (number: string) => `${number} 견적을 거절했습니다`,
  },
  history: {
    title: "발송 이력",
    description:
      "견적서를 발송할 때마다 1차수 — 최근 차수부터. 거래처도 같은 기록을 봅니다(발송한 관리자는 빼고)",
    empty: "아직 발송한 견적서가 없습니다.",
    round: (no: number) => `${no}차수`,
    latest: " · 최신",
    validUntil: (day: string) => `유효기한 ${day}까지`,
    noSentAt: "발송일시 기록 없음(처음 자료)",
    expand: "펼치기",
    /** 그 차수와 함께 발송한 담당자 답변(1.11.0 · 나) */
    reply: "담당자 답변",
    /** 답변이 없거나 1.11.0 전에 발송해 모르는 차수 */
    noReply: "답변 없음",
    change: (up: boolean, won: string) =>
      `${up ? "▲" : "▼"} 앞 판보다 ${won} ${up ? "인상" : "내림"}`,
  },
} as const
