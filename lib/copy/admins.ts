// 화면 문구 — 관리자 계정(목록 · 상세 · 초대). 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const admins = {
  back: "목록",
  list: {
    meta: "관리자 계정",
    title: "관리자 계정",
    description:
      "어드민에 들어오는 사람과 역할을 관리합니다. 비활성화하면 바로 로그인이 끊깁니다.",
    invite: "초대",
    region: "관리자 목록",
    table: "관리자 목록",
    toolbar: "관리자 필터",
    search: "관리자 검색",
    searchPlaceholder: "이름 · 이메일 검색",
    role: "역할",
    status: "상태",
    searchCond: (q: string) => `검색: ${q}`,
    roleCond: (label: string) => `역할: ${label}`,
    statusCond: (label: string) => `상태: ${label}`,
    fakeCond: "상태: 비활성",
    unit: "명",
    columns: {
      name: "이름",
      email: "이메일",
      role: "역할",
      status: "상태",
      lastLoginAt: "마지막 로그인",
    },
    never: "없음",
    empty: {
      page: "이 페이지에는 관리자가 없습니다.",
      none: "조건에 맞는 관리자가 없습니다.",
      firstPage: "첫 페이지로",
      reset: "필터 초기화",
    },
  },
  detail: {
    meta: (name: string) => `${name} · 관리자 계정`,
    skeleton: "관리자",
    roleNote: {
      superAdmin:
        "모든 업무 메뉴 + 관리자 계정(초대 · 역할 · 비활성화) + 감사 기록",
      operator:
        "업무 메뉴 · 내 계정(관리자 계정 · 감사 기록 메뉴는 보이지 않습니다)",
    },
    toast: {
      resent: (name: string) => `${name}님에게 초대 메일을 재발송했습니다`,
      role: (role: string) => `역할을 「${role}」(으)로 변경했습니다`,
      disabled: "비활성화했습니다",
      enabled: "활성화했습니다",
    },
    dialog: {
      roleTitle: (name: string, role: string) =>
        `『${name}』의 역할을 「${role}」(으)로 변경하시겠습니까?`,
      roleBody: (note: string) =>
        `변경하면 다음 화면부터 이렇게 됩니다 — ${note}.`,
      roleAction: "역할 변경",
      resendTitle: (name: string) =>
        `『${name}』에게 초대 메일을 재발송하시겠습니까?`,
      resendBody: (email: string, hours: number) =>
        `${email}로 새 링크를 보냅니다(${hours}시간 동안). 이전에 보낸 링크는 더 이상 사용할 수 없습니다.`,
      resendAction: "재발송",
      disableTitle: (name: string) => `『${name}』을 비활성화하시겠습니까?`,
      disableBody:
        "비활성화하면 바로 로그아웃되고 다시 로그인할 수 없습니다. 기록은 남고, 나중에 활성화할 수 있습니다.",
      disableAction: "비활성화",
      enableTitle: (name: string) => `『${name}』을 활성화하시겠습니까?`,
      enableBody: "다시 로그인할 수 있게 됩니다. 역할은 그대로입니다.",
      enableBodyInvited:
        "로그인한 적이 없는 계정이라 「초대됨」으로 돌아갑니다.",
      enableAction: "활성화",
    },
    actions: {
      role: "역할 변경",
      roleMenu: "역할 변경",
      resend: "초대 메일 재발송",
      enable: "활성화",
      disable: "비활성화",
    },
    self: {
      title: "내 계정입니다",
      before:
        "자기 역할을 내리거나 자기 계정을 비활성화할 수는 없습니다(관리자 계정을 다룰 사람이 없어지지 않게). 필요하면 다른 최고 관리자에게 요청하십시오. 이름 · 비밀번호는",
      link: "내 계정",
      after: "에서 바꿉니다.",
    },
    reviewTool: {
      lead: "검토 도구(검토 모드에서만) —",
      link: "보낸 초대 링크 열기(새 탭)",
      after: "· 로그인하지 않은 창에서 비밀번호를 정해 봅니다",
    },
    account: {
      title: "계정",
      description: "이름은 본인이 내 계정에서 바꿉니다",
      name: "이름",
      email: "이메일",
      role: "역할",
      status: "상태",
      lastLoginAt: "마지막 로그인",
      never: "로그인한 적 없음",
      createdAt: "초대한 날",
    },
    roles: {
      title: "역할이 할 수 있는 일",
      description: "역할은 둘로 고정입니다",
      current: " (현재 역할)",
    },
    recent: {
      label: "최근 활동",
      title: "최근 활동",
      all: "감사 기록에서 모두 보기",
    },
  },
  invite: {
    meta: "관리자 초대",
    crumb: "초대",
    forbidden: "이 기능을 쓸 권한이 없습니다",
    /** 검토 상태 invalid — 목(POST /admins 422)이 같은 값에 돌려주는 글 그대로 */
    reviewErrors: {
      name: "이름을 입력하십시오.",
      email: "이메일은 name@example.com 꼴로 입력하십시오.",
      role: "역할을 선택하십시오.",
    },
    title: "관리자 초대",
    cancel: "취소",
    submit: "초대",
    summary: (n: number) => `고칠 칸이 ${n}개 있습니다`,
    toast: (name: string) => `${name}님에게 초대 메일을 발송했습니다`,
    fields: { name: "이름", email: "이메일", role: "역할" },
    card: {
      title: "초대할 사람",
      description: "이름 · 이메일 · 역할",
    },
    help: {
      name: (max: number) =>
        `${max}자까지. 메뉴 아래 사용자 칸과 감사 기록에 보입니다.`,
      email: "이 주소로 초대 메일이 갑니다. 로그인 아이디가 됩니다.",
      role: "운영자는 관리자 계정 · 감사 기록 메뉴가 보이지 않습니다.",
    },
    placeholder: {
      name: "예: 이도윤",
      email: "name@example.com",
      role: "역할 선택",
    },
    after: {
      title: "초대하면",
      listed: "상태가 「초대됨」으로 목록에 보입니다.",
      link: (hours: number) =>
        `받은 사람이 메일의 링크(${hours}시간 동안 · 한 번만)에서 비밀번호를 정하고 처음 로그인하면 「활성」이 됩니다.`,
      resend: "링크가 만료되면 상세에서 초대 메일을 재발송할 수 있습니다.",
      audit: "초대 내역은 감사 기록에 남습니다.",
    },
    /** 떠날 때 안내 창의 글(제목 · 단추는 common.leave — components/kit/leave-guard.tsx) */
    leave: {
      body: "초대하지 않은 내용은 사라집니다.",
    },
  },
} as const
