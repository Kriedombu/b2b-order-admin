// 화면 문구 — 상품 · 재고. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const products = {
  /** 쪽 제목(metadata · 쪽 머리) */
  title: "상품 · 재고",
  /** 상세 쪽 제목 — name = 품번 품명(못 읽으면 id) */
  detailTitle: (name: string) => `${name} · 상품`,
  /** 쪽 뼈대 · 빵부스러기가 부르는 이름 */
  what: "상품",
  back: "목록",
  /** 상품 등록(목록 단추 · 등록 쪽 제목 · 폼 이름 · metadata) */
  create: "상품 등록",
  /** 칸 · 열 · 항목 이름 */
  fields: {
    sku: "품번",
    product: "상품",
    name: "품명",
    category: "분류",
    spec: "규격",
    material: "재질",
    description: "설명",
    pack: "묶음",
    packPer: "묶음 낱개 수",
    packUnit: "낱개 이름",
    step: "주문 단위",
    stepShort: "단위",
    listPrice: "기본가",
    listPriceFull: "기본가(묶음 하나 · 원 · 부가세 별도)",
    stock: "재고",
    lowStock: "적음 기준",
    status: "상태",
    flags: "표시",
    sale: "판매",
    audience: "공개 대상",
    audienceIds: "공개할 거래처",
  },
  /** 표시 · 판매 배지 */
  badges: {
    stock: (level: string) => `재고 ${level}`,
    discontinued: "판매 중지",
    onSale: "판매 중",
    isNew: "신상품",
    isPick: "추천",
    notReturnable: "반품 불가",
  },
  flags: {
    returnable: "반품 가능",
    returnableHelp:
      "끄면 「반품 불가」로 보이고, 이 상품이 든 주문은 반품 요청을 받지 않습니다",
    isNewHelp: "거래처 홈 · 목록의 「신상품」에 보입니다",
    isPickHelp: "거래처 홈 · 목록의 「추천」에 보입니다",
    discontinued: "판매 중지로 등록",
    discontinuedHelp:
      "켜면 모든 거래처 화면에서 「판매 중지」로 보이고 담을 수 없습니다 — 판매할 때 상세에서 「다시 판매」를 누릅니다",
  },
  /** 공개 대상 칸 · 보기 */
  audience: {
    suspended: (name: string) => `${name}(정지)`,
    search: "거래처 검색",
    searchPlaceholder: "상호 · 사업자등록번호",
    searchHelp: (count: string, max: string) =>
      `고른 거래처 ${count}곳 · 최대 ${max}곳 — 검색은 목록만 좁히고 고른 거래처는 그대로 둡니다`,
    noMatch: "검색에 맞는 거래처가 없습니다.",
    noAccounts: "승인된 거래처가 없습니다.",
  },
  list: {
    description:
      "기본가 · MOQ · 주문 단위 · 재고 · 판매 중지를 관리합니다. 거래처마다 다른 가격은 거래처 화면에서 정합니다.",
    csv: "CSV 다운로드",
    /** 누를 때 알림(7차 #11 — 맨 링크라 시작만) */
    csvStart: "상품 CSV를 다운로드합니다",
    /** 검색 칸을 고르고 찾았을 때만 — 내려받기(adminExportProducts)에는 검색 칸이 없다(6차 G① 「안내만」) */
    csvFieldNote:
      "검색 칸 선택은 CSV 다운로드에 반영되지 않습니다 — 다운로드는 검색어를 모든 칸(품명 · 품번 · 규격)에서 찾습니다.",
    label: "상품 목록",
    conds: {
      q: (v: string) => `검색: ${v}`,
      category: (v: string) => `분류: ${v}`,
      stock: (v: string) => `재고: ${v}`,
      sale: (v: string) => `판매: ${v}`,
    },
    empty: {
      first: {
        title: "아직 상품이 없습니다.",
        text: "상품을 등록하거나 엑셀로 한꺼번에 업로드하십시오.",
      },
      firstPage: "첫 페이지로",
      page: "이 페이지에는 상품이 없습니다.",
      reset: "필터 초기화",
      none: "조건에 맞는 상품이 없습니다.",
    },
    toolbar: "상품 필터",
    search: "상품 검색",
    searchPlaceholder: "품명 · 품번 · 규격",
    unit: "개",
  },
  form: {
    crumb: "등록",
    /** 묶음 낱개 이름의 처음 값 */
    defaultPackUnit: "개",
    /** 검토 상태 invalid의 칸 오류 — 목(POST /admin/products 422)이 같은 값에 돌려주는 글 그대로 */
    reviewErrors: {
      sku: "품번은 대문자 둘 · 하이픈 · 숫자 넷으로 넣어 주십시오(예: BX-0101).",
      name: "품명을 입력하십시오.",
      spec: "규격을 입력하십시오.",
      categoryId: "분류를 목록에서 선택하십시오.",
      moq: "MOQ 3은 주문 단위 2의 배수여야 합니다(예: 단위 2면 MOQ 2 · 4 · 6 …).",
    },
    created: (what: string) => `${what} 등록했습니다`,
    description: "저장한 뒤 상세에서 이미지를 업로드할 수 있습니다",
    cancel: "취소",
    submit: "등록",
    errorSummary: (n: number) => `고칠 칸이 ${n}개 있습니다`,
    basic: {
      title: "기본 정보",
      description:
        "품번은 등록한 뒤 변경할 수 없습니다 — 주문 줄 · 엑셀이 품번으로 상품을 맞춥니다",
    },
    skuPlaceholder: "예: BX-0106",
    skuHelp: "대문자 둘 · 하이픈 · 숫자 넷",
    categoryPlaceholder: "분류 선택",
    namePlaceholder: "예: 택배 박스 6호",
    nameHelp: "100자까지",
    specPlaceholder: "예: 480 × 380 × 340mm",
    specHelp: "규격마다 품번을 따로 만듭니다(한 상품에 옵션을 두지 않습니다)",
    materialPlaceholder: "예: 골판지 B골",
    packPerHelp: "묶음 하나의 낱개 수",
    packUnitHelp: "개 · 장 · 롤 …",
    qty: {
      title: "수량 · 재고 · 가격",
      description:
        "수량은 모두 묶음 수입니다. MOQ는 주문 단위의 배수여야 합니다",
    },
    moqHelp: "한 번에 주문할 수 있는 최소 묶음 수",
    stepHelp: "수량이 맞아야 하는 배수(예: 단위 5 → 10, 15 …)",
    stockHelp: "거래처에는 있음 · 적음 · 없음만 보입니다",
    lowStockHelp: "재고가 이 수 이하면 「적음」",
    listPriceHelp: "상품별 공급가가 없는 거래처는 이 값 × (1 − 할인율)",
    audienceDescription:
      "거래처의 판매 상품 설정과 함께 봅니다 — 고른 거래처라도 그 거래처의 판매 상품에 없으면 보이지 않습니다",
    after: {
      title: "등록하면",
      shown:
        "「전체 상품」으로 정한 거래처와 이 분류를 선택한 거래처에 바로 보입니다. 공개 대상을 「고른 거래처만」으로 하면 그 가운데 고른 거래처에만 보입니다.",
      price:
        "거래처마다 가격은 할인율로 정해지고, 다르게 하려면 거래처 화면에서 상품별 공급가를 정합니다.",
      audit: "만든 일은 감사 기록에 남습니다.",
    },
    /** 떠날 때 안내 창의 글(제목 · 단추는 common.leave — components/kit/leave-guard.tsx) */
    leave: {
      body: "저장하지 않은 내용은 사라집니다.",
    },
  },
  detail: {
    keep: "이미 들어온 주문 · 보낸 견적서의 금액은 바뀌지 않습니다.",
    changePrice: "기본가 변경",
    resume: "다시 판매",
    basic: {
      description: "품번은 변경할 수 없습니다",
      saved: "기본 정보를 수정했습니다",
    },
    qty: {
      title: "수량 규칙",
      description:
        "묶음 수입니다. MOQ는 주문 단위의 배수여야 하고, 거래처의 담기 · 주문서가 이 값으로 수량을 막습니다",
      saved: "수량 규칙을 수정했습니다",
    },
    bundles: (n: string) => `${n}묶음`,
    stock: {
      description:
        "묶음 수입니다. 거래처에는 있음 · 적음 · 없음만 보입니다. 주문이 들어오면 줄고, 취소 · 자동 취소되면 돌아옵니다",
      saved: "재고를 수정했습니다",
      value: (n: string, level: string) => `${n}묶음 · ${level}`,
      low: (n: string) => `${n}묶음 이하`,
      help: "반품으로 돌아온 수량은 검수 뒤 여기서 더합니다",
    },
    audience: {
      description:
        "거래처의 판매 상품 설정과 함께 봅니다 — 좁혀도 이미 장바구니 · 견적함에 담긴 줄은 「주문 불가」로 남습니다",
      saved: "공개 대상을 수정했습니다",
      chosen: (n: string) => `고른 거래처 ${n}곳`,
    },
    flagsSaved: "표시를 수정했습니다",
    aside: {
      title: "가격과 판매",
      offered: "판매 거래처",
      contract: "상품별 공급가",
      places: (n: number) => `${n}곳`,
    },
    price: {
      title: (sku: string, name: string) =>
        `『${sku} ${name}』의 기본가를 변경하시겠습니까?`,
      /** 「기본가 옛 금액 → 새 금액」의 앞 */
      from: "기본가 ",
      affects: (affects: number, contract: number) =>
        `상품별 공급가가 없는 거래처 ${affects}곳의 가격이 변경됩니다(할인율이 있으면 새 기본가에 할인율을 적용). 상품별 공급가를 정한 거래처 ${contract}곳은 그대로입니다.`,
      action: "변경",
      invalid: "기본가는 1원 이상 정수로 넣어 주십시오.",
      same: "바꾼 값이 없습니다. 새 기본가를 넣어 주십시오.",
      done: (won: string) => `기본가를 ${won}으로 변경했습니다`,
    },
    sale: {
      stopTitle: (sku: string, name: string) =>
        `『${sku} ${name}』의 판매를 멈추시겠습니까?`,
      /** what = 『품번 품명』을/를 */
      resumeTitle: (what: string) => `${what} 다시 판매하시겠습니까?`,
      stopBody:
        "모든 거래처 화면에서 「판매 중지」로 보이고 담을 수 없습니다. 장바구니 · 견적함에 담긴 줄은 「주문 불가」로 남고, 그 상품이 든 견적서는 주문으로 변경할 수 없습니다.",
      resumeBody: (n: number) =>
        `판매 가능 상품으로 정한 거래처 ${n}곳이 다시 주문할 수 있습니다.`,
      stopped: "판매를 멈췄습니다",
      resumed: "다시 판매합니다",
    },
  },
  photos: {
    notPhoto: {
      title: "업로드할 수 없는 형식입니다",
      detail:
        "JPG · PNG로 업로드해 주십시오(WebP도 됩니다). 아이폰 사진(HEIC)은 JPG로 변환한 뒤 업로드해 주십시오.",
    },
    unreadable: {
      title: "이미지를 읽지 못했습니다",
      detail:
        "파일이 깨졌거나 이미지가 아닙니다. JPG · PNG로 업로드해 주십시오.",
    },
    fullReason: (limit: number) =>
      `이미지는 ${limit}장까지입니다 — 하나를 삭제하면 더 업로드할 수 있습니다.`,
    moves: {
      up: "위로",
      down: "아래로",
      first: "대표 지정",
    },
    reloaded: "이미지 목록을 새로고침했습니다",
    landed: (landed: number, total: number) =>
      `연결이 끊긴 동안 이미지 ${landed}장이 이미 저장되었습니다(총 ${total}장)`,
    busy: "이미지를 저장하는 중입니다 — 끝난 뒤 다시 눌러 주십시오",
    /** 「이미지 n」 — 조사(eul · josa)는 부르는 쪽이 붙인다 */
    image: (n: number) => `이미지 ${n}`,
    /** img = 「이미지 n」을/를 */
    moved: (img: string, to: number) => `${img} ${to}번째로 이동함`,
    coverSet: (img: string) => `${img} 대표 이미지로 지정함`,
    removed: (img: string, total: number) => `${img} 삭제함(총 ${total}장)`,
    coverNow: (n: number) => ` · 대표는 이미지 ${n}`,
    replaced: (img: string) => `${img} 변경함`,
    uploaded: (img: string, total: number) => `${img} 업로드함(총 ${total}장)`,
    replaceFailed: (img: string) => `${img} 변경하지 못함`,
    /** added = uploadedPart(n) 또는 빈 글 */
    missed: (added: string, missed: number, total: number) =>
      `이미지 ${added}${missed}장 업로드 실패(총 ${total}장)`,
    uploadedPart: (n: number) => `${n}장 업로드 · `,
    overLimit: {
      title: "최대 장수를 넘어 업로드하지 않았습니다",
      detail: (limit: number) =>
        `상품당 사진은 ${limit}장까지입니다. 하나를 뺀 뒤 다시 올려 주십시오.`,
    },
    removeBody:
      "삭제한 이미지는 복구할 수 없습니다(다시 쓰려면 새로 업로드합니다). 거래처 화면에서도 바로 빠집니다.",
    /** img = 「이미지 n」으로/로 */
    removeCoverMoves: (img: string) => ` 대표 이미지가 ${img} 변경됩니다.`,
    title: "이미지",
    description: (px: number) =>
      `대표 이미지가 거래처의 상품 카드 · 장바구니 · 견적함에 보입니다. 첫 이미지가 대표가 되고, 「대표 지정」은 순서를 변경하지 않습니다. JPG · PNG · WebP를 업로드하면 긴 변 ${px}px로 줄여 저장하고, 누를 때마다 바로 저장합니다.`,
    pickAdd: "업로드할 이미지 선택",
    pickReplace: "변경할 이미지 선택",
    upload: "이미지 업로드",
    count: (n: number, limit: number) => `${n} / ${limit}장`,
    reload: "새로고침",
    empty: "이미지가 없습니다. 거래처 화면에는 분류 아이콘이 보입니다.",
    listLabel: (name: string) => `${name} 이미지`,
    alt: (name: string, n: number) => `${name} 이미지 ${n}`,
    cover: "대표",
    replace: "변경",
    replaceLabel: (n: number) => `이미지 ${n} 변경`,
    remove: "삭제",
    removeLabel: (n: number) => `이미지 ${n} 삭제`,
    /** img = 「이미지 n」을/를 */
    removeTitle: (img: string) => `${img} 삭제하시겠습니까?`,
    broken: (alt: string) => `${alt} — 불러오지 못함`,
    failed: "올리지 못함",
    uploading: "올리는 중",
    retry: "다시",
    retryLabel: (file: string) => `${file} 다시 업로드`,
    dismiss: "닫기",
    dismissLabel: (file: string) => `${file} 알림 닫기`,
    moveLabel: (n: number, label: string) => `이미지 ${n} ${label}`,
  },
} as const
