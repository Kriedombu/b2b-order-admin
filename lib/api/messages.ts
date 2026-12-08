// 계약 code → 화면 문구 — 「이유 + 다음에 할 일」. 서버가 준 detail이 있으면 그것을 쓰고, 숫자(남은 시도 · 잠금 시간)만 여기서 글로 만든다. 잠금(429)만 다음 할 일까지 여기서 만든다 — 관리자 비밀번호 찾기는 범위 밖이라 없는 기능을 안내하지 않게.
// 브라우저에서도 불러 쓰므로 서버 전용 코드를 두지 않는다. 화면은 목을 부르지 않는다(lint)
import type { Problem } from "./types"
import { common } from "@/lib/copy/common"
import { shell } from "@/lib/copy/shell"

export type Notice = { title: string; detail?: string }

/** 초 → 「5분」 · 「30초」 */
export function waitText(seconds: number): string {
  return seconds >= 60
    ? common.loginFail.minutes(Math.ceil(seconds / 60))
    : common.loginFail.seconds(seconds)
}

/** 로그인 실패 문구 — 401(남은 시도) · 403(비활성 계정) · 429(잠금 · 다시 시도할 때) · 그 밖(연결 · 서버) */
export function loginFailNotice(
  p: Problem & { remaining?: number; retryAfter?: number }
): Notice & { credentials: boolean } {
  if (p.code === "INVALID_CREDENTIALS")
    return {
      credentials: true,
      title: common.loginFail.wrongCredentials(
        p.remaining !== undefined ? common.loginFail.remaining(p.remaining) : ""
      ),
    }
  if (p.code === "TOO_MANY_ATTEMPTS")
    return {
      credentials: false,
      title: p.title || common.loginFail.locked,
      detail: common.loginFail.lockedDetail(waitText(p.retryAfter ?? 300)),
    }
  if (p.code === "ACCOUNT_DISABLED")
    return {
      credentials: false,
      title: p.title || common.loginFail.disabled,
      detail: p.detail || common.loginFail.disabledDetail,
    }
  return {
    credentials: false,
    title: common.loginFail.failed,
    detail: p.detail || common.problem.retryLater,
  }
}

/** 데모 체험 계정 막기(계약 1.14.0 · 403 DEMO_LOCKED 공통 코드)면 화면 문구로 — code로 가른다(서버 글 대신 어드민의 문구 · 합니다체). 아니면 그대로 */
export function demoAware<P extends Problem>(p: P): P {
  return p.code === "DEMO_LOCKED"
    ? { ...p, title: shell.demo.locked.title, detail: shell.demo.locked.detail }
    : p
}
