// 화면 문구 — 주문 · 배송. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const orders = {
  title: "주문 · 배송",
  /** 「주문」 — 배지 이름표 · 쪽 제목 꼬리 · 뼈대 · 머리 줄 */
  noun: "주문",
  back: "목록",
  /** 조사 함수(josa)에 넘기는 짝 — 「…으로/로」 */
  list: {
    description:
      "주문을 찾아 상세에서 출고 준비 · 송장 등록 · 취소 · 반품 · 환불을 처리합니다. 주문 금액은 주문할 때 정해진 값 그대로입니다.",
    region: "주문 목록",
    fakeCond: "상태: 반품 요청",
    conds: {
      search: (q: string) => `검색: ${q}`,
      account: (name: string) => `거래처: ${name}`,
      status: (label: string) => `상태: ${label}`,
      method: (label: string) => `수단: ${label}`,
      placedAt: (period: string) => `주문일: ${period}`,
      rangeStart: "처음",
      rangeEnd: "오늘",
    },
    exportSummary: {
      filtered: (conds: string) => `필터 적용된 주문(${conds})`,
      all: "전체 주문",
    },
    columns: {
      number: "주문번호",
      companyName: "거래처",
      placedAt: "주문일",
      firstLineName: "상품",
      total: "합계",
      paymentMethod: "결제 수단",
      paymentStatus: "결제 상태",
      status: "주문 상태",
    },
    moreLines: (n: number) => `외 ${n}개`,
    /** 견적에서 온 주문 → 그 견적 상세(1.11.0 · 다 — 번호 없이) */
    quoteOrder: "견적 주문",
    quoteOrderLabel: (order: string, quote: string) =>
      `견적 주문 — 주문 ${order}의 견적 ${quote} 보기`,
    empty: {
      first: {
        title: "주문이 없습니다.",
        text: "거래처가 주문하면 여기에 보입니다.",
      },
      page: "이 페이지에는 주문이 없습니다.",
      firstPage: "첫 페이지로",
      none: "조건에 맞는 주문이 없습니다.",
      reset: "필터 초기화",
    },
    toolbar: {
      label: "주문 필터",
      search: "주문 검색",
      searchPlaceholder: "주문번호 · 상호",
      status: "상태",
      method: "수단",
      placedAt: "주문일",
    },
    unit: "건",
  },
  export: {
    button: "CSV 다운로드",
    title: "주문을 CSV로 다운로드하시겠습니까?",
    /** 걸린 조건 글 뒤에 빈칸 하나 두고 잇는다(사용자 웹과 같은 판의 글 — check-terms LATER와 글자 그대로) */
    body: "— 받는 분 · 연락처 · 주소가 든 개인정보입니다. 내려받은 일은 감사 기록에 남습니다. 파일은 업무에만 쓰고 다 쓰면 지우십시오.",
    password: "내 비밀번호",
    passwordHelp: "개인정보를 다운로드하기 전에 다시 확인합니다",
    /** 건수 상한 안내(1.12.0 · 라 · 6차 #25 — 서버가 1만 건을 넘으면 422 from) */
    limit:
      "한 번에 1만 건까지 다운로드할 수 있습니다 — 넘으면 기간을 나눠 다운로드하십시오.",
    action: "다운로드",
    busy: "주문 CSV를 만드는 중입니다 — 주문이 많으면 시간이 걸립니다.",
    abort: "다운로드 취소",
    passwordRequired: "비밀번호를 넣어 주십시오.",
    /** 비밀번호 다시 확인 창 안(1.11.0 · 사) — 시각은 「2026-11-14 10:20」 */
    reauthOk: (until: string) =>
      `비밀번호를 확인했습니다 — ${until}까지 다시 묻지 않습니다.`,
    aborted: "다운로드를 취소했습니다",
    /** 비밀번호 칸이 아닌 422(거르기 · 건수 상한 등) — 창 안 알림 제목 · 글은 서버 칸 오류 그대로(6차 #25) */
    failed: "다운로드하지 못했습니다",
    done: "주문 CSV를 다운로드했습니다",
  },
  detail: {
    metaTitle: (number: string) => `${number} · 주문`,
    title: (number: string) => `주문 ${number}`,
    payment: "결제",
    adminCreated: (name: string) => ` · 관리자 등록(${name})`,
    lines: {
      title: "주문 품목",
      frozen:
        "주문할 때 정해진 단가입니다 — 현재 가격을 변경해도 이 주문의 금액은 그대로입니다.",
      basis: "단가 근거:",
      quote: "견적서 ",
      basisAdmin: "단가 근거: 관리자가 등록할 때의 거래처 가격",
      basisAccount: "단가 근거: 주문할 때의 거래처 가격",
      columns: {
        name: "상품",
        lineTotal: "금액",
        packPrice: "단가(묶음)",
        quantity: "수량",
        sku: "품번",
      },
      spec: (spec: string, per: string, unit: string) =>
        `${spec} · 묶음 ${per}${unit}`,
      noReturn: " · 반품 불가",
      bundles: (n: string) => `${n}묶음`,
    },
    totals: {
      subtotal: "공급가 합계",
      vat: "부가세",
      shipping: "배송비",
      total: "합계",
    },
    claim: {
      return: "반품 요청",
      staffCancel: "담당자 취소",
      cancel: "취소 요청",
      description:
        "환불 계좌는 개인정보입니다 — 이 화면의 조회 내역이 감사 기록에 남습니다",
      canceledAt: "취소한 때",
      requestedAt: "요청일",
      reason: "사유",
      refundAccount: "환불 계좌",
      cardRefund: "카드 결제 — 결제 취소로 환불",
      none: "없음",
    },
    shipping: {
      title: "배송",
      receiver: "받는 분",
      phone: "연락처",
      address: "주소",
      memo: "배송 요청",
      shipment: "송장",
      track: "택배사 조회",
      newTab: "(새 탭)",
      shippedAt: (at: string) => `출고 ${at}`,
      notYet: "아직 없음",
    },
    memo: {
      title: "관리자 메모",
      description:
        "거래처에게는 보이지 않습니다 — 늦게 들어온 입금을 돌려준 일 같은 사정을 남깁니다",
      empty: "메모가 없습니다.",
      help: (max: number) => `${max}자까지 · 비우고 저장하면 지웁니다`,
      tooLong: (max: number) =>
        `관리자 메모는 ${max}자까지입니다. 줄여 주십시오.`,
      saved: "관리자 메모를 수정했습니다",
      deleted: "관리자 메모를 삭제했습니다",
    },
    history: {
      title: "이력",
      description:
        "상태가 바뀐 때와 송장 수정 · 요청 거절 · 환불 완료 같은 처리",
    },
    aside: {
      label: "결제와 거래처",
      payment: "결제",
      method: "수단",
      status: "결제 상태",
      amount: "금액",
      deadline: "입금 기한",
      until: (day: string) => `${day}까지`,
      depositTo: "입금 계좌",
      paidAt: "결제일",
      refundAmount: "환불 금액",
      refundedAt: "환불일",
      refundedBy: "환불 처리",
      failReason: "실패 사유",
      account: "거래처",
      companyName: "상호",
      manager: "담당자",
      phone: "휴대전화",
      email: "이메일",
    },
  },
  actions: {
    done: {
      confirmTransfer: "입금을 확인했습니다",
      prepare: "출고 준비로 변경했습니다",
      ship: "송장을 등록했습니다 — 출고 완료",
      completeCancel: "취소를 완료했습니다",
      completeReturn: "반품을 완료했습니다 — 환불 대기",
      completeRefund: "환불을 완료했습니다",
      editShipment: "송장을 수정했습니다",
      revertPrepare: "결제 완료로 변경했습니다",
      revertTransfer: "입금 대기로 변경했습니다",
      confirmCard: "카드 결제를 확인했습니다 — 결제 완료",
      cancelOrder: "주문을 취소했습니다",
      rejectClaim: "요청을 거절했습니다",
    },
    claimKind: { return: "반품", cancel: "취소" },
    errors: {
      carrier: "택배사를 선택해 주십시오.",
      trackingNo: "송장 번호는 숫자 · 하이픈 8-20자로 넣어 주십시오.",
      noChange: "변경된 내용이 없습니다.",
      cancelReason: "취소 사유를 2자 이상 300자 이하로 넣어 주십시오.",
      refundAccount:
        "무통장으로 입금된 주문입니다. 환불할 계좌(은행 · 계좌 번호 · 예금주)를 넣어 주십시오.",
      rejectReason: (min: number, max: number) =>
        `거절 사유를 ${min}자 이상 ${max}자 이하로 넣어 주십시오.`,
    },
    ask: {
      confirmTransfer: (n: string) => `${n} 입금을 확인하시겠습니까?`,
      confirmCard: (n: string) => `${n} 카드 결제를 확인하시겠습니까?`,
      cancelOrder: (n: string) => `${n} 주문을 취소하시겠습니까?`,
      rejectClaim: (n: string, kind: string) =>
        `${n} ${kind} 요청을 거절하시겠습니까?`,
      editShipment: (n: string) => `${n} 송장을 수정하시겠습니까?`,
      ship: (n: string) => `${n} 송장을 등록하시겠습니까?`,
      completeCancel: (n: string) => `${n} 취소를 완료하시겠습니까?`,
      completeReturn: (n: string) => `${n} 반품을 완료하시겠습니까?`,
      completeRefund: (n: string) => `${n} 환불을 완료하시겠습니까?`,
      revert: (n: string, label: string) => `${n} — ${label}하시겠습니까?`,
      /** numberEul = eul(주문번호) · toLabel = josa(「행동」, 으로/로) */
      advance: (numberEul: string, toLabel: string) =>
        `${numberEul} ${toLabel} 변경하시겠습니까?`,
    },
    what: {
      /** toStatus = josa(「요청 전 상태」, 으로/로) */
      rejectClaim: (kind: string, toStatus: string) =>
        `${kind} 요청을 거절하면 주문이 ${toStatus} 돌아갑니다. 재고 · 결제는 그대로이고, 거래처에 사유가 담긴 메일이 갑니다. 거래처는 다시 요청할 수 있습니다.`,
      confirmCard: {
        lead: "결제 대행사에 이 주문 번호로 결제를 조회합니다. 승인된 결제가 있고 금액이 주문 합계",
        tail: "와 같으면 「결제 대기 → 결제 완료」로 맞추고 거래처에 메일이 갑니다.",
        mismatch:
          "승인이 없거나 금액이 다르면 아무것도 바뀌지 않습니다 — 결제 대행사 상태를 보여 드립니다. 정리하려면 「주문 취소」를 쓰십시오.",
      },
      cancelOrder: {
        lead: (status: string) =>
          `「${status} → 취소」 — 거래처의 취소 요청 없이 바로 취소합니다(되돌릴 수 없습니다). 재고를 되돌리고 거래처에 사유가 담긴 메일이 갑니다.`,
        transferPaid: (won: string) =>
          `결제는 「환불 대기」가 됩니다 — 아래 계좌로 ${won}을 이체한 뒤 「환불 완료」를 누르십시오.`,
        transferUnpaid: "입금 전이라 결제는 「취소」가 됩니다.",
        cardPaid:
          "결제 대행사에 카드 결제 전액 취소를 요청합니다 — 거절되면 아무것도 바뀌지 않습니다.",
        cardUnpaid:
          "결제 대행사에 이 주문 번호로 결제를 조회해, 승인된 결제가 있으면 전액 취소합니다.",
      },
      confirmTransfer: {
        lead: (manager: string) =>
          `주문자는 ${manager}입니다. 계좌 내역을 확인한 뒤 누르십시오. 주문이 「결제 완료」가 되고 거래처에 입금 확인 메일이 갑니다.`,
        deadline: (day: string) => `입금 기한 ${day}까지`,
        over: "입금 기한이 지났습니다. 자동 취소 전이라 아직 대기입니다 — 기한 안에 들어온 입금인지 계좌 내역의 입금 시각을 확인하십시오.",
      },
      prepare:
        "「결제 완료 → 출고 준비」. 거래처 화면에도 출고 준비로 보입니다. 거래처의 취소는 결제 완료 때부터 「취소 요청」으로만 받습니다(이 단계에서 바뀌지 않습니다).",
      ship: "「출고 준비 → 출고 완료」. 거래처에 송장 번호와 택배사 조회 링크가 메일로 갑니다. 반품 신청 기한은 출고일부터 셉니다.",
      editShipment: (carrier: string, trackingNo: string) =>
        `현재 송장 ${carrier} ${trackingNo}. 상태 · 출고일은 그대로이고 거래처 화면의 송장만 바뀝니다(메일은 다시 가지 않습니다).`,
      completeCancel: {
        lead: (bundles: string, lines: number) =>
          `「취소 요청 → 취소」. 재고 ${bundles}묶음(${lines}개 품목)을 복원하고,`,
        transfer:
          "결제는 「환불 대기」가 됩니다 — 환불 계좌로 이체한 뒤 「환불 완료」를 누르십시오.",
        card: "누르면 결제 대행사(PG사)에 카드 결제 전액 취소를 요청합니다 — 거절되면 아무것도 바뀌지 않습니다.",
      },
      refundAccount: "환불 계좌",
      completeReturn: {
        lead: "「반품 요청 → 반품 완료」. 결제는 「환불 대기」가 됩니다 — 환불",
        transfer: "환불 계좌로 이체한 뒤 「환불 완료」를 누르십시오.",
        card: "「환불 완료」를 누르면 결제 대행사(PG사)에 카드 결제 전액 취소를 요청합니다.",
        stock:
          "회수된 상품의 재고는 검수한 뒤 상품 화면에서 수정하십시오(자동으로 늘지 않습니다).",
      },
      completeRefund: {
        lead: "결제 「환불 대기 → 환불 완료」 ·",
        transfer: "환불 계좌로 이체를 끝낸 뒤 누르십시오.",
        card: "누르면 결제 대행사(PG사)에 카드 결제 전액 취소를 요청합니다. PG사 관리 화면에서 따로 취소하지 마십시오 — 이미 취소했다면 그대로 누르면 됩니다.",
        tail: "주문 상태는 그대로이고 거래처에 환불 완료 메일이 갑니다.",
      },
      revertPrepare:
        "「출고 준비 → 결제 완료」로 변경합니다(잘못 처리했을 때). 이력에 변경 내역이 남고 거래처 화면도 결제 완료로 보입니다.",
      revertTransfer: {
        lead: "「결제 완료 → 입금 대기」로 변경합니다 — 입금 확인한",
        tail: "을 되돌립니다(잘못 누른 입금 확인을 정정할 때만). 입금 기한 안에 다시 확인되지 않으면 자동 취소됩니다.",
      },
    },
    form: {
      carrier: "택배사",
      carrierPlaceholder: "택배사 선택",
      trackingNo: "송장 번호",
      trackingHelp: "숫자 · 하이픈 8-20자",
      rejectReason: "거절 사유",
      rejectHelp: (min: number, max: number) =>
        `거래처가 주문 상세에서 그대로 읽습니다 · 감사 기록에 남습니다 · ${min}-${max}자`,
      cancelReason: "취소 사유",
      cancelHelp: "거래처 메일 · 주문 상세 · 감사 기록에 남습니다 · 2-300자",
      holder: "예금주",
      number: "계좌 번호",
      numberHelp: "숫자 · 하이픈",
    },
    currentStatus: (label: string) =>
      `현재 상태 「${label}」 — 다른 관리자가 먼저 변경했으면 거절되고 새 상태를 보여 드립니다.`,
    reject: "거절",
  },
} as const
