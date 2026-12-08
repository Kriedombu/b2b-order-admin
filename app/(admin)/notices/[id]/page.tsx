// 공지 고치기(M09) — 연결층 getNotice로 읽고 상호작용(고치기 · 지우기)은 ../_components/notice-form.tsx. 없는 id는 셸 안 404.
// /notices/new는 같은 자리지만 new/page.tsx가 먼저 잡는다. 검토 상태(?state=): invalid · error
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ErrorBody } from "@/components/platform/page-states"
import { reviewState } from "@/components/review/mode"
import { SetCrumb } from "@/components/shell/crumb"
import { NOTICE_FORM_STATES } from "@/lib/admin"
import { getNotice } from "@/lib/api/server-biz"
import { notices } from "@/lib/copy/notices"

import { NoticeForm } from "../_components/notice-form"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const r = await getNotice(id)
  return { title: notices.form.detailMeta(r.ok ? r.data.title : id) }
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const st = reviewState(NOTICE_FORM_STATES, sp.state)
  const r = await getNotice(id)
  if (!r.ok) {
    if (r.status === 404) notFound()
    return (
      <ErrorBody
        problem={r.problem}
        title={id}
        back={{ href: "/notices", label: notices.back }}
      />
    )
  }
  const n = r.data
  return (
    <>
      <SetCrumb label={notices.form.crumbEdit} />
      <NoticeForm
        key={`${id}:${st}`}
        notice={n}
        initial={
          st === "invalid"
            ? {
                title: notices.form.invalidTitle,
                body: n.body,
                pinned: n.pinned,
              }
            : { title: n.title, body: n.body, pinned: n.pinned }
        }
        errors={
          st === "invalid"
            ? [{ field: "title", message: notices.form.errors.titleMin(2) }]
            : undefined
        }
        review={st}
      />
    </>
  )
}
