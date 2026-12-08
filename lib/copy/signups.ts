// 화면 문구 — 가입 신청. 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const signups = {
  /** 쪽 제목(metadata · 쪽 머리 · 읽는 중 뼈대) */
  title: "가입 신청",
  back: "목록",
  /** 칸 이름(표 열 · 상세 줄) */
  fields: {
    companyName: "상호",
    bizNo: "사업자등록번호",
    manager: "담당자",
    appliedAt: "신청일",
    status: "상태",
    ceo: "대표자",
    address: "사업장 주소",
    phone: "전화",
    name: "이름",
    mobile: "휴대전화",
    email: "이메일",
    loginId: "로그인 아이디",
    grade: "등급",
  },
  filter: {
    search: (q: string) => `검색: ${q}`,
    status: (label: string) => `상태: ${label}`,
    reset: "필터 초기화",
  },
  /** 다시 신청 표시 — 반려 뒤 고쳐 다시 낸 건(A2) */
  resubmitted: "다시 신청",
  list: {
    description:
      "사업자 정보와 사업자등록증을 확인해 승인하거나, 보완할 내용을 입력해 반려합니다. 승인하면 바로 거래처가 됩니다.",
    region: "가입 신청 목록",
    /** 검토 상태 none — 보이기용 걸린 조건 */
    fakeCond: "상태: 반려",
    empty: {
      first: {
        title: "처리할 가입 신청이 없습니다.",
        text: "거래처가 가입을 신청하면 여기에 보입니다.",
      },
      page: "이 페이지에는 가입 신청이 없습니다.",
      pageAction: "첫 페이지로",
      none: "조건에 맞는 가입 신청이 없습니다.",
    },
    toolbar: {
      label: "가입 신청 필터",
      search: "가입 신청 검색",
      placeholder: "상호 · 사업자번호 · 담당자 · 이메일",
    },
    unit: "건",
  },
  detail: {
    metaTitle: (name: string) => `${name} · 가입 신청`,
    perm: {
      quote: "견적 요청",
      card: "카드 결제",
      transfer: "무통장 입금",
      none: "이용 권한 없음",
    },
    toList: "목록으로",
    applied: (at: string) => `신청 ${at}`,
    reject: "반려",
    approve: "승인",
    rejected: {
      title: "반려한 신청입니다",
      reasonLabel: "사유 —",
      body: "거래처가 가입 상태 화면에서 사유를 보고 고쳐 다시 신청하면 승인 대기로 돌아옵니다.",
    },
    company: {
      title: "사업자 정보",
      description:
        "사업자등록번호는 형식만 확인했습니다 — 진위는 사업자등록증으로 확인해 주십시오",
    },
    manager: {
      title: "담당자",
      description: "개인정보입니다 — 조회 내역이 감사 기록에 남습니다",
    },
    cert: {
      title: "사업자등록증",
      description: "파일 조회 내역도 감사 기록에 남습니다",
      open: "새 탭에서 열기",
      openSr: "(사업자등록증 · 새 탭)",
    },
    aside: {
      title: "처리",
      previousReject: "지난 반려",
      note: "승인하면 같은 계정으로 거래처가 되고 판매 가능 상품이 모두 열립니다. 등급 · 판매 상품 · 가격은 거래처 화면에서 바꿉니다. 승인 · 반려를 거래처에게 메일로 알립니다.",
    },
    /** 승인 창 */
    approveDialog: {
      done: (nameEul: string) => `${nameEul} 승인했습니다 — 이제 거래처입니다`,
      title: (nameEul: string) => `${nameEul} 거래처로 승인하시겠습니까?`,
      gradePlaceholder: "등급 선택",
      gradeHelp: (perm: string) => `이 등급의 이용 권한 — ${perm}`,
      rateLabel: "할인율(%)",
      rateHelp:
        "0 이상 100 미만 · 소수 둘째 자리까지(예: 7.5). 0이면 할인 없음 — 승인한 뒤에도 거래처 화면에서 변경할 수 있습니다",
      body: "승인하면 바로 거래처 가격으로 주문 · 견적을 쓸 수 있고, 판매 가능 상품은 모두 열립니다. 거래처에게 승인 메일을 보냅니다.",
    },
    /** 반려 창 */
    rejectDialog: {
      reasonShort: (min: number) =>
        `반려 사유를 ${min}자 이상 적어 주십시오. 거래처가 이 글을 그대로 읽고 고쳐 다시 신청합니다.`,
      done: (nameEul: string) => `${nameEul} 반려했습니다`,
      title: (name: string) => `『${name}』의 가입 신청을 반려하시겠습니까?`,
      reasonLabel: "반려 사유",
      reasonPlaceholder:
        "예: 사업자등록증의 번호가 신청한 번호와 다릅니다. 확인해 다시 신청해 주십시오.",
      reasonHelp: (min: number, max: number) =>
        `거래처가 가입 상태 화면에서 이 글을 그대로 읽습니다 — 무엇을 고쳐 다시 신청할지 적어 주십시오(${min}-${max}자)`,
      body: "반려하면 거래처에게 사유를 메일로 알립니다. 거래처는 고쳐 다시 신청할 수 있습니다.",
    },
  },
} as const
