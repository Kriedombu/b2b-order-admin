// 화면 문구 — 감사 기록. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const audit = {
  title: "감사 기록",
  description:
    "누가 · 언제 · 무엇을 했는지 남은 기록입니다. 기록은 수정하거나 삭제할 수 없습니다.",
  listLabel: "감사 기록 목록",
  field: {
    at: "시각",
    actor: "작업자",
    action: "작업",
    target: "대상",
    summary: "내용",
    period: "기간",
  },
  cond: {
    actor: (name: string) => `작업자: ${name}`,
    target: (name: string) => `대상: ${name}`,
    action: (label: string) => `작업: ${label}`,
    period: (period: string) => `기간: ${period}`,
    start: "처음",
    today: "오늘",
  },
  targetOnly: {
    label: (target: string) => `이 대상만 보기: ${target}`,
    text: "이 대상만 보기",
  },
  empty: {
    first: "아직 남은 기록이 없습니다.",
    page: "이 페이지에는 기록이 없습니다.",
    toFirstPage: "첫 페이지로",
    none: "조건에 맞는 기록이 없습니다.",
  },
  toolbar: "감사 기록 필터",
  exportButton: "CSV 다운로드",
  allRecords: "전체 기록",
  export: {
    title: "감사 기록을 CSV로 다운로드하시겠습니까?",
    body: (summary: string) =>
      `${summary} — 관리자 이메일 · 거래처 이름이 든 기록입니다. 한 번에 1만 줄까지 다운로드할 수 있고, 다운로드한 일은 감사 기록에 남습니다.`,
    password: "내 비밀번호",
    help: "다운로드하기 전에 비밀번호를 다시 확인합니다",
    action: "다운로드",
    busy: "감사 기록 CSV를 만드는 중입니다.",
    passwordRequired: "비밀번호를 넣어 주십시오.",
    /** 비밀번호 다시 확인 창 안(1.11.0 · 사) */
    reauthOk: (until: string) =>
      `비밀번호를 확인했습니다 — ${until}까지 다시 묻지 않습니다.`,
    failed: "내려받지 못했습니다",
    done: "감사 기록 CSV를 다운로드했습니다",
  },
} as const
