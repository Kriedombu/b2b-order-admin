// 화면 문구 — 거래처. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const accounts = {
  /** 쪽 제목(metadata · 쪽 머리) */
  title: "거래처 · 가격",
  back: "목록",
  /** 칸 이름(표 열 · 상세 줄 · 창 칸) */
  fields: {
    companyName: "상호",
    status: "상태",
    bizNo: "사업자등록번호",
    manager: "담당자",
    grade: "등급",
    discountRate: "할인율",
    listPrice: "기본가",
    contractPrice: "상품별 공급가",
    offer: "판매 상품",
    ceo: "대표자",
    address: "주소",
    companyPhone: "회사 전화",
    mobile: "휴대전화",
    email: "이메일",
    loginId: "로그인 아이디",
    bizCert: "사업자등록증",
  },
  filter: {
    search: (q: string) => `검색: ${q}`,
    grade: (name: string) => `등급: ${name}`,
    status: (label: string) => `상태: ${label}`,
    view: (label: string) => `보기: ${label}`,
    reset: "필터 초기화",
  },
  /** 이미 들어온 주문 · 견적서는 그대로(MA03 · R22) */
  keep: "이미 들어온 주문 · 보낸 견적서의 금액은 바뀌지 않습니다.",
  reload: "새로고침",
  count: (n: number) => `${n}개`,
  list: {
    description:
      "거래처마다 등급 · 할인율 · 판매 가능 상품 · 상품별 공급가를 설정합니다. 가격을 변경해도 이미 들어온 주문 금액은 바뀌지 않습니다.",
    region: "거래처 목록",
    /** 검토 상태 none — 보이기용 걸린 조건 */
    fakeCond: "등급: C 등급",
    offeredCount: (n: number) => `(${n}개)`,
    empty: {
      first: {
        title: "아직 거래처가 없습니다.",
        text: "가입 신청을 승인하면 거래처가 됩니다.",
      },
      firstAction: "가입 신청 보기",
      page: "이 페이지에는 거래처가 없습니다.",
      pageAction: "첫 페이지로",
      none: "조건에 맞는 거래처가 없습니다.",
    },
    toolbar: {
      label: "거래처 필터",
      search: "거래처 검색",
      placeholder: "상호 · 사업자번호 · 담당자 · 이메일",
    },
    unit: "곳",
  },
  detail: {
    metaTitle: (name: string) => `${name} · 거래처`,
    skeleton: "거래처",
    perm: {
      quote: "견적 요청",
      card: "카드 결제",
      transfer: "무통장 입금",
      none: "이용 권한 없음",
    },
    head: {
      bizNo: (bizNo: string) => `사업자 ${bizNo}`,
      resume: "정지 해제",
      suspend: "정지",
      pricing: "등급 · 할인율 변경",
    },
    suspended: {
      title: "거래가 정지된 거래처입니다",
      reasonLabel: "사유 —",
      at: (at: string) => `· 정지 ${at}`,
      body: "거래처는 로그인 · 주문 · 견적을 할 수 없습니다. 진행 중 주문의 입금 확인 · 출고 · 환불은 그대로 처리합니다.",
    },
    prices: {
      title: "상품별 가격",
      description:
        "현재 이 거래처에게 보이는 가격과 적용 기준(상품별 공급가 → 기본가 × (1 − 할인율), 원 미만 버림 → 기본가). 거래처 화면에는 적용 기준이 보이지 않습니다. 공급가 · 판매는 행의 ⋯에서 변경합니다",
      offerAction: "판매 상품 변경",
    },
    company: {
      title: "회사 · 담당자",
      description:
        "담당자 연락처 · 사업자등록증은 개인정보입니다 — 조회 내역이 감사 기록에 남습니다. 담당자 정보는 거래처가 마이페이지에서 수정합니다",
      edit: "회사 정보 수정",
      bizNoFixed: "변경할 수 없음 — 다른 사업자면 새로 가입",
      openNewTab: "새 탭에서 열기",
      openNewTabSr: "(사업자등록증 · 새 탭)",
      bizCertSuperOnly: "파일은 최고 관리자만 열 수 있습니다",
      /** 등록증 교체(1.11.0 · 아 — 최고 관리자만) */
      replace: "등록증 교체",
      replaceLabel: "사업자등록증 교체",
      noFile: "파일 없음",
    },
    tax: {
      title: "세금계산서 정보",
      description:
        "거래처가 마이페이지에서 적습니다 — 여기서는 조회만 됩니다(자동 발행은 다음 단계)",
      businessType: "업태",
      businessItem: "종목",
      email: "받는 메일",
      empty:
        "거래처가 아직 적지 않았습니다. 세금계산서가 필요하면 거래처에게 마이페이지 「세금계산서 정보」를 적어 달라고 알려 주십시오.",
    },
    aside: {
      label: "가격 조건과 최근 주문",
      title: "가격 조건",
      contractPrice: "공급가",
      contractCount: (n: number) => `상품 ${n}개`,
      offered: (offer: string, offered: number, total: number) =>
        `${offer} · ${offered}/${total}개`,
      withDiscontinued: "(판매 중지 포함)",
    },
    orders: {
      title: "최근 주문",
      all: "주문 전체 보기",
      empty: "아직 주문이 없습니다.",
    },
    /** 등급 · 할인율 바꾸기 창 */
    pricing: {
      noChange:
        "변경된 내용이 없습니다. 등급이나 할인율을 변경한 뒤 저장하십시오.",
      saved: "가격 조건을 변경했습니다 — 적용가 표에 바로 반영됩니다",
      gradeChange: (from: string, to: string, perm: string) =>
        `등급 ${from} → ${to}(이용 권한 — ${perm})`,
      noGrade: "없음",
      rateChange: (from: string, to: string, n: number) =>
        `할인율 ${from} → ${to} — 상품별 공급가가 없는 판매 상품 ${n}개의 가격이 변경됩니다`,
      title: (name: string) =>
        `『${name}』의 등급 · 할인율을 변경하시겠습니까?`,
      gradePlaceholder: "등급 선택",
      gradeHelp: (perm: string) => `이용 권한 — ${perm}`,
      rateLabel: "할인율(%)",
      rateHelp:
        "0 이상 100 미만 · 소수 둘째 자리까지(예: 7.5). 0이면 할인 없음 — 상품별 공급가가 있는 상품에는 쓰이지 않습니다",
      action: "변경",
    },
  },
  /** 상품별 가격 표(prices-table) */
  prices: {
    columns: {
      sku: "품번",
      product: "상품",
      price: "적용가",
      source: "근거",
      offered: "판매",
      actions: "관리",
    },
    offered: "판매",
    notOffered: "안 함",
    discontinued: "판매 중지",
    /** 판매 안 함인 까닭 배지(1.13.0 · 7차 10 — AccountPriceRow.blockedBy) */
    blockedBy: {
      restricted: "판매 제한",
      out_of_category: "분류 밖",
      audience: "공개 대상 밖",
    },
    actions: {
      set: "공급가 설정",
      edit: "공급가 수정",
      clear: "공급가 삭제",
      block: "판매 제한",
      open: "제한 해제",
    },
    rowMenu: (sku: string, name: string) =>
      `『${sku} ${name}』 가격 · 판매 더보기`,
    byCategory: "분류로 정함",
    toolbar: {
      label: "상품 가격 필터",
      search: "상품 검색",
      placeholder: "품명 · 품번 · 규격",
      view: "보기",
    },
    empty: "조건에 맞는 상품이 없습니다.",
    unit: "개",
  },
  /** 가격 창(pricing-dialogs) */
  pricingDialog: {
    now: (grade: string, rate: string) =>
      `지금 조건 — 등급 「${grade}」 · 할인율 ${rate}`,
    impact: {
      dropped: (n: number) => `판매 제한 ${n}개가 지워집니다`,
      lines: (cart: number, basket: number, quotes: number) =>
        `장바구니 ${cart}줄 · 견적함 ${basket}줄 · 견적 ${quotes}건에 영향`,
      loading: "장바구니 · 견적에 미치는 영향을 확인하는 중입니다…",
      failed: "영향 수를 불러오지 못했습니다 — 변경은 그대로 할 수 있습니다.",
    },
    product: {
      invalid:
        "공급가는 1원 이상 정수(묶음 하나 · 부가세 별도)로 넣어 주십시오.",
      same: "바꾼 값이 없습니다. 새 공급가를 넣어 주십시오.",
      setDone: (sku: string, won: string) =>
        `${sku} 공급가를 ${won}으로 설정했습니다`,
      clearDone: (sku: string, source: string, won: string) =>
        `${sku} 공급가를 삭제했습니다 — ${source} 가격 ${won}`,
      blockDone: (skuEul: string) => `${skuEul} 이 거래처에 판매하지 않습니다`,
      openDone: (skuEul: string) => `${skuEul} 이 거래처에 다시 판매합니다`,
      setNewTitle: (name: string) => `${name}의 공급가를 설정하시겠습니까?`,
      setEditTitle: (name: string) => `${name}의 공급가를 수정하시겠습니까?`,
      clearTitle: (name: string) => `${name}의 공급가를 삭제하시겠습니까?`,
      blockTitle: (nameEul: string) =>
        `${nameEul} 이 거래처에 판매하지 않으시겠습니까?`,
      openTitle: (nameEul: string) =>
        `${nameEul} 이 거래처에 다시 판매하시겠습니까?`,
      setInfo: (list: string, applied: string, source: string) =>
        `기본가 ${list} · 적용가 ${applied}(${source})`,
      amountLabel: "공급가(묶음 하나 · 원 · 부가세 별도)",
      amountHelp: (pack: string) =>
        `이 거래처에만 이 값이 보입니다 — 할인율보다 먼저 적용됩니다(묶음 하나 = ${pack})`,
      setPreview: (won: string) => `적용가 ${won} →`,
      clearBefore: (won: string) => `적용가 ${won}(상품별 공급가) →`,
      clearAfter: (source: string) => `(${source})으로 돌아갑니다.`,
      blockBody:
        "이 거래처의 상품 목록 · 검색에서 사라지고, 장바구니 · 견적함에 담긴 줄은 「주문 불가」로 남습니다. 그 상품이 든 견적서는 주문으로 변경할 수 없습니다.",
      blockKeepsPrice: " 정해 둔 공급가는 남지만 쓰이지 않습니다.",
      openBody: (won: string, source: string) =>
        `이 거래처의 상품 목록 · 검색에 다시 보이고 적용가 ${won}(${source})으로 주문할 수 있습니다.`,
      save: "저장",
      clear: "삭제",
    },
    offer: {
      noCategory: "분류를 하나 이상 선택하십시오.",
      noChange: "변경된 내용이 없습니다.",
      done: (n: number) => `판매 가능 상품을 변경했습니다 — ${n}개`,
      title: (name: string) =>
        `『${name}』의 판매 가능 상품을 변경하시겠습니까?`,
      label: "판매 가능 상품",
      all: "전체 상품",
      allHelp:
        "새로 등록한 상품도 바로 열립니다. 제한할 상품은 가격 표의 행에서 「판매 제한」으로 선택합니다",
      categories: "선택한 분류만",
      categoriesHelp:
        "선택한 분류의 상품만 보입니다. 그 분류에 새 상품을 등록하면 바로 열립니다",
      category: "분류",
      categoryOption: (name: string, n: number) => `${name}(${n}개)`,
      countBefore: (n: number) => `판매 상품 ${n}개 →`,
      /** 바꾼 뒤 수를 서버에서 읽는 중 · 못 읽음(1.11.0 · 자) */
      countPending: "…",
      countUnknown: "—",
      countTail:
        ". 빠지는 상품의 장바구니 · 견적함 줄은 「주문 불가」로 남습니다.",
    },
  },
  /** 사업자등록증 교체 창(1.11.0 · 아 — biz-cert-dialog) */
  bizCertDialog: {
    title: (name: string) => `『${name}』의 사업자등록증을 교체하시겠습니까?`,
    body: "새 파일로 변경합니다. 이전 파일은 삭제하지 않고, 이전 · 새 파일 이름과 사유가 감사 기록에 남습니다.",
    file: "새 사업자등록증",
    choose: "파일 선택",
    noFile: "선택한 파일 없음",
    chosen: (name: string, size: string) => `${name}(${size})`,
    help: "JPG · PNG · 4MB까지",
    fileRequired: "사업자등록증 파일(JPG · PNG)을 선택해 주십시오.",
    fileTooBig: "파일이 4MB를 넘습니다. 크기를 줄여 다시 올려 주십시오.",
    fileType:
      "JPG · PNG 사진만 올릴 수 있습니다. 사진 파일을 선택해 다시 올려 주십시오.",
    reason: "수정 사유",
    reasonHelp: "2-200자 · 감사 기록에 남습니다",
    reasonInvalid:
      "수정 사유를 2-200자로 적어 주십시오(예: 사업자등록증 재발급본을 메일로 받음). 감사 기록에 남습니다.",
    action: "교체",
    done: (name: string) => `『${name}』의 사업자등록증을 교체했습니다`,
  },
  /** 회사 정보 고치기 창(company-dialog) */
  companyDialog: {
    required: (labelEul: string) => `${labelEul} 적어 주십시오.`,
    tooLong: (max: number) => `${max}자까지입니다. 줄여 주십시오.`,
    noChange:
      "변경된 내용이 없습니다. 수정할 칸을 변경한 뒤 「수정」을 누르십시오.",
    reasonInvalid:
      "수정 사유를 2-200자로 적어 주십시오(예: 사업자등록증 재발급본을 메일로 받음).",
    done: (name: string) =>
      `『${name}』의 회사 정보를 수정했습니다 — 감사 기록에 사유와 함께 남았습니다`,
    title: (name: string) => `『${name}』의 회사 정보를 수정하시겠습니까?`,
    maxHelp: (max: number) => `${max}자까지`,
    reasonLabel: "수정 사유",
    reasonHelp:
      "감사 기록에 남습니다 — 수정 근거(예: 거래처 문의 · 받은 사업자등록증)",
    nameNote:
      "주문 · 견적 · 결제 목록의 상호도 새 이름으로 보입니다(이미 들어온 주문의 금액 · 배송지는 그대로).",
    fixedNote:
      "사업자등록번호는 변경할 수 없고(다른 사업자면 새로 가입), 담당자 정보는 거래처가 마이페이지에서 수정합니다.",
    action: "수정",
  },
  /** 정지 · 정지 해제 창(suspend-dialogs) */
  suspendDialog: {
    reasonInvalid: (min: number, max: number) =>
      `정지 사유를 ${min}-${max}자로 적어 주십시오. 거래처 상세 머리와 감사 기록에 남습니다.`,
    done: (name: string) => `『${name}』 거래를 정지했습니다`,
    title: (name: string) => `『${name}』 거래처를 정지하시겠습니까?`,
    reasonLabel: "정지 사유",
    reasonPlaceholder: "예: 잘못 승인한 거래처 — 사업자등록증 번호 다름",
    reasonHelp: (min: number, max: number) =>
      `거래처 상세 머리와 감사 기록에 남습니다(${min}-${max}자)`,
    effects: {
      logout:
        "거래처는 바로 로그아웃되고, 다시 로그인하거나 주문 · 견적을 할 수 없습니다.",
      ongoing: "진행 중 주문의 입금 확인 · 출고 · 환불은 그대로 처리합니다.",
      bizNo:
        "사업자등록번호는 그대로 남아 같은 번호로 새로 가입할 수 없습니다. 「정지 해제」로 되돌릴 수 있습니다.",
    },
  },
  resumeDialog: {
    done: (name: string) => `『${name}』 정지를 해제했습니다`,
    title: (name: string) => `『${name}』의 정지를 해제하시겠습니까?`,
    body: "거래처가 다시 로그인해 주문 · 견적을 할 수 있습니다. 등급 · 가격 조건 · 판매 상품은 정지 전 그대로입니다.",
  },
} as const
