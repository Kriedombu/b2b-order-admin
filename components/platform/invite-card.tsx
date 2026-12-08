"use client"

// 초대 수락 카드 — 셸 밖 · 로그인 카드 꼴(카드 384 · 쪽 회색 바탕). 초대 메일의 링크 `/invite#token=<토큰>`으로 온 사람이 비밀번호를 정한다(1.3.0 · 검수 2-6).
//  - 토큰은 주소의 조각(#)이라 서버 요청 · Referer에 실리지 않는다. 쪽이 읽은 뒤 주소에서 지운다(history.replaceState — 뒤로 가기 · 화면 공유에 남지 않게)
//  - 제출 — POST /api/admin/invites/accept { token, password }(lib/api/client.ts acceptInvite · 계약 adminAcceptInvite). 로그인하지 않는다:
//    204 → 「비밀번호를 정했습니다」 + 로그인하러 가기 · 409 TOKEN_USED → 「이미 쓴 초대 링크」 + 로그인하러 가기 · 409 TOKEN_EXPIRED → 「쓸 수 없는 초대 링크」(다시 보내 달라고) ·
//    422 password → 칸 아래 오류 + 그 칸 초점 · 그 밖(500 · 연결) → 폼 위 알림(입력은 그대로 · 다시 누를 수 있음)
//  - 화면이 먼저 보는 것: 빈 칸 · 규칙(lib/platform.ts passwordProblem) · 확인 다름 → 보내지 않고 칸 오류 + 첫 오류 칸 초점
// 검토 상태: ready(폼 — 검토용 가짜 토큰) · field(칸 오류) · loading(제출 중) · done · expired · used · error(연결 실패)
import { BusyMark } from "@/components/kit/busy-mark"
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { Alert, Button, Card } from "@heroui/react"
import { CircleAlert, CircleCheck, LogIn } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import { TextInput } from "@/components/kit/form-fields"
import { acceptInvite, NETWORK_PROBLEM } from "@/lib/api/client"
import { LOGIN_PATH } from "@/lib/api/session"
import type { Problem } from "@/lib/api/types"
import { passwordProblem, PASSWORD_RULE_FIRST } from "@/lib/platform"
import { ADMIN } from "@/lib/admin"
import { common } from "@/lib/copy/common"

export type InviteState =
  "ready" | "field" | "loading" | "done" | "expired" | "used" | "error"

type Key = "password" | "confirm"
type Phase =
  | { kind: "reading" }
  | { kind: "form"; token: string }
  | { kind: "done" }
  | { kind: "closed"; used: boolean; title: string; detail: string }

const REVIEW_TOKEN = "review-token"
const NO_TOKEN: Phase = {
  kind: "closed",
  used: false,
  title: common.invite.noToken.title,
  detail: common.invite.noToken.detail,
}
const USED: Phase = {
  kind: "closed",
  used: true,
  title: common.invite.used.title,
  detail: common.invite.used.detail,
}
const EXPIRED: Phase = {
  kind: "closed",
  used: false,
  title: common.invite.noToken.title,
  detail: common.invite.expired.detail,
}

/** 검토 상태 → 처음 단계(없으면 주소의 조각을 읽기 전) */
function startOf(state: InviteState | null): Phase {
  if (state === "done") return { kind: "done" }
  if (state === "used") return USED
  if (state === "expired") return EXPIRED
  if (state) return { kind: "form", token: REVIEW_TOKEN }
  return { kind: "reading" }
}

