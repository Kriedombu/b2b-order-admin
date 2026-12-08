// 화면 문구 — 등급 · 권한. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const grades = {
  page: {
    title: "등급 · 권한",
    listLabel: "등급 목록",
    add: "등급 추가",
    note: "거래처가 있는 등급과 기본 등급(가입 승인에서 등급을 선택하지 않으면 붙는 등급)은 삭제할 수 없습니다. 권한을 변경하면 그 등급 거래처 모두에 바로 적용됩니다.",
  },
  perms: {
    quote: {
      label: "견적 요청",
      help: "견적함에 담아 견적을 요청할 수 있습니다",
    },
    card: {
      label: "카드 결제",
      help: "주문을 카드(PG)로 결제할 수 있습니다",
    },
    transfer: {
      label: "무통장 입금",
      help: "주문을 무통장 입금으로 낼 수 있습니다(입금 기한 안에 담당자가 확인)",
    },
    yes: "있음",
    no: "없음",
  },
  columns: {
    name: "등급",
    accounts: "거래처",
    actions: "관리",
  },
  accountCount: (n: number) => `${n}곳`,
  menu: {
    edit: "수정",
    delete: "삭제",
    label: (name: string) => `『${name}』 더보기`,
  },
  dialog: {
    errors: {
      name: "등급 이름을 입력하십시오.",
      payment:
        "결제 수단(카드 · 무통장)을 하나는 선택하십시오. 둘 다 없으면 이 등급 거래처가 주문할 수 없습니다.",
      unchanged: "변경된 내용이 없습니다.",
    },
    edited: (nameEul: string) => `${nameEul} 수정했습니다`,
    added: (nameEul: string) => `${nameEul} 추가했습니다`,
    changed: (from: string, to: string) => `이용 권한 ${from} → ${to}`,
    editTitle: (nameEul: string) => `${nameEul} 수정하시겠습니까?`,
    addTitle: "등급을 추가하시겠습니까?",
    nameLabel: "등급 이름",
    nameHelp: (max: number) =>
      `${max}자까지 — 거래처 목록 · 승인 창에 보입니다`,
    namePlaceholder: "예: D 등급",
    permsLabel: "이용 권한",
    appliesNow: (n: number) => `이 등급 거래처 ${n}곳에 바로 적용됩니다.`,
    keepsPast: "이미 낸 주문 · 보낸 견적서는 그대로입니다.",
    addNote:
      "추가한 등급은 목록 맨 뒤에 놓이고, 가입 승인 · 거래처 화면에서 선택할 수 있습니다.",
    save: "저장",
    add: "추가",
  },
  delete: {
    title: (nameEul: string) => `${nameEul} 삭제하시겠습니까?`,
    body: "이 등급인 거래처가 없습니다. 삭제하면 가입 승인 · 거래처 화면의 등급 선택에서 빠집니다.",
    action: "삭제",
    done: (nameEul: string) => `${nameEul} 삭제했습니다`,
  },
} as const
