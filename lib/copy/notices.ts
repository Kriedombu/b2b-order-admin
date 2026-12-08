// 화면 문구 — 공지. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const notices = {
  back: "목록",
  list: {
    meta: "공지사항",
    title: "공지사항",
    description:
      "거래처 화면의 「공지사항」(바닥 메뉴)에 보입니다. 고정한 공지는 그 목록 맨 위에 보입니다.",
    write: "글쓰기",
    region: "공지 목록",
    table: "공지 목록",
    toolbar: "공지 필터",
    search: "공지 검색",
    searchPlaceholder: "제목 · 본문",
    searchCond: (q: string) => `검색: ${q}`,
    fakeCond: "검색: 단가",
    unit: "건",
    columns: { title: "제목", publishedAt: "게시일" },
    pinned: "고정",
    empty: {
      first: {
        title: "공지가 없습니다.",
        text: "거래처 화면의 공지사항도 비어 보입니다.",
      },
      page: "이 페이지에는 공지가 없습니다.",
      none: "조건에 맞는 공지가 없습니다.",
      firstPage: "첫 페이지로",
      reset: "필터 초기화",
    },
  },
  form: {
    createMeta: "공지 등록",
    detailMeta: (title: string) => `${title} · 공지`,
    crumbCreate: "글쓰기",
    crumbEdit: "수정",
    titleCreate: "공지 등록",
    titleEdit: "공지 수정",
    delete: "삭제",
    cancel: "취소",
    save: "저장",
    create: "등록",
    card: "공지",
    cardEdit: "게시일은 그대로입니다 — 거래처 화면의 공지가 바로 바뀝니다",
    cardCreate:
      "올리면 게시일은 지금이고 거래처 화면의 공지사항에 바로 보입니다",
    fields: {
      title: "제목",
      body: "본문",
      display: "표시",
      pinned: "맨 위에 고정",
      pinnedHelp: "거래처 공지사항 목록 맨 위에 게시일과 상관없이 보입니다",
    },
    help: {
      title: (max: number) => `${max}자까지`,
      body: (max: number) => `${max}자까지 · 줄바꿈은 그대로 보입니다`,
    },
    errors: {
      titleMin: (min: number) => `제목은 ${min}자 이상 적어 주십시오.`,
      titleMax: (max: number) => `제목은 ${max}자까지입니다. 줄여 주십시오.`,
      bodyMin: (min: number) => `본문은 ${min}자 이상 적어 주십시오.`,
      bodyMax: (max: number) => `본문은 ${max}자까지입니다. 줄여 주십시오.`,
      unchanged: "변경된 내용이 없습니다.",
      summary: (n: number) => `고칠 칸이 ${n}개 있습니다`,
    },
    /** 검토 상태 invalid — 칸 오류 미리 보기에 넣는 제목 */
    invalidTitle: "가",
    toast: {
      updated: "공지를 수정했습니다",
      created: "공지를 등록했습니다",
      deleted: "공지를 삭제했습니다",
    },
    /** 떠날 때 안내 창의 글(제목 · 단추는 common.leave — components/kit/leave-guard.tsx) */
    leave: {
      body: "저장하지 않은 내용은 사라집니다.",
    },
    del: {
      title: (title: string) => `『${title}』 공지를 삭제하시겠습니까?`,
      body: "거래처 화면의 공지사항에서 사라집니다. 되돌릴 수 없습니다 — 다시 알리려면 새로 써야 합니다.",
      action: "삭제",
    },
  },
} as const
