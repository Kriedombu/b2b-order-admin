// 초대 수락 — 셸 밖(로그인 쪽 꼴). 초대 메일의 링크 `/invite#token=<토큰>`으로 온다(1.3.0 · 검수 2-6). 세션 없이 들인다(proxy.ts isPublic).
// 토큰은 조각이라 서버가 모른다 — 카드(components/platform/invite-card.tsx)가 브라우저에서 읽고 주소에서 지운다. 이 쪽의 Referrer-Policy는 no-referrer(next.config.ts)
import { InviteCard } from "@/components/platform/invite-card"
import { ReviewBar } from "@/components/review/review-bar"
import { reviewState } from "@/components/review/mode"
import { ADMIN, INVITE_STATES, REVIEW_SCREENS } from "@/lib/admin"
import { common } from "@/lib/copy/common"

export const metadata = { title: common.page.invite }

type SP = { state?: string | string[] }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SP>
}) {
  const st = reviewState(INVITE_STATES, (await searchParams).state)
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
        <InviteCard key={st ?? "base"} state={st} />
      </main>
      <ReviewBar screens={REVIEW_SCREENS} />
    </>
  )
}
