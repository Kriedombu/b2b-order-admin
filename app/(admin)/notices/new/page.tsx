// 공지 쓰기(M09) — 상호작용은 ../_components/notice-form.tsx. 검토 상태(?state=): invalid → 칸 오류 미리 보기 · error → 올리기가 실패
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { NOTICE_FORM_STATES } from "@/lib/admin"
import type { FieldError } from "@/lib/api/types"
import { notices } from "@/lib/copy/notices"

import { NoticeForm, type NoticeValues } from "../_components/notice-form"

export const metadata = { title: notices.form.createMeta }

const EMPTY: NoticeValues = { title: "", body: "", pinned: false }
// 칸 오류 미리 보기 — 목(POST /admin/notices 422)이 같은 값에 돌려주는 글 그대로
const INVALID: NoticeValues = {
  title: notices.form.invalidTitle,
  body: "",
  pinned: false,
}
const INVALID_ERRORS: FieldError[] = [
  { field: "title", message: notices.form.errors.titleMin(2) },
  { field: "body", message: notices.form.errors.bodyMin(2) },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const st = reviewState(NOTICE_FORM_STATES, (await searchParams).state)
  return (
    <>
      <SetCrumb label={notices.form.crumbCreate} />
      <NoticeForm
        key={st ?? "base"}
        initial={st === "invalid" ? INVALID : EMPTY}
        errors={st === "invalid" ? INVALID_ERRORS : undefined}
        review={st}
      />
    </>
  )
}
