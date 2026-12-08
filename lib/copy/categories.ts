// 화면 문구 — 분류. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const categories = {
  /** 쪽 제목(metadata · 쪽 머리) */
  title: "분류",
  region: "분류 목록",
  add: "분류 추가",
  note: "상품이 있는 분류는 삭제할 수 없습니다 — 그 상품들의 분류를 먼저 변경하십시오. 순서는 더보기의 「위로」 · 「아래로」로 변경합니다.",
  moved: (nameEul: string, to: number) => `${nameEul} ${to}번째로 이동했습니다`,
  columns: {
    position: "순서",
    name: "분류",
    icon: "아이콘",
    products: "상품",
    actions: "관리",
  },
  count: (n: number) => `${n}개`,
  menu: {
    label: (name: string) => `『${name}』 더보기`,
    edit: "수정",
    up: "위로",
    down: "아래로",
    delete: "삭제",
  },
  /** 더하기 · 고치기 창 */
  dialog: {
    nameRequired: "분류 이름을 입력하십시오.",
    iconRequired: "아이콘을 선택해 주십시오.",
    noChange: "변경된 내용이 없습니다.",
    updated: (nameEul: string) => `${nameEul} 수정했습니다`,
    created: (nameEul: string) => `${nameEul} 추가했습니다`,
    editTitle: (nameEul: string) => `${nameEul} 수정하시겠습니까?`,
    newTitle: "분류를 추가하시겠습니까?",
    nameLabel: "분류 이름",
    nameHelp: (max: number) =>
      `${max}자까지 — 거래처 화면의 분류 칩에 보입니다`,
    namePlaceholder: "예: 포장 끈",
    iconPlaceholder: "아이콘 선택",
    iconHelp: "거래처 화면이 그리는 아이콘만 선택할 수 있습니다",
    editNote: (n: number) =>
      `이 분류 상품 ${n}개의 분류 이름이 거래처 화면에서 바로 바뀝니다.`,
    newNote:
      "추가한 분류는 목록 맨 뒤에 놓입니다. 상품 화면에서 이 분류를 선택할 수 있습니다.",
    save: "저장",
    add: "추가",
  },
  /** 지우기 창 */
  remove: {
    title: (nameEul: string) => `${nameEul} 삭제하시겠습니까?`,
    body: "이 분류의 상품이 없습니다. 삭제하면 거래처 화면의 분류 칩과, 판매 가능 상품을 「선택한 분류만」으로 정한 거래처의 선택한 분류에서도 빠집니다.",
    done: (nameEul: string) => `${nameEul} 삭제했습니다`,
  },
} as const
