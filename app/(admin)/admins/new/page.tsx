// 관리자 초대 — 플랫폼 쪽(최고 관리자만). 폼은 _components/invite-form.tsx(브라우저)가 그린다.
// 운영자가 주소로 바로 오면 셸 안 403(권한은 lib/platform.ts can — 목 API도 같은 표로 403).
// 검토 상태(?state=): invalid → 틀린 값을 미리 채우고 처음부터 요약 + 칸 오류 · error → 저장이 500
import type { Metadata } from "next"

import { ForbiddenBody } from "@/components/platform/problem-body"
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { ADMIN_INVITE_STATES } from "@/lib/admin"
import { getMe } from "@/lib/api/server"
import type { FieldError } from "@/lib/api/types"
import { admins } from "@/lib/copy/admins"
import { can, PERMISSION_NOTE } from "@/lib/platform"

import { InviteForm, type InviteValues } from "../_components/invite-form"

export const metadata: Metadata = { title: admins.invite.meta }

const EMPTY: InviteValues = { name: "", email: "", role: "" }
const INVALID: InviteValues = { name: "", email: "doyun@", role: "" }
// 틀린 값의 칸 오류 — 목(POST /admins 422)이 같은 값에 돌려주는 글 그대로(검토 보기용 — 화면은 목을 부르지 않는다)
const INVALID_ERRORS: FieldError[] = [
  { field: "name", message: admins.invite.reviewErrors.name },
  { field: "email", message: admins.invite.reviewErrors.email },
  { field: "role", message: admins.invite.reviewErrors.role },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, me] = await Promise.all([searchParams, getMe()])
  if (me.ok && !can(me.data.role, "admins"))
    return (
      <ForbiddenBody
        problem={{
          type: "about:blank",
          title: admins.invite.forbidden,
          status: 403,
          code: "FORBIDDEN",
          detail: PERMISSION_NOTE.admins,
        }}
      />
    )
  const st = reviewState(ADMIN_INVITE_STATES, sp.state)
  return (
    <>
      <SetCrumb label={admins.invite.crumb} />
      <InviteForm
        key={st ?? "base"}
        initial={st === "invalid" ? INVALID : EMPTY}
        errors={st === "invalid" ? INVALID_ERRORS : undefined}
        review={st}
      />
    </>
  )
}
