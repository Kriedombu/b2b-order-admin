"use client"

// 공지 쓰기 · 고치기(브라우저 쪽) — 머리에 [지우기(고칠 때)][취소][저장] · 칸 셋(제목 · 본문 · 맨 위 고정).
// 칸 오류는 오류 요약(초점) + 칸 · 그 밖 실패는 알림. 두 번 눌러도 한 번(isPending + 같은 시도는 같은 Idempotency-Key).
// 쓰다 만 내용이 있으면 떠날 때 묻는다(취소 · ← 목록 · 탭 닫기). 지우기는 확인 창 → 목록으로
import { BusyMark } from "@/components/kit/busy-mark"
import { useId, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button, Card } from "@heroui/react"

import { BTN_H } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { ErrorSummary } from "@/components/kit/error-summary"
import {
  ChecksInput,
  TextAreaInput,
  TextInput,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import {
  createNotice,
  deleteNotice,
  newIdempotencyKey,
  updateNotice,
} from "@/lib/api/client"
import type { FieldError, Notice, Problem } from "@/lib/api/types"
import { TEXT_LIMITS } from "@/lib/b2b"
import { notices } from "@/lib/copy/notices"

const C = notices.form

const LIST = "/notices"
type Key = "title" | "body"
const ORDER: Key[] = ["title", "body"]
const LABEL: Record<Key, string> = {
  title: C.fields.title,
  body: C.fields.body,
}
export type NoticeValues = { title: string; body: string; pinned: boolean }

export function NoticeForm({
  notice,
  initial,
  errors: initialErrors,
  review,
}: {
  /** 고칠 공지 — 없으면 새로 쓰기 */
  notice?: Notice
  initial: NoticeValues
  errors?: FieldError[]
  review: string | null
}) {
  const router = useRouter()
  const uid = useId()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>(() =>
    Object.fromEntries((initialErrors ?? []).map((e) => [e.field, e.message]))
  )
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)
  const [del, setDel] = useState(false)
  const keyRef = useRef<string | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const fieldEls = useRef<Partial<Record<Key, HTMLElement | null>>>({})
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  // 떠날 때 안내(6차 초안 결정 — 링크 · 뒤로는 우리 창 · 새로 고침 · 닫기는 브라우저 경고 · components/kit/leave-guard.tsx)
  const leave = useLeaveGuard(dirty, { body: C.leave.body })
  const go = leave.go

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    const err: Partial<Record<Key, string>> = {}
    const [tMin, tMax] = TEXT_LIMITS.noticeTitle
    const [bMin, bMax] = TEXT_LIMITS.noticeBody
    const t = values.title.trim()
    const b = values.body.trim()
    if (t.length < tMin) err.title = C.errors.titleMin(tMin)
    else if (t.length > tMax) err.title = C.errors.titleMax(tMax)
    if (b.length < bMin) err.body = C.errors.bodyMin(bMin)
    else if (b.length > bMax) err.body = C.errors.bodyMax(bMax)
    if (notice && !dirty) err.title = C.errors.unchanged
    setErrors(err)
    if (Object.keys(err).length) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setPending(true)
    setProblem(null)
    keyRef.current ??= newIdempotencyKey()
    const body = { title: t, body: b, pinned: values.pinned }
    const r = notice
      ? await updateNotice(notice.id, body, keyRef.current, review)
      : await createNotice(body, keyRef.current, review)
    keyRef.current = null
    setPending(false)
    if (r.ok) {
      toast.success(notice ? C.toast.updated : C.toast.created)
      leave.done(LIST)
      router.refresh()
      return
    }
    if (r.status === 422 && r.problem.errors) {
      setErrors(
        Object.fromEntries(r.problem.errors.map((x) => [x.field, x.message]))
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setProblem(r.problem)
    toast.error(r.problem.title)
  }

  const items = ORDER.filter((k) => errors[k]).map((k) => ({
    key: k,
    label: LABEL[k],
    message: errors[k]!,
    href: `#${uid}-${k}`,
  }))
  const title = notice ? C.titleEdit : C.titleCreate

  return (
    <>
      <form
        noValidate
        onSubmit={submit}
        aria-label={title}
        className="flex flex-col gap-6"
      >
        <div>
          <PageHead
            back={{ href: LIST, label: notices.back }}
            title={title}
            actions={
              <>
                {notice && (
                  <Button
                    variant="ghost"
                    className={`${BTN_H} rounded-(--radius) px-3 text-sm font-medium text-danger hover:bg-danger-soft`}
                    onPress={() => setDel(true)}
                    isDisabled={pending}
                  >
                    {C.delete}
                  </Button>
                )}
                <Button
                  variant="outline"
                  className={BTN_H}
                  onPress={() => go(LIST)}
                  isDisabled={pending}
                >
                  {C.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className={BTN_H}
                  isPending={pending}
                >
                  <BusyMark on={pending} />
                  {notice ? C.save : C.create}
                </Button>
              </>
            }
          />
        </div>
        {items.length > 0 && (
          <ErrorSummary
            ref={summaryRef}
            title={C.errors.summary(items.length)}
            items={items}
            onGo={(k) => fieldEls.current[k as Key]?.focus()}
          />
        )}
        {problem && (
          <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.title}</Alert.Title>
              <Alert.Description>{problem.detail}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        <Card role="region" aria-labelledby={`${uid}-h`}>
          <Card.Header>
            <Card.Title id={`${uid}-h`}>{C.card}</Card.Title>
            <Card.Description>
              {notice ? C.cardEdit : C.cardCreate}
            </Card.Description>
          </Card.Header>
          <Card.Content className="flex flex-col gap-4">
            <TextInput
              id={`${uid}-title`}
              label={C.fields.title}
              value={values.title}
              onChange={(v) => {
                setValues((s) => ({ ...s, title: v }))
                setErrors((x) => ({ ...x, title: undefined }))
              }}
              help={C.help.title(TEXT_LIMITS.noticeTitle[1])}
              error={errors.title}
              register={(el) => {
                fieldEls.current.title = el
              }}
              autoFocus={!notice}
            />
            <TextAreaInput
              id={`${uid}-body`}
              label={C.fields.body}
              value={values.body}
              onChange={(v) => {
                setValues((s) => ({ ...s, body: v }))
                setErrors((x) => ({ ...x, body: undefined }))
              }}
              help={C.help.body(TEXT_LIMITS.noticeBody[1])}
              error={errors.body}
              register={(el) => {
                fieldEls.current.body = el
              }}
            />
            <ChecksInput
              id={`${uid}-pinned`}
              label={C.fields.display}
              value={values.pinned ? ["pinned"] : []}
              onChange={(v) =>
                setValues((s) => ({ ...s, pinned: v.includes("pinned") }))
              }
              options={[
                {
                  id: "pinned",
                  label: C.fields.pinned,
                  help: C.fields.pinnedHelp,
                },
              ]}
            />
          </Card.Content>
        </Card>
      </form>
      {leave.dialog}
      {notice && (
        <ConfirmDanger
          isOpen={del}
          onOpenChange={(o) => !o && setDel(false)}
          title={C.del.title(notice.title)}
          body={C.del.body}
          action={C.del.action}
          onConfirm={async () => {
            const r = await deleteNotice(notice.id, newIdempotencyKey())
            if (!r.ok) {
              toast.error(r.problem.title)
              throw new Error(r.problem.code)
            }
            toast.success(C.toast.deleted)
            leave.done(LIST)
            router.refresh()
          }}
        />
      )}
    </>
  )
}
