import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

import { NavProgress } from "@/components/kit/nav-pending"
import { ReviewBar } from "@/components/review/review-bar"
import { BackToTop } from "@/components/shell/back-to-top"
import { ScrollTop } from "@/components/shell/scroll-top"
import { AdminShell } from "@/components/shell/shell"
import { NAV_COOKIE, REVIEW_SCREENS } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import { loginHref, PATH_HEADER } from "@/lib/api/session"
import { common } from "@/lib/copy/common"

// 어드민 셸 묶음 — 사이드바 접힘은 쿠키(adminnav)로 기억해 서버가 처음부터 그 폭으로 그린다(깜빡임 없음).
// 쪽 이동 시 맨 위(ScrollTop) · 화면 이동 중 막대(NavProgress — W7 B13) · 맨 위로 단추 · 검토 막대(검토 모드에서만 — 상태 스위치 · 목 리셋).
// 세션 확인: proxy.ts가 쿠키가 있는지만 먼저 보고(낙관 검사), 여기서 서버가 GET /me로 세션이 살아 있는지 다시 본다(문서 guides/authentication —
//   검사를 데이터 가까이에). 401이면 /login?from=<지금 주소>(proxy.ts가 건넨 PATH_HEADER) · 그 밖의 실패는 오류 경계(app/error.tsx)로.
//   없는 주소(404)는 이 레이아웃을 거치지 않는다(루트 app/not-found.tsx — 셸 밖) — 세션이 없으면 proxy.ts가 먼저 로그인으로 보낸다.
//   (admin) 안에서 notFound()를 던지면 404가 셸 안에 그려진다(상세의 없는 id — 셸 안 404가 맞다)
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const me = await getMe()
  if (!me.ok) {
    if (me.status === 401)
      redirect(loginHref((await headers()).get(PATH_HEADER)))
    throw new Error(common.page.meFailed(me.status))
  }
  const rail = (await cookies()).get(NAV_COOKIE)?.value === "rail"
  return (
    <>
      <ScrollTop />
      <NavProgress />
      <AdminShell initialRail={rail} user={me.data}>
        {children}
      </AdminShell>
      <BackToTop />
      <ReviewBar screens={REVIEW_SCREENS} resetUrl="/api/admin/review/reset" />
    </>
  )
}
