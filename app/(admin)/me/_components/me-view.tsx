"use client"

// 내 계정(브라우저 쪽) — 두 열(기본 정보 · 비밀번호 | 옆칸 「로그인」 안내).
//  - 기본 정보: 바로 고치기 구역(DetailSection) — 이름만 고친다(이메일 · 역할은 최고 관리자가 · 비밀번호를 묻지 않는다). 저장 → PATCH /api/admin/me → 알림 · 셸의 이름도 새로(router.refresh)
//  - 비밀번호: 같은 꼴의 구역(6차 #9 — 처음엔 접힘 · 「수정」을 눌러야 칸이 나온다 · 한 번에 한 구역). 지금 · 새 · 새 확인. 확인이 다르면 보내지 않고 칸 오류. 422(current · next) → 칸 아래 오류 + 첫 오류 칸 초점.
//    204 → 칸을 비우고 접음 · 알림 「다른 기기는 로그아웃되었습니다」. 500 · 연결 끊김 → 구역 안 알림(입력은 그대로). 검토 상태 invalid는 펼친 채 칸 오류
import { useId, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@heroui/react"

import {
  DetailList,
  DetailSection,
  type Problem as SectionProblem,
} from "@/components/kit/detail-section"
import { TextInput, type Register } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import { roleText } from "@/components/platform/admin-status"
import { changePassword, newIdempotencyKey, updateMe } from "@/lib/api/client"
import type { FieldError, Me, Problem } from "@/lib/api/types"
import { NAME_MAX, PASSWORD_RULE } from "@/lib/platform"
import { common } from "@/lib/copy/common"
import { me as copy } from "@/lib/copy/me"
import { shell } from "@/lib/copy/shell"
import { demoAware } from "@/lib/api/messages"
import { DEMO } from "@/lib/demo"

type PwKey = "current" | "next" | "confirm"
const toSection = (p: Problem): SectionProblem => ({
  title: p.title,
  detail: p.detail ?? common.problem.retryLater,
})

export function MeView({
  me: initial,
  passwordErrors,
  review,
}: {
  me: Me
  /** 처음부터 보일 비밀번호 칸 오류(검토 상태 invalid) */
  passwordErrors?: FieldError[]
  review: string | null
}) {
  const router = useRouter()
  const uid = useId()
  const [me, setMe] = useState(initial)

  // ── 이름 ──
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(initial.name)
  const [nameError, setNameError] = useState<string>()
  const [nameProblem, setNameProblem] = useState<SectionProblem | null>(null)
  const [namePending, setNamePending] = useState(false)
  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    if (namePending) return
    setNamePending(true)
    setNameError(undefined)
    setNameProblem(null)
    const r = await updateMe({ name }, newIdempotencyKey(), review)
    setNamePending(false)
    if (r.ok) {
      setMe(r.data)
      setEditing(false)
      toast.success(copy.basic.saved)
      router.refresh()
      return
    }
    if (r.status === 422 && r.problem.errors?.length) {
      setNameError(r.problem.errors[0].message)
      return
    }
    setNameProblem(toSection(r.problem))
  }

  // ── 비밀번호 ──
  const empty = { current: "", next: "", confirm: "" }
  const [pw, setPw] = useState(empty)
  const [pwErrors, setPwErrors] = useState<Partial<Record<PwKey, string>>>(() =>
    Object.fromEntries((passwordErrors ?? []).map((e) => [e.field, e.message]))
  )
  const [pwProblem, setPwProblem] = useState<SectionProblem | null>(null)
  const [pwEditing, setPwEditing] = useState(Boolean(passwordErrors?.length))
  const [pwPending, setPwPending] = useState(false)
  const pwEls = useRef<Partial<Record<PwKey, HTMLElement | null>>>({})
  const register =
    (k: PwKey): Register =>
    (el) => {
      pwEls.current[k] = el
    }
  const focusFirst = (map: Partial<Record<PwKey, string>>) => {
    const k = (["current", "next", "confirm"] as const).find((x) => map[x])
    if (k) requestAnimationFrame(() => pwEls.current[k]?.focus())
  }
  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (pwPending) return
    setPwProblem(null)
    if (pw.next && pw.confirm !== pw.next) {
      const map = { confirm: common.password.confirmMismatch }
      setPwErrors(map)
      focusFirst(map)
      return
    }
    setPwPending(true)
    const r = await changePassword(
      { current: pw.current, next: pw.next },
      newIdempotencyKey(),
      review
    )
    setPwPending(false)
    if (r.ok) {
      setPw(empty)
      setPwErrors({})
      setPwEditing(false)
      toast.success(copy.password.saved)
      return
    }
    if (r.status === 422 && r.problem.errors) {
      const map = Object.fromEntries(
        r.problem.errors.map((x) => [x.field, x.message])
      ) as Partial<Record<PwKey, string>>
      setPwErrors(map)
      focusFirst(map)
      return
    }
    setPwErrors({})
    // 데모 체험 관리자(1.14.0 DEMO_LOCKED)는 화면 문구로
    setPwProblem(toSection(demoAware(r.problem)))
  }
  const pf = (k: PwKey, label: string) => ({
    id: `${uid}-${k}`,
    label,
    type: "password" as const,
    value: pw[k],
    onChange: (v: string) => setPw((s) => ({ ...s, [k]: v })),
    error: pwErrors[k],
    register: register(k),
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHead title={copy.title} description={copy.description} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <DetailSection
            title={copy.basic.title}
            description={copy.basic.description}
            editing={editing}
            locked={pwEditing}
            pending={namePending}
            problem={editing ? nameProblem : null}
            onEdit={() => {
              setName(me.name)
              setNameError(undefined)
              setNameProblem(null)
              setEditing(true)
            }}
            onCancel={() => setEditing(false)}
            onSubmit={saveName}
            view={
              <DetailList
                items={[
                  { label: copy.basic.name, value: me.name },
                  {
                    label: copy.basic.email,
                    value: (
                      <span className="[overflow-wrap:anywhere]">
                        {me.email}
                      </span>
                    ),
                  },
                  { label: copy.basic.role, value: roleText(me.role) },
                ]}
              />
            }
            form={
              <TextInput
                id={`${uid}-name`}
                label={copy.basic.name}
                value={name}
                onChange={setName}
                error={nameError}
                autoFocus
                help={copy.basic.nameHelp(NAME_MAX)}
              />
            }
          />
          <DetailSection
            title={copy.password.title}
            description={copy.password.description}
            editing={pwEditing}
            locked={editing}
            pending={pwPending}
            problem={pwEditing ? pwProblem : null}
            onEdit={() => {
              setPw(empty)
              setPwErrors({})
              setPwProblem(null)
              setPwEditing(true)
            }}
            onCancel={() => {
              setPw(empty)
              setPwErrors({})
              setPwProblem(null)
              setPwEditing(false)
            }}
            onSubmit={savePassword}
            saveLabel={copy.password.save}
            view={
              <p className="text-sm text-muted">
                {/* 데모 빌드 — 체험 관리자의 비밀번호는 바꿀 수 없다(서버 403 DEMO_LOCKED · 1.14.0) */}
                {DEMO ? shell.demo.password : copy.password.closed}
              </p>
            }
            form={
              <div className="flex max-w-md flex-col gap-4">
                {/* 비밀번호 관리자가 어느 계정의 비밀번호인지 알게 — 숨은 아이디 칸(WCAG · 브라우저 권장) */}
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={me.email}
                  readOnly
                  hidden
                />
                <TextInput
                  {...pf("current", copy.password.current)}
                  autoComplete="current-password"
                  autoFocus
                />
                <TextInput
                  {...pf("next", common.password.new)}
                  autoComplete="new-password"
                  help={PASSWORD_RULE}
                />
                <TextInput
                  {...pf("confirm", common.password.confirm)}
                  autoComplete="new-password"
                />
              </div>
            }
          />
        </div>
        <Card role="region" aria-labelledby={`${uid}-n`}>
          <Card.Header>
            <Card.Title id={`${uid}-n`}>{copy.loginNote.title}</Card.Title>
          </Card.Header>
          <Card.Content>
            <ul className="flex list-disc flex-col gap-2 ps-5 text-sm text-muted">
              <li>{copy.loginNote.lockout}</li>
              <li>{copy.loginNote.audited}</li>
              <li>{copy.loginNote.roleChange}</li>
            </ul>
          </Card.Content>
        </Card>
      </div>
    </div>
  )
}
