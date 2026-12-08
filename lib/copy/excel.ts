// 화면 문구 — 엑셀 업로드 · 다운로드. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const excel = {
  /** 쪽 제목(metadata · 쪽 머리) */
  title: "엑셀 업로드 · 다운로드",
  description:
    "CSV로 상품 · 공급가 · 주문을 한꺼번에 등록하거나 수정하고, 상품 · 공급가 · 주문을 다운로드합니다. 양식을 다운로드해 엑셀에서 수정한 뒤 CSV로 저장해 업로드하십시오.",
  tabs: {
    label: "업로드 종류",
    products: "상품",
    prices: "공급가",
  },
  /** 미리보기 표들이 같이 쓰는 열 · 글 */
  columns: {
    line: "줄",
    sku: "품번",
    result: "결과",
    account: "거래처",
    errors: "오류",
  },
  none: "(없음)",
  apply: "반영",
  /** 공급가 · 주문 가져오기의 셋째 단계 */
  chooseStep:
    "「CSV」로 저장해 파일을 선택하면 미리보기가 나옵니다 — 확인한 뒤 「반영」",
  products: {
    kind: {
      new: "신규",
      update: "변경",
      same: "변경 없음",
      error: "오류",
    },
    columns: {
      detail: "변경 내용 · 오류",
    },
    detailNew: "새 상품으로 만듭니다",
    detailSame: "변경되는 항목이 없습니다",
    fileErrors: {
      notCsv:
        "CSV 파일(.csv)만 업로드할 수 있습니다. 엑셀에서 「CSV UTF-8」로 저장해 주십시오.",
      tooBig: "파일이 1MB를 넘습니다. 나눠서 올려 주십시오.",
      notUtf8:
        "이 파일은 UTF-8이 아닙니다 — 엑셀의 「CSV(쉼표로 분리)」는 한국어 Windows에서 다른 인코딩(CP949)으로 저장됩니다. 엑셀에서 「CSV UTF-8(쉼표로 분리)」로 다시 저장해 업로드해 주십시오.",
    },
    title: "상품 일괄 등록",
    cardDescription:
      "품번으로 맞춰 있으면 수정하고 없으면 새로 등록합니다 · 빈 칸은 변경하지 않습니다 · 오류 행이 하나라도 있으면 아무 행도 반영하지 않습니다",
    steps: {
      template: (headers: string) =>
        `양식을 다운로드합니다 — 현재 상품이 든 CSV(머리글 행 「${headers}」)`,
      edit: "엑셀에서 수정하거나 행을 추가해 「CSV UTF-8」로 저장합니다(머리글 행 이름 · 순서는 그대로)",
      choose: "파일을 선택하면 미리보기가 나옵니다 — 확인한 뒤 「반영」",
    },
    templateDownload: "양식 다운로드(현재 상품)",
    chooseFile: "CSV 파일 업로드",
    selectedFile: (name: string) => `선택한 파일: ${name}`,
    noFile: "선택한 파일 없음",
    fileLimits: " · .csv · 1MB · 1,000줄까지",
    reading: (name: string) => `${name} 읽는 중…`,
    previewTitle: (name: string) => `미리보기 — ${name}`,
    counts: (created: string, updated: string, same: string, error: string) =>
      `신규 ${created} · 변경 ${updated} · 변경 없음 ${same} · 오류 ${error}`,
    clear: "삭제",
    blocked: (n: string) =>
      `오류 줄이 ${n}개 있어 반영하지 않습니다 — 파일을 수정해 다시 업로드해 주십시오(오류 행은 표 맨 위).`,
    nothing: "변경되는 상품이 없습니다.",
    previewLabel: "미리보기",
    confirm: {
      title: "미리 본 대로 반영하시겠습니까?",
      body: (created: string, updated: string) =>
        `신규 상품 ${created}개를 등록하고 ${updated}개를 수정합니다. 기본가가 변경되는 상품은 그 상품의 거래처 가격도 변경됩니다(이미 접수된 주문 · 발송한 견적서는 그대로).`,
    },
    done: (created: string, updated: string) =>
      `반영했습니다 — 신규 ${created}개 · 변경 ${updated}개`,
  },
  download: {
    title: "다운로드",
    description:
      "필터를 적용한 채로 다운로드하려면 상품 · 주문 목록 머리의 「CSV 다운로드」를 쓰십시오(현재 필터 그대로)",
    products: "상품 전체",
    prices: "공급가 전체",
    orders: "주문 전체",
    ordersNotAllowed:
      "주문 내려받기는 개인정보(받는 분 · 연락처 · 주소)라 최고 관리자만 할 수 있습니다.",
    ordersSummary: "전체 주문",
  },
  prices: {
    noPrice: "없음",
    columns: {
      detail: "공급가 · 오류",
    },
    removed: "공급가 없앰(할인율 적용)",
    title: "공급가 일괄 변경",
    description:
      "거래처 · 품번으로 맞춰 상품별 공급가를 정하거나 없앱니다 · 오류 행이 하나라도 있으면 아무 행도 반영하지 않습니다 · 거래처마다 가격 조건 판 번호가 오르고 감사 기록에 남습니다",
    steps: {
      template: (headers: string) =>
        `양식을 다운로드합니다 — 머리글 행 「${headers}」. 거래처를 고르면 그 거래처가 살 수 있는 상품 전부(공급가가 없으면 「-」), 고르지 않으면 공급가를 정한 행만 나옵니다`,
      edit: "엑셀에서 「공급가」 칸만 수정합니다 — 숫자(원 · 묶음 하나 · 부가세 별도)는 정함, 「-」는 공급가 없앰(할인율 적용) · 상호 · 품명 칸은 읽지 않습니다. 바꾼 줄만 남겨 올려도 됩니다(바뀌지 않는 줄은 세지 않습니다)",
    },
    templateAccount: {
      label: "양식 거래처",
      all: "전체(공급가를 정한 행)",
      placeholder: "상호 · 사업자등록번호",
      empty: "맞는 거래처가 없습니다.",
    },
    templateDownload: "양식 다운로드(현재 공급가)",
    previewTitle: "공급가 미리보기",
    help: (mb: number, max: string) =>
      `.csv · ${mb}MB · 바뀌는 줄 ${max}줄까지 · 엑셀 「CSV」 그대로`,
    summary: (change: string, same: string, error: string, accounts: string) =>
      `변경 ${change} · 변경 없음 ${same} · 오류 ${error} · 거래처 ${accounts}곳`,
    blocked: (n: string) =>
      `오류 행이 ${n}개 있어 반영하지 않습니다 — 파일을 수정해 다시 업로드해 주십시오(오류 행은 표 맨 위).`,
    nothing: (same: string) =>
      `변경되는 공급가가 없습니다 — 올린 ${same}줄이 모두 현재 공급가와 같습니다.`,
    confirm: {
      title: "미리 본 대로 공급가를 반영하시겠습니까?",
      body: (accounts: string, change: string) =>
        `거래처 ${accounts}곳의 공급가 ${change}행을 변경합니다. 거래처 화면의 가격이 바로 변경되고, 이미 접수된 주문 · 발송한 견적서는 그대로입니다.`,
    },
    done: (accounts: string, changed: string) =>
      `반영했습니다 — 거래처 ${accounts}곳 · 공급가 ${changed}행`,
  },
  orders: {
    /** 탭 이름 · 카드 제목 */
    title: "주문 일괄 등록",
    columns: {
      group: "주문 묶음",
      lines: "품목",
      total: "합계(부가세 포함)",
      groupErrors: "주문 오류",
      skuQty: "품번 · 수량",
    },
    lineCount: (n: string) => `${n}행`,
    groupHasErrors: "오류 행이 있어 등록하지 않습니다",
    groupOk: "등록합니다",
    /** 화면의 작성 예시(6차 #33 — 양식은 머리글 행만 · 예시는 화면에). 칸 차례 = 머리글 행 · 주문 묶음 A 한 주문의 품목 두 행(받는 분부터 메모까지는 첫 행에만) */
    example: {
      caption: "작성 예시 — 주문 묶음 「A」 한 주문의 품목 두 행",
      rows: [
        [
          "A",
          "123-45-67890",
          "BX-0101",
          "2",
          "홍길동",
          "010-0000-0000",
          "06236",
          "서울특별시 강남구 견본로 1",
          "2층",
          "오전 하차",
        ],
        ["A", "123-45-67890", "TP-0301", "1", "", "", "", "", "", ""],
      ],
    },
    /** stamp = 내려받는 때(서울 시각 「2026-11-15-102030」 — 6차 #31 · 같은 날 두 번 받아도 겹치지 않게) */
    templateFileName: (stamp: string) => `주문-일괄-등록-양식-${stamp}.csv`,
    description:
      "거래처를 대신해 주문을 한꺼번에 등록합니다 · 「주문 묶음」이 같은 행이 한 주문 · 단가는 그 거래처의 현재 가격 · 결제는 무통장(입금 대기) · 오류 행이 하나라도 있으면 아무 주문도 등록하지 않습니다",
    steps: {
      template: (headers: string) =>
        `양식을 다운로드합니다 — 머리글 행 「${headers}」만 들어 있습니다(아래 작성 예시를 참고해 둘째 행부터 씁니다)`,
      edit: "한 주문의 품목마다 한 행 · 받는 분부터 메모까지는 묶음 첫 행에 쓰고 다른 행은 비워 둡니다 · 사업자등록번호는 하이픈이 있어도 됩니다 · 우편번호 · 연락처의 앞 0이 엑셀에서 떨어지지 않게 칸 서식을 「텍스트」로 둡니다",
    },
    templateDownload: "양식 다운로드",
    previewTitle: "주문 미리보기",
    help: ".csv · 1MB · 1,000줄 · 200주문까지 · 엑셀 「CSV」 그대로",
    summary: (orders: string, lines: string, error: string) =>
      `주문 ${orders}건 · 품목 ${lines}행 · 오류 ${error}`,
    errorRows: (n: string) => `행 ${n}개`,
    errorOrders: (n: string) => `주문 ${n}건`,
    /** parts = errorRows · errorOrders를 「 · 」로 이은 것 */
    blocked: (parts: string) =>
      `오류가 ${parts} 있어 등록하지 않습니다 — 파일을 수정해 다시 업로드해 주십시오(오류는 표 맨 위).`,
    nothing: "등록할 주문이 없습니다.",
    rowsLabel: "행",
    confirm: {
      title: "미리 본 대로 주문을 등록하시겠습니까?",
      body: (orders: string, lines: string) =>
        `주문 ${orders}건(품목 ${lines}행)을 무통장 · 입금 대기로 등록하고 재고를 차감합니다. 거래처마다 주문 메일이 발송됩니다. 등록한 뒤에는 주문마다 「주문 취소」로 처리합니다.`,
    },
    /** range = 둘 이상이면 「 ~ 마지막 번호」 · 하나면 빈 글 */
    done: (created: string, first: string, range: string) =>
      `등록했습니다 — 주문 ${created}건(${first}${range})`,
    noneCreated: "등록한 주문이 없습니다",
  },
} as const
