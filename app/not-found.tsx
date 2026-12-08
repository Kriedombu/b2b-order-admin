// 없는 주소 → 404 틀(셸 밖). 맞는 경로가 없을 때 · notFound()가 던져질 때 Next가 그린다.
// 어드민 안 받아내기 경로((admin)/[...rest])는 두지 않는다 — 그 안에서 notFound()를 던지면 (admin) 레이아웃 안(셸 안)에 그려졌다(실측).
// 맞는 경로가 없는 주소는 루트 not-found가 셸 밖에서 받는다(문서 not-found.md: 루트 not-found가 맞지 않는 주소를 모두 받는다)
import { BackButton } from "@/components/kit/nav-buttons"
import { ButtonLink } from "@/components/kit/button-link"
import { ErrorFrame } from "@/components/kit/error-frame"
import { common } from "@/lib/copy/common"

export const metadata = { title: common.page.notFound }

export default function NotFound() {
  return (
    <ErrorFrame
      code="404"
      actions={
        <>
          <BackButton />
          <ButtonLink href="/">{common.action.home}</ButtonLink>
        </>
      }
    />
  )
}
