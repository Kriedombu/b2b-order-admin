// 화면 문구 — 배너 · 기획전. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const banners = {
  meta: "배너 · 기획전",
  title: "배너 · 기획전",
  /** 목록을 읽지 못했을 때 머리 설명 */
  errorDescription:
    "거래처 홈 위쪽에 이 순서로 보입니다. 노출한 배너만 보이고, 기획전은 배너가 가리키는 상품 목록 주소입니다",
  description: (max: number) =>
    `거래처 홈 위쪽에 이 순서로 보입니다. 노출한 배너 앞 ${max}개만 보이고, 기획전은 배너가 가리키는 상품 목록 주소입니다`,
  region: "배너 목록",
  table: "배너 목록",
  add: "배너 추가",
  status: {
    visible: "노출",
    hidden: "미노출",
  },
  columns: {
    position: "순서",
    title: "배너",
    href: "링크",
    visible: "노출",
    actions: "관리",
  },
  menu: {
    label: (title: string) => `『${title}』 더보기`,
    edit: "수정",
    hide: "미노출로 전환",
    showFull: (max: number) => `노출하기(이미 ${max}개 노출 중)`,
    show: "노출하기",
    up: "위로",
    down: "아래로",
    delete: "삭제",
  },
  summary: {
    lead: "거래처 홈에 보이는 배너",
    count: (n: number) => `${n}개`,
    none: " — 노출한 배너가 없으면 거래처 홈의 배너 영역은 비어 보입니다",
    some: (max: number) =>
      ` · 노출한 배너 중 순서가 앞선 ${max}개까지 보입니다`,
    fullLead: (max: number) => `노출은 ${max}개까지입니다 —`,
    over: (visible: number, over: number) =>
      `지금 노출 ${visible}개 중 순서가 뒤인 ${over}개는 거래처 홈에 보이지 않습니다. 하나를 미노출로 바꾸십시오.`,
    full: "다른 배너를 노출하려면 하나를 먼저 미노출로 바꾸십시오.",
  },
  empty: {
    title: "배너가 없습니다.",
    text: "거래처 홈의 배너 영역은 비어 보입니다.",
  },
  toast: {
    hidden: (obj: string) => `${obj} 미노출로 전환했습니다`,
    shown: (obj: string) => `${obj} 노출했습니다`,
    moved: (obj: string, to: number) => `${obj} ${to}번째로 이동했습니다`,
    updated: (obj: string) => `${obj} 수정했습니다`,
    created: (obj: string) => `${obj} 추가했습니다`,
    deleted: (obj: string) => `${obj} 삭제했습니다`,
  },
  dialog: {
    editTitle: (obj: string) => `${obj} 수정하시겠습니까?`,
    newTitle: "배너를 추가하시겠습니까?",
    fields: {
      title: "제목",
      sub: "부제",
      href: "링크",
      visible: "노출",
      visibleOption: "거래처 홈에 노출",
    },
    help: {
      max: (max: number) => `${max}자까지`,
      href: "같은 사이트 주소 — 기획전은 상품 목록 주소(예: /products?category=box · /products?tab=new)",
      visible: "끄면 저장만 하고 거래처 홈에는 보이지 않습니다",
      visibleFull: (max: number) =>
        `노출은 ${max}개까지입니다 — 지금은 저장만 됩니다. 노출하려면 다른 배너를 먼저 미노출로 바꾸십시오`,
    },
    errors: {
      titleMin: (min: number) => `제목은 ${min}자 이상 적어 주십시오.`,
      titleMax: (max: number) => `제목은 ${max}자까지입니다. 줄여 주십시오.`,
      subMax: (max: number) => `부제는 ${max}자까지입니다. 줄여 주십시오.`,
      href: "링크는 같은 사이트 주소로 넣어 주십시오 — /로 시작(예: /products?category=box) · 200자까지.",
      unchanged: "변경된 내용이 없습니다.",
    },
    save: "저장",
    add: "추가",
  },
  del: {
    title: (obj: string) => `${obj} 삭제하시겠습니까?`,
    body: "거래처 홈에서 사라집니다. 잠시 내리려면 삭제하지 말고 더보기의 「미노출로 전환」을 쓰십시오.",
    action: "삭제",
  },
} as const
