// 데모 체험 계정 막기(계약 1.14.0 · 다 — components/responses/DemoLocked · 403 DEMO_LOCKED 공통 코드). 백엔드 DEMO_MODE와 같은 연산 · 같은 차례(401 다음 · 다른 403 · 400보다 먼저)
//  - 체험 관리자(admin@example.com — 견본 최고 관리자 U-1001)의 adminChangePassword · 체험 관리자를 대상으로 adminUpdateStaff · 체험 거래처(acc-hanbit)를 대상으로 adminSuspendAccount
//  - 켜지는 때: 데모 빌드(NEXT_PUBLIC_DEMO=1 — lib/demo.ts) · 또는 검토 상태 demo(머리글 x-review-state — 판정 표가 일반 목 서버에서 거절 꼴을 잰다)
//  - 글은 사용자 웹 lib/api/messages.ts DEMO_LOCKED 원문 그대로(화면은 code로 가르고 문구 파일 lib/copy/shell.ts demo.locked — 같은 글)
import { DEMO } from "@/lib/demo"

import { problem } from "./http"

/** 체험 관리자 · 체험 거래처(백엔드 데모 시드와 같은 견본) */
export const DEMO_ADMIN_EMAIL = "admin@example.com"
export const DEMO_ACCOUNT_ID = "acc-hanbit"

/** 이 요청에서 데모 막기가 켜졌나 — 데모 빌드이거나 검토 상태 demo */
export const demoOn = (reviewState: string | undefined) =>
  DEMO || reviewState === "demo"

export const demoLocked = () =>
  problem(
    403,
    "DEMO_LOCKED",
    "데모에서는 이 기능을 이용할 수 없습니다",
    "체험 계정은 여러 방문자가 함께 씁니다. 비밀번호 변경 · 탈퇴처럼 다음 방문자를 막을 수 있는 기능은 데모에서 막혀 있습니다."
  )
