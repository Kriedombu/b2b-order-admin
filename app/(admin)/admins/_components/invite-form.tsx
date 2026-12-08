"use client"

// 관리자 초대(브라우저 쪽) — 견본 만들기 폼의 꼴: 머리에 [취소][초대] · 카드 하나(이름 · 이메일 · 역할) | 옆칸 「초대하면」 안내.
// 서버 422 → 요약(맨 위 · 초점 이동 · 항목 → 그 칸) + 칸 아래 오류. 같은 이메일(409 EMAIL_TAKEN)은 이메일 칸 오류로 보인다.
// 두 번 눌러도 한 번 — 저장 중 isPending + 같은 시도는 같은 Idempotency-Key. 쓰다 만 내용이 있으면 떠날 때 묻는다(취소 · ← 목록 · 탭 닫기)
import { BusyMark } from "@/components/kit/busy-mark"
import { useId, useRef, useState, type FormEvent } from "react"
import { Alert, Button, Card } from "@heroui/react"

import { BTN_H } from "@/components/kit/button-link"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { ErrorSummary } from "@/components/kit/error-summary"
import {
  SelectInput,
  TextInput,
  type Register,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import { inviteAdmin, newIdempotencyKey } from "@/lib/api/client"
import type { AdminInvite, FieldError, Problem } from "@/lib/api/types"
import { admins } from "@/lib/copy/admins"
import { INVITE_HOURS, NAME_MAX, ROLE_OPTIONS } from "@/lib/platform"

const C = admins.invite

export type InviteValues = { name: string; email: string; role: string }
type Key = keyof InviteValues
const ORDER: Key[] = ["name", "email", "role"]
const LABEL: Record<Key, string> = {
  name: C.fields.name,
  email: C.fields.email,
  role: C.fields.role,
}
const LIST = "/admins"

export function InviteForm({
  initial,
  errors: initialErrors,
  review,
}: {
  initial: InviteValues
  errors?: FieldError[]
  review: string | null
}) {
  const uid = useId()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>(() =>
    Object.fromEntries((initialErrors ?? []).map((e) => [e.field, e.message]))
  )
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)
  const keyRef = useRef<string | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const fieldEls = useRef<Partial<Record<Key, HTMLElement | null>>>({})
  const register =
    (k: Key): Register =>
    (el) => {
      fieldEls.current[k] = el
    }
  const set = (k: Key) => (v: string) => setValues((s) => ({ ...s, [k]: v }))

  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  // 떠날 때 안내(6차 초안 결정 — 링크 · 뒤로는 우리 창 · 새로 고침 · 닫기는 브라우저 경고 · components/kit/leave-guard.tsx)
  const leave = useLeaveGuard(dirty, { body: C.leave.body })
  const go = leave.go

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    setPending(true)
    setProblem(null)
    keyRef.current ??= newIdempotencyKey()
    const body = {
      name: values.name,
      email: values.email,
      role: values.role || undefined,
    } as unknown as AdminInvite
    const r = await inviteAdmin(body, keyRef.current, review)
    keyRef.current = null
    setPending(false)
    if (r.ok) {
      toast.success(C.toast(r.data.name))
      leave.done(`/admins/${r.data.id}`)
      return
    }
    if (r.status === 422 && r.problem.errors) {
      setErrors(
        Object.fromEntries(r.problem.errors.map((x) => [x.field, x.message]))
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    if (r.problem.code === "EMAIL_TAKEN") {
      setErrors({ email: r.problem.detail ?? r.problem.title })
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setErrors({})
    setProblem(r.problem)
    toast.error(r.problem.title)
  }

  const items = ORDER.filter((k) => errors[k]).map((k) => ({
    key: k,
    label: LABEL[k],
    message: errors[k]!,
    href: `#${uid}-${k}`,
  }))
  const f = (k: Key) => ({
    id: `${uid}-${k}`,
    label: LABEL[k],
    error: errors[k],
    register: register(k),
  })

  return (
    <>
      <form
        noValidate
        onSubmit={submit}
        aria-label={C.title}
        className="flex flex-col gap-6"
      >
        <div>
          <PageHead
            back={{ href: LIST, label: admins.back }}
            title={C.title}
            actions={
              <>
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
                  {C.submit}
                </Button>
              </>
            }
          />
        </div>

        {items.length > 0 && (
          <ErrorSummary
            ref={summaryRef}
            title={C.summary(items.length)}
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

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card role="region" aria-labelledby={`${uid}-h`}>
            <Card.Header>
              <Card.Title id={`${uid}-h`}>{C.card.title}</Card.Title>
              <Card.Description>{C.card.description}</Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-4">
              <TextInput
                {...f("name")}
                value={values.name}
                onChange={set("name")}
                help={C.help.name(NAME_MAX)}
                placeholder={C.placeholder.name}
              />
              <TextInput
                {...f("email")}
                value={values.email}
                onChange={set("email")}
                help={C.help.email}
                placeholder={C.placeholder.email}
              />
              <SelectInput
                {...f("role")}
                value={values.role}
                onChange={set("role")}
                options={ROLE_OPTIONS}
                placeholder={C.placeholder.role}
                help={C.help.role}
              />
            </Card.Content>
          </Card>
          <Card role="region" aria-labelledby={`${uid}-n`}>
            <Card.Header>
              <Card.Title id={`${uid}-n`}>{C.after.title}</Card.Title>
            </Card.Header>
            <Card.Content>
              <ul className="flex list-disc flex-col gap-2 ps-5 text-sm text-muted">
                <li>{C.after.listed}</li>
                <li>{C.after.link(INVITE_HOURS)}</li>
                <li>{C.after.resend}</li>
                <li>{C.after.audit}</li>
              </ul>
            </Card.Content>
          </Card>
        </div>
      </form>
      {leave.dialog}
    </>
  )
}
