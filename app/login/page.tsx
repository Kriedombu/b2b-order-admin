// 로그인 — 셸 밖. S4a 로그인 1: 가운데 카드 · 로고는 카드 위 · 칸 2 · 「로그인 유지」 · 단추 아래 비밀번호 안내 글 · 소셜 · 가입 · 비밀번호 찾기 없음.
// ?from= 이 같은 출처 경로면 로그인 뒤 그리로, 아니면 / — 「원래 주소로 복귀」(S4a 넣을 것 2 · lib/api/session.ts safeFrom).
// 세션이 없을 때 proxy.ts · (admin) 레이아웃이 ?from=<원래 주소>를 붙여 여기로 보낸다.
// 제출은 components/kit/login-card.tsx(POST /api/admin/session — 401 남은 시도 · 429 잠금). 표현은 시안 2(쪽 회색 바탕 · 파랑 로고 고리).
// 검토 모드에서는 검토 막대에 견본 계정 안내가 붙는다(계약 밖 — 목에만 있는 값)
import { DemoLogin } from "@/components/demo/demo-login"
import { LoginCard } from "@/components/kit/login-card"
import { ReviewBar } from "@/components/review/review-bar"
import { reviewState } from "@/components/review/mode"
import { ADMIN, LOGIN_STATES, REVIEW_SCREENS } from "@/lib/admin"
import { reviewAccountNote } from "@/lib/api/server"
import { safeFrom } from "@/lib/api/session"
import { common } from "@/lib/copy/common"
import { DEMO, DEMO_LOGIN, DEMO_PASSWORD } from "@/lib/demo"

export const metadata = { title: common.login.title }

type SP = { state?: string | string[]; from?: string | string[] }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const sp = await searchParams
  const st = reviewState(LOGIN_STATES, sp.state)
  const note = await reviewAccountNote()
  return (
    <>
      <main className="flex min-h-[calc(var(--screen-h)-var(--review-h)-var(--demo-h))] flex-col items-center justify-center gap-6 bg-page px-4 py-12">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-6 rounded-full border-[5px] border-accent"
          />
          <span className="text-sm font-medium text-foreground">
            {ADMIN.name}
          </span>
        </div>
        <LoginCard key={st ?? "base"} state={st} next={safeFrom(sp.from)} />
        {/* 데모 빌드에서만 — 체험 관리자 안내 · 한 번에 로그인(데모 전환 2026-11-17) */}
        {DEMO && DEMO_LOGIN && DEMO_PASSWORD && (
          <DemoLogin next={safeFrom(sp.from)} />
        )}
      </main>
      <ReviewBar screens={REVIEW_SCREENS} note={note} />
    </>
  )
}