export function InviteCard({ state }: { state: InviteState | null }) {
  const uid = useId()
  const [phase, setPhase] = useState<Phase>(() => startOf(state))
  const [pw, setPw] = useState<Record<Key, string>>(() =>
    state === "field" || state === "loading" || state === "error"
      ? { password: "short1", confirm: "short1" }
      : { password: "", confirm: "" }
  )
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>(() =>
    state === "field"
      ? { password: passwordProblem("short1") ?? undefined }
      : {}
  )
  const [problem, setProblem] = useState<Problem | null>(
    state === "error" ? NETWORK_PROBLEM : null
  )
  const [pending, setPending] = useState(state === "loading")
  const passwordEl = useRef<HTMLElement | null>(null)
  const confirmEl = useRef<HTMLElement | null>(null)
  const doneRef = useRef<HTMLHeadingElement>(null)

  // 주소의 조각(#token=)은 브라우저에만 있다 — 그려진 뒤 한 번 읽고 주소에서 지운다(검토 상태면 읽지 않는다).
  // 읽은 값은 ref에 둔다 — 개발 모드(StrictMode)는 효과를 두 번 돌려, 두 번째는 이미 지운 주소를 읽는다
  const read = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (state) return
    if (read.current === undefined) {
      read.current = new URLSearchParams(window.location.hash.slice(1)).get(
        "token"
      )
      if (window.location.hash)
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname + window.location.search
        )
    }
    const token = read.current
    // 외부(주소)에서 한 번 읽어 단계를 정한다 — 서버는 조각을 모른다
    setPhase(token ? { kind: "form", token } : NO_TOKEN)
  }, [state])

  useEffect(() => {
    if (phase.kind === "done") doneRef.current?.focus()
  }, [phase.kind])

  const focusFirst = (map: Partial<Record<Key, string>>) => {
    const el = map.password ? passwordEl : map.confirm ? confirmEl : null
    if (el) requestAnimationFrame(() => el.current?.focus())
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending || phase.kind !== "form") return
    setProblem(null)
    const map: Partial<Record<Key, string>> = {}
    if (!pw.password) map.password = common.password.newRequired
    else {
      const wrong = passwordProblem(pw.password)
      if (wrong) map.password = wrong
      else if (pw.confirm !== pw.password)
        map.confirm = common.password.confirmMismatch
    }
    setErrors(map)
    if (Object.keys(map).length) return focusFirst(map)
    setPending(true)
    const r = await acceptInvite({ token: phase.token, password: pw.password })
    setPending(false)
    if (r.ok) return setPhase({ kind: "done" })
    const p = r.problem
    if (p.code === "TOKEN_USED" || p.code === "TOKEN_EXPIRED")
      return setPhase({
        kind: "closed",
        used: p.code === "TOKEN_USED",
        title: p.title,
        detail: p.detail ?? "",
      })
    if (r.status === 422 && p.errors?.length) {
      const m = Object.fromEntries(
        p.errors.map((x) => [x.field, x.message])
      ) as Partial<Record<Key, string>>
      setErrors(m)
      return focusFirst(m)
    }
    setProblem(p)
  }

  const toLogin = (
    <ButtonLink href={LOGIN_PATH} className="w-full">
      <LogIn aria-hidden />
      {common.invite.toLogin}
    </ButtonLink>
  )

  return (
    <Card className="w-full max-w-[384px] gap-0 p-6">
      <Card.Header className="gap-1.5">
        <Card.Title
          render={(p) => <h1 {...p} />}
          className="text-lg leading-7 font-semibold"
        >
          {common.invite.title}
        </Card.Title>
        {/* 쓸 수 없는 링크 · 끝난 단계에서는 「초대되었습니다」를 보이지 않는다(W8 개선 라-08) · 먼저 비밀번호를 정한다(정책 ⑯) */}
        {(phase.kind === "form" || phase.kind === "reading") && (
          <Card.Description>
            {common.invite.description(ADMIN.name)}
          </Card.Description>
        )}
      </Card.Header>

      {phase.kind === "reading" && (
        <>
          <p className="mt-4 text-sm text-muted" role="status" data-js-only="">
            {common.invite.reading}
          </p>
          {/* 토큰은 주소의 조각이라 브라우저 스크립트만 읽는다 — 꺼져 있으면 멈춘 채 두지 않고 이유를 보인다(브라우저 점검 목록 14) */}
          <noscript>
            {/* 스크립트가 없으면 「확인하는 중」(진행 표시)은 끝나지 않는다 — 이유 문구만 남긴다(W6 재검토 AR-02) */}
            <style>{"[data-js-only]{display:none}"}</style>
            <p className="mt-2 text-sm font-medium text-danger">
              {common.invite.noScript}
            </p>
          </noscript>
        </>
      )}

      {phase.kind === "closed" && (
        <div className="mt-4 flex flex-col gap-4">
          <Alert
            status="danger"
            role="alert"
            className="gap-3 rounded-[10px] border border-border px-4 py-3 shadow-none"
          >
            <Alert.Indicator className="p-0 pt-0.5 text-danger">
              <CircleAlert aria-hidden className="size-4" />
            </Alert.Indicator>
            <Alert.Content>
              <Alert.Title className="leading-5 text-danger">
                {phase.title}
              </Alert.Title>
              <Alert.Description className="leading-5">
                {phase.detail}
              </Alert.Description>
            </Alert.Content>
          </Alert>
          {phase.used && toLogin}
        </div>
      )}

      {phase.kind === "done" && (
        <div role="status" className="mt-4 flex flex-col gap-4">
          <div className="flex items-start gap-2">
            <CircleCheck
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-success"
            />
            <div className="flex flex-col gap-1">
              <h2
                ref={doneRef}
                tabIndex={-1}
                className="text-sm leading-5 font-semibold outline-none"
              >
                {common.invite.done}
              </h2>
              <p className="text-sm leading-5 text-muted">
                {common.invite.doneDetail}
              </p>
            </div>
          </div>
          {toLogin}
        </div>
      )}

      {phase.kind === "form" && (
        <form
          noValidate
          onSubmit={submit}
          aria-label={common.invite.submit}
          aria-busy={pending || undefined}
          className="mt-4 flex flex-col gap-4"
        >
          {problem && (
            <Alert
              status="danger"
              role="alert"
              className="gap-3 rounded-[10px] border border-border px-4 py-3 shadow-none"
            >
              <Alert.Indicator className="p-0 pt-0.5 text-danger">
                <CircleAlert aria-hidden className="size-4" />
              </Alert.Indicator>
              <Alert.Content>
                <Alert.Title className="leading-5 text-danger">
                  {problem.title}
                </Alert.Title>
                {problem.detail && (
                  <Alert.Description className="leading-5">
                    {problem.detail}
                  </Alert.Description>
                )}
              </Alert.Content>
            </Alert>
          )}
          <TextInput
            id={`${uid}-password`}
            label={common.password.new}
            type="password"
            autoComplete="new-password"
            value={pw.password}
            onChange={(v) => setPw((s) => ({ ...s, password: v }))}
            error={errors.password}
            help={PASSWORD_RULE_FIRST}
            register={(el) => {
              passwordEl.current = el
            }}
          />
          <TextInput
            id={`${uid}-confirm`}
            label={common.password.confirm}
            type="password"
            autoComplete="new-password"
            value={pw.confirm}
            onChange={(v) => setPw((s) => ({ ...s, confirm: v }))}
            error={errors.confirm}
            register={(el) => {
              confirmEl.current = el
            }}
          />
          <Button
            type="submit"
            variant="primary"
            fullWidth
            isPending={pending}
            className="mt-1 h-9 md:h-9"
          >
            <BusyMark on={pending} />
            {common.invite.submit}
          </Button>
        </form>
      )}
    </Card>
  )
}
