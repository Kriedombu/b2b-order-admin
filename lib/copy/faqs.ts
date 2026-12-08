// 화면 문구 — FAQ. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const faqs = {
  meta: "FAQ",
  title: "FAQ",
  description:
    "거래처 화면의 자주 묻는 질문입니다. 분류로 묶여 이 순서로 보입니다",
  region: "FAQ 목록",
  table: "FAQ 목록",
  add: "FAQ 추가",
  columns: {
    position: "순서",
    category: "분류",
    question: "질문",
    actions: "관리",
  },
  menu: {
    label: (question: string) => `『${question}』 더보기`,
    edit: "수정",
    up: "위로",
    down: "아래로",
    delete: "삭제",
  },
  empty: {
    title: "FAQ가 없습니다.",
    text: "거래처 화면의 자주 묻는 질문도 비어 보입니다.",
  },
  toast: {
    moved: (obj: string, to: number) => `${obj} ${to}번째로 이동했습니다`,
    updated: "FAQ를 수정했습니다",
    created: "FAQ를 추가했습니다",
    deleted: "FAQ를 삭제했습니다",
  },
  dialog: {
    editTitle: "FAQ를 수정하시겠습니까?",
    newTitle: "FAQ를 추가하시겠습니까?",
    fields: { category: "분류", question: "질문", answer: "답변" },
    categoryHelp: (list: string) => `있는 분류: ${list} — 같은 글이면 한 묶음`,
    categoryExample: "예: 주문 · 결제 · 배송",
    editNote: "거래처 화면의 FAQ가 바로 바뀝니다.",
    newNote: "추가한 FAQ는 목록 맨 뒤에 놓입니다.",
    /** 「~은/는 N자 이상」의 조사 짝(lib/b2b josa) */
    errors: {
      required: (obj: string) => `${obj} 입력하십시오.`,
      min: (topic: string, min: number) =>
        `${topic} ${min}자 이상 적어 주십시오.`,
      max: (max: number) => `${max}자까지입니다. 줄여 주십시오.`,
      unchanged: "변경된 내용이 없습니다.",
    },
    save: "저장",
    add: "추가",
  },
  del: {
    title: (obj: string) => `${obj} 삭제하시겠습니까?`,
    body: "거래처 화면의 자주 묻는 질문에서 사라집니다.",
    action: "삭제",
  },
} as const
