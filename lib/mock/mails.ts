// 목 보낸 메일함 — 관리자에게 가는 메일(초대 · 다시 보내기). 실제로 보내지 않고 쌓는다(백엔드는 mail_outbox — 발송은 W7)
// 시험 약속 GET /admin/review/mails(adminTestListMails · 검토 모드에서만)가 읽는다 — 판정 표 · 흐름이 초대 링크의 토큰을 여기서 얻는다
// 목 리셋(resetPlatform)이면 비운다. 라우트 핸들러와 서버 화면이 같은 함을 보도록 globalThis에 둔다
import { guardBackendMode } from "@/lib/mock/guard"
import type { TestMail } from "@/lib/api/types"

const g = globalThis as unknown as { __adminMockMails?: TestMail[] }

function box(): TestMail[] {
  guardBackendMode("mails")
  return (g.__adminMockMails ??= [])
}

export function sendMail(mail: Omit<TestMail, "sentAt">) {
  box().unshift({ ...mail, sentAt: new Date().toISOString() })
}

/** 최근 것부터 */
export const sentMails = (): TestMail[] => [...box()]

export function resetMails() {
  g.__adminMockMails = []
}
