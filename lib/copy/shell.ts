// 화면 문구 — 어드민 이름 · 메뉴 · 쪽 제목 · 검토 상태 이름(lib/admin.ts — Node 점검 스크립트도 읽는다). 6차 고침 ② 문구 한곳(lib/copy/ · 영역마다 한 파일 · 색인 lib/copy/ko.ts).
// 이 파일은 아무것도 import하지 않는다(Node 점검 스크립트가 바로 읽는다) · 값 끼우기는 함수(부르는 쪽이 숫자 · 날짜를 꾸며 넘긴다) · 문체는 합니다체(pnpm check:copy)
export const shell = {
  /** 회사 이름 한 곳(데모 전환 2026-11-17) — 일반 빌드 · 데모 빌드(NEXT_PUBLIC_DEMO=1)가 고르는 값(lib/admin.ts COMPANY).
   *  둘 다 가상 회사 「대런패키징」(영문 Darren Packaging) — 데모 빌드는 회사 이름이 아니라 데모 띠로 데모임을 드러낸다(pnpm check:demo) */
  company: "대런패키징",
  demoCompany: "대런패키징",
  /** 가상 회사 영문 표기 — 화면에 아직 쓰는 곳 없음(영문이 필요한 자리가 생기면 여기서 읽는다) */
  demoCompanyEn: "Darren Packaging",
  /** 어드민 이름 — 「<회사> 관리」(사이드바 머리 · 쪽 제목 꼬리 · 로그인 · 초대 · manifest) */
  adminName: (company: string) => `${company} 관리`,
  /** 데모 빌드에서만(lib/demo.ts · components/demo/) — 사용자 웹과 같은 글 */
  demo: {
    band: "데모 사이트입니다",
    reset: "매시 정각에 처음 모습으로 돌아갑니다",
    /** 다음 정각까지 남은 분(브라우저 시계) — 셈 전에는 「--」 */
    left: (min: string) => `${min}분 남음`,
    mail: "메일은 보내지 않습니다",
    /** 768 아래 한 줄(띠 글을 줄임 — 사용자 웹 lib/copy/ko.ts componentsSiteDemoBar.jjalbeun과 같은 글) */
    short: (min: string) => `데모 · ${min}분 뒤 처음 모습으로`,
    /** 띠 오른쪽 사용자 웹으로 가는 링크(NEXT_PUBLIC_DEMO_WEB_URL이 있을 때만 — 사용자 2026-11-17 「데모알림 헤더에 어드민과 웹을 오갈 수 있는 얇은 버튼」)
     *  보이는 글 = 링크 이름(좁은 창은 short) · 새 탭 · 체험 거래처 안내는 설명(aria-describedby · title) */
    toWeb: {
      label: "쇼핑몰 화면 보기",
      short: "쇼핑몰",
      hint: "새 탭에서 열립니다. 체험 거래처 계정은 쇼핑몰 로그인 화면에 나옵니다.",
    },
    login: {
      title: "체험 관리자 계정",
      id: "아이디",
      password: "비밀번호",
      note: "여러 방문자가 함께 쓰는 계정입니다. 비밀번호 변경 · 권한 변경 · 비활성화 · 체험 거래처 정지는 데모에서 막혀 있습니다.",
      action: "체험 계정으로 로그인",
    },
    /** 서버 403 DEMO_LOCKED(계약 1.14.0 — code로 가른다) */
    locked: {
      // 사용자 웹 lib/api/messages.ts COMMON DEMO_LOCKED 원문 그대로(2026-11-17 — 두 프론트 같은 글)
      title: "데모에서는 이 기능을 이용할 수 없습니다",
      detail:
        "체험 계정은 여러 방문자가 함께 씁니다. 비밀번호 변경 · 탈퇴처럼 다음 방문자를 막을 수 있는 기능은 데모에서 막혀 있습니다.",
    },
    /** 내 계정 비밀번호 구역 — 데모 빌드에서 미리 */
    password: "데모에서는 체험 관리자의 비밀번호를 바꿀 수 없습니다.",
  },
  nav: {
    group: {
      trade: "거래",
      accounts: "거래처",
      products: "상품",
      support: "고객 지원",
      ops: "운영",
      platform: "관리",
    },
    item: {
      dashboard: "대시보드",
      quotes: "견적",
      orders: "주문 · 배송",
      payments: "결제 · 입금",
      signups: "가입 신청",
      accounts: "거래처 · 가격",
      grades: "등급 · 권한",
      products: "상품 · 재고",
      categories: "분류",
      inquiries: "문의",
      notices: "공지사항",
      faqs: "FAQ",
      banners: "배너 · 기획전",
      stats: "통계",
      excel: "엑셀 업로드 · 다운로드",
      config: "운영 설정",
      admins: "관리자 계정",
      audit: "감사 기록",
    },
  },
  userMenu: {
    me: "내 계정",
    logout: "로그아웃",
  },
  review: {
    state: {
      loading: "로딩",
      error: "오류",
      long: "긴 문자열",
      none: "결과 없음",
      invalid: "칸 오류",
      saveError: "오류(저장 실패)",
      resubmitted: "다시 신청",
      invite: {
        ready: "폼",
        done: "설정함",
        used: "이미 씀",
        expired: "쓸 수 없는 링크",
        error: "오류(연결)",
      },
      signups: {
        empty: "빈 상태(신청 없음)",
        many: "많음(63건)",
        rejected: "거절(이미 처리됨)",
        canceled: "거절(거래처가 신청 취소)",
      },
      accounts: {
        empty: "빈 상태(거래처 없음)",
        many: "많음(57곳)",
      },
      products: {
        empty: "빈 상태(상품 없음)",
        many: "많음(140개)",
        photoFail: "사진 올리기 실패",
        conflict: "사진 충돌(409)",
      },
      quotes: {
        empty: "빈 상태(견적 없음)",
        many: "많음(60건)",
        conflict: "거절(이미 전환됨)",
      },
      orders: {
        empty: "빈 상태(주문 없음)",
        many: "많음(80건)",
        conflict: "거절(다른 곳에서 바뀜)",
        pgFail: "카드 취소 거절",
        pgDown: "결제 대행사 응답 없음",
        pgPaid: "카드 승인 있음",
        pgNone: "카드 승인 없음",
        pgMismatch: "카드 승인 금액 다름",
      },
      payments: {
        empty: "빈 상태(결제 없음)",
        many: "많음(70건)",
        conflict: "거절(이미 확인됨)",
      },
      dashboard: { empty: "빈 상태(처리할 일 0)" },
      inquiries: {
        empty: "빈 상태(문의 없음)",
        many: "많음(45건)",
      },
      notices: { empty: "빈 상태(공지 없음)" },
      faqs: { empty: "빈 상태(FAQ 없음)" },
      banners: {
        empty: "빈 상태(배너 없음)",
        over: "노출 넘침(4개 — 이전 자료)",
      },
      stats: { empty: "빈 상태(기간에 주문 0)" },
      excel: { error: "오류(미리 보기 실패)" },
    },
    screen: {
      adminInvite: "관리자 초대",
      adminDetail: "관리자 상세",
      productCreate: "상품 등록",
      productDetail: "상품 상세",
      excel: "엑셀",
      inquiryDetail: "문의 상세",
      noticeForm: "공지 등록 · 수정",
      quoteDetail: "견적 상세",
      orderDetail: "주문 상세",
      accountDetail: "거래처 상세",
      signupDetail: "가입 신청 상세",
      login: "로그인",
      invite: "초대 수락",
    },
  },
} as const
