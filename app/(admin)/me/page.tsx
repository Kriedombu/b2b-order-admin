// 내 계정 — 플랫폼 쪽(누구나). 이름 바꾸기(바로 고치기 구역) · 비밀번호 바꾸기(지금 비밀번호 확인 · 다른 세션 끊김). 사용자 메뉴 「내 계정」이 여기로 온다.
// 서버 컴포넌트: 레이아웃과 같은 GET /me로 읽어 _components/me-view.tsx(브라우저)에 넘긴다.
// 검토 상태(?state=): invalid → 비밀번호 칸 오류를 처음부터 · error → 저장이 500
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { ME_STATES } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import { loginHref } from "@/lib/api/session"
import type { FieldError } from "@/lib/api/types"

import { MeView } from "./_components/me-view"
import { me as copy } from "@/lib/copy/me"

export const metadata: Metadata = { title: copy.title }

// 틀린 값의 칸 오류 — 목(POST /me/password 422)이 돌려주는 글 그대로(검토 보기용)
const INVALID_ERRORS: FieldError[] = [
  {
    field: "current",
    message: copy.invalid.current,
  },
  {
    field: "next",
    message: copy.invalid.next,
  },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()])
  if (!me.ok) redirect(loginHref("/me"))
  const st = reviewState(ME_STATES, sp.state)
  return (
    <>
      <SetCrumb label={copy.title} />
      <MeView
        key={st ?? "base"}
        me={me.data}
        passwordErrors={st === "invalid" ? INVALID_ERRORS : undefined}
        review={st}
      />
    </>
  )
}
