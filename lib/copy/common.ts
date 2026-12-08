// 화면 문구 — 공용 — 부품(components/kit · shell · theme · trade · platform) · 연결층 글(lib/api) · 날짜 · 기간 · 셸 밖 쪽(로그인 · 초대 · 오류) · 셸 안 403 · 404. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const common = {
  action: {
    close: "닫기",
    closeDialog: "창 닫기",
    abort: "중단",
    delete: "삭제",
    apply: "반영",
    save: "저장",
    edit: "수정",
    cancel: "취소",
    back: "뒤로",
    retry: "다시 시도",
    search: "검색",
    home: "홈으로",
  },
  unit: { count: "건" },
  all: "전체",
  loading: {
    ellipsis: "불러오는 중…",
    screen: "화면을 불러오는 중입니다.",
    what: (what: string) => `${what} 불러오는 중입니다.`,
  },
  problem: {
    retryLater: "잠시 뒤 다시 시도해 주십시오.",
    forbidden: "이 기능을 쓸 권한이 없습니다.",
  },
  // 쪽 제목(metadata) · 셸 밖 쪽
  page: {
    notFound: "페이지를 찾을 수 없음",
    forbidden: "권한 없음",
    globalError: "오류 · 어드민",
    invite: "초대 수락",
    meFailed: (status: number) =>
      `로그인 상태를 확인하지 못했습니다(${status})`,
  },
  errorFrame: {
    notFound: {
      title: "페이지를 찾을 수 없습니다",
      body: "주소가 바뀌었거나 삭제된 페이지입니다.",
    },
    forbidden: {
      title: "이 페이지를 볼 권한이 없습니다",
      body: "이 페이지에 필요한 권한이 없습니다. 관리자에게 요청하십시오.",
    },
    server: {
      title: "잠시 문제가 생겼습니다",
      body: "다시 시도해도 같으면 관리자에게 알려 주십시오.",
    },
    srCode: (code: string) => `오류 ${code} — `,
  },
  result: { srError: "오류 " },
  csv: {
    tooBig: "파일이 1MB를 넘습니다. 나눠서 올려 주십시오.",
    importForbidden:
      "이 미리 보기는 다른 관리자가 만들었습니다. 파일을 다시 올려 주십시오.",
    notCsv:
      "CSV 파일(.csv)만 업로드할 수 있습니다. 엑셀에서 「CSV」로 저장해 주십시오.",
    chooseLabel: (title: string) => `${title} — CSV 파일 업로드`,
    choose: "CSV 파일 업로드",
    chosen: (name: string) => `선택한 파일: ${name}`,
    noFile: "선택한 파일 없음",
    reading: "읽는 중…",
    unclosedQuote: "따옴표가 닫히지 않은 칸이 있습니다",
  },
  table: {
    more: "더보기",
    loadingLabel: (label: string) => `${label} — 불러오는 중`,
    loadingStatus: (label: string) => `${label}을 불러오는 중입니다`,
  },
  detail: {
    editLabel: (title: string) => `${title} 수정`,
  },
  errorSummary: { hint: "항목을 누르면 그 칸으로 갑니다." },
  filter: {
    applied: "적용된 필터",
    removeOne: (label: string) => `${label} 필터 해제`,
    reset: "필터 초기화",
    result: "결과",
    pick: (label: string) => `${label} 필터`,
  },
  /** 떠날 때 안내(6차 초안 결정 — components/kit/leave-guard.tsx · 링크 · 뒤로) */
  leave: {
    title: "입력한 내용이 사라집니다. 이 화면을 떠나시겠습니까?",
    body: "저장하지 않은 내용은 사라집니다.",
    action: "나가기",
    cancel: "계속 작성",
  },
  form: {
    optional: "(선택)",
    digitsOnly: "숫자만 넣어 주십시오 — 소수점 · 글자는 쓸 수 없습니다.",
    openOptions: (label: string) => `${label} 보기 열기`,
    /** 찾아 고르는 칸의 지우기 단추(6차 #31) */
    clear: (label: string) => `${label} 선택 해제`,
  },
  login: {
    emailRequired: "아이디(이메일)를 입력해 주십시오.",
    emailInvalid: "이메일 형식이 아닙니다. 예: name@example.com",
    passwordRequired: "비밀번호를 입력해 주십시오.",
    title: "로그인",
    description: "아이디와 비밀번호를 입력해 관리 화면에 들어갑니다.",
    email: "아이디(이메일)",
    password: "비밀번호",
    hidePassword: "비밀번호 숨기기",
    showPassword: "비밀번호 보기",
    remember: "로그인 유지",
    forgot: "비밀번호를 잊었으면 최고 관리자에게 문의해 주십시오.",
  },
  pagination: {
    prevPage: "이전 페이지",
    prev: "이전",
    page: (page: number) => `${page} 페이지`,
    nextPage: "다음 페이지",
    next: "다음",
    label: "페이지 이동",
    missing: "없는 페이지 · 전체",
  },
  activity: {
    title: "활동",
    empty: "아직 기록이 없습니다.",
  },
  stat: {
    share: (percent: number) => `전체의 ${percent}%`,
  },
  toast: {
    region: "알림",
    close: "알림 닫기",
  },
  // 조사 「으로/로」 — components/kit/toolbar.tsx ro
  josa: {
    ro: (word: string) => `${word}로`,
    euro: (word: string) => `${word}으로`,
  },
  toolbar: {
    clearSearch: "검색어 지우기",
    sortChange: "— 정렬 변경",
    /** 검색 칸 드롭다운 단추의 숨은 글(1.11.0 · 라) — label = 「검색 칸」 */
    fieldChange: (label: string) => `— ${label} 변경`,
    sort: "정렬",
  },
  password: {
    new: "새 비밀번호",
    confirm: "새 비밀번호 확인",
    newRequired: "새 비밀번호를 입력하십시오.",
    confirmMismatch: "새 비밀번호와 같게 한 번 더 입력하십시오.",
  },
  invite: {
    noToken: {
      title: "쓸 수 없는 초대 링크입니다",
      detail:
        "이 주소에는 초대 정보가 없습니다. 메일의 링크를 다시 눌러 보고, 그래도 안 되면 최고 관리자에게 초대 메일을 재발송해 달라고 요청하십시오.",
    },
    used: {
      title: "이미 쓴 초대 링크입니다",
      detail:
        "이 링크로 비밀번호를 이미 정했습니다. 정한 비밀번호로 로그인하십시오.",
    },
    expired: {
      detail:
        "초대 링크는 발송 후 72시간 동안, 가장 최근에 받은 메일의 링크만 사용할 수 있습니다. 최고 관리자에게 초대 메일을 재발송해 달라고 요청하십시오.",
    },
    toLogin: "로그인하러 가기",
    title: "관리자 비밀번호 설정",
    /** admin = 어드민 이름(lib/admin.ts ADMIN.name — 데모 빌드면 가상 회사) */
    description: (admin: string) =>
      `${admin}에 초대되었습니다. 먼저 비밀번호를 정하십시오 — 초대 메일을 받은 이메일 주소가 로그인 아이디이고, 여기서 정한 비밀번호로 로그인합니다.`,
    reading: "초대 링크를 확인하는 중입니다…",
    noScript:
      "이 페이지는 자바스크립트가 켜져 있어야 비밀번호를 설정할 수 있습니다. 브라우저 설정에서 자바스크립트를 켠 뒤 메일의 링크를 다시 눌러 주십시오.",
    done: "비밀번호를 설정했습니다",
    doneDetail:
      "초대 메일을 받은 이메일 주소와 방금 설정한 비밀번호로 로그인하십시오.",
    submit: "비밀번호 설정",
  },
  shell: {
    toTop: "맨 위로",
    openMenu: "메뉴 열기",
    menu: "메뉴",
    closeMenu: "메뉴 닫기",
    mainMenu: "주 메뉴",
    expandMenu: "메뉴 펼치기",
    collapseMenu: "메뉴 접기",
    breadcrumb: "현재 위치",
    userMenu: "사용자 메뉴",
  },
  theme: {
    system: "시스템 설정",
    light: "라이트",
    dark: "다크",
    label: "화면 모드",
    current: (mode: string) => `화면 모드: ${mode}`,
  },
  /** 은행 칸(components/trade/bank-field.tsx — 설정 입금 계좌 · 담당자 취소 환불 계좌 · 6차 ④ 8) */
  bank: {
    label: "은행",
    otherLabel: "은행 이름",
    other: "기타(직접 입력)",
    placeholder: "은행 선택",
    otherHelp: "목록에 없는 은행 — 「기타: 은행 이름」으로 저장합니다",
    required: "은행을 선택하십시오.",
    otherRequired: "은행 이름을 넣어 주십시오.",
    otherMax: (n: number) => `은행 이름은 ${n}자까지입니다.`,
  },
  trade: {
    maskedNote: "끝 4자리 — 환불 대기가 되면 전체가 보입니다",
    orderNumber: "주문번호",
    amount: "금액",
    transferHint:
      "거래처는 입금자명에 주문번호를 적습니다 — 통장 내역의 입금자명 · 금액과 대조하십시오.",
  },
  // 연결층(lib/api/client.ts) — 백엔드가 내는 글과 같다(한 글자도 바꾸지 않는다)
  api: {
    network: {
      title: "연결이 끊겼습니다",
      detail:
        "네트워크를 확인한 뒤 다시 시도해 주십시오. 입력한 내용은 그대로 있습니다.",
    },
    server: {
      title: "일시적인 오류가 발생했습니다",
      detail:
        "서버에서 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주십시오. 문제가 계속되면 관리자에게 문의해 주십시오.",
    },
    unexpected: {
      title: "요청을 처리하지 못했습니다",
      detail:
        "새로고침한 뒤 다시 시도해 주십시오. 문제가 계속되면 관리자에게 문의해 주십시오.",
    },
  },
  // 로그인 실패 문구(lib/api/messages.ts)
  loginFail: {
    minutes: (n: number) => `${n}분`,
    seconds: (n: number) => `${n}초`,
    wrongCredentials: (remaining: string) =>
      `아이디 또는 비밀번호가 맞지 않습니다${remaining}`,
    remaining: (n: number) => `(남은 시도 ${n}번)`,
    locked: "로그인을 잠시 막았습니다",
    lockedDetail: (wait: string) =>
      `비밀번호를 여러 번 잘못 입력했습니다. ${wait} 뒤 다시 시도하거나, 비밀번호를 잊었으면 최고 관리자에게 문의해 주십시오.`,
    disabled: "사용이 중지된 계정입니다",
    disabledDetail: "다시 쓰려면 최고 관리자에게 요청하십시오.",
    failed: "로그인하지 못했습니다",
  },
  format: {
    won: (n: string) => `${n}원`,
    man: (n: string) => `${n}만`,
  },
  nav: { home: "홈" },
  period: {
    today: "오늘",
    last7: "최근 7일",
    last30: "최근 30일",
    stats: {
      day14: "최근 14일",
      day90: "최근 90일",
      week12: "최근 12주",
      week26: "최근 26주",
      week52: "최근 52주",
      month12: "최근 12개월",
      month24: "최근 24개월",
      month36: "최근 36개월",
    },
    max: {
      day: "일 단위는 92일까지",
      week: "주 단위는 53주까지",
      month: "월 단위는 36개월까지",
    },
    needBoth: "시작일과 종료일을 넣어 주십시오.",
    reversed: "시작일이 종료일보다 늦습니다.",
    future: "종료일은 오늘까지입니다.",
    tooLong: (max: string) => `기간이 너무 깁니다 — ${max}입니다.`,
  },
} as const
