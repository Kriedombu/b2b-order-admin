"use client"

// 로그인 카드 — S4b 로그인 카드 2(shadcn-admin): 카드 384 · 칸 36(모서리 8) · 채움 단추 36 · 비밀번호 보기 28 · 빈 칸 오류 → 첫 오류 칸 초점.
// 배치는 S4a 로그인 1. 관리자 비밀번호 찾기는 범위 밖(decisions 2026-10-26 판단 5) — 링크 대신 단추 아래 안내 글. 표현은 시안 2(흰 카드 + 그림자 · 모서리 12 — app/globals.css .card).
//
// 제출 — POST /api/admin/session { email, password, remember }(lib/api/client.ts login · 계약 adminCreateSession). 문구는 lib/api/messages.ts:
//   204 → 세션 쿠키가 생기고 next(같은 출처 경로 — 쪽이 걸러서 넘긴다)로 이동(replace — 뒤로 가기가 로그인으로 돌아오지 않게)
//   401 INVALID_CREDENTIALS → 폼 위 오류 「아이디 또는 비밀번호가 맞지 않습니다(남은 시도 n번)」 + 두 칸 빨강 + 첫 칸 초점
//   429 TOO_MANY_ATTEMPTS → 「로그인을 잠시 막았습니다」 + 이유 · 다음 할 일(n분 뒤 · 최고 관리자에게 문의 — 검수 7-7)
//   그 밖 · 네트워크 → 「로그인하지 못했습니다」 + 이유 · 다음 할 일
// 검토 상태: invalid → 처음부터 그 오류 · loading → 제출 중(단추 isPending · 칸 잠금)
import { BusyMark } from "@/components/kit/busy-mark"
import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  Alert,
  Button,
  Card,
  Checkbox,
  FieldError,
  Input,
  InputGroup,
  Label,
  TextField,
} from "@heroui/react"
import { CircleAlert, Eye, EyeOff, LogIn } from "lucide-react"

import { login } from "@/lib/api/client"
import { loginFailNotice, type Notice } from "@/lib/api/messages"
import { common } from "@/lib/copy/common"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FIELD = "h-9 rounded-(--radius) shadow-none"

type Fail = Notice & { credentials: boolean }

export function LoginCard({
  state,
  next,
}: {
  /** 검토 상태 — "invalid" · "loading" · null */
  state: "invalid" | "loading" | null
  /** 로그인 뒤 갈 곳(같은 출처 경로 — 쪽이 걸러서 넘긴다) */
  next: string
}) {
  const router = useRouter()
  const uid = useId()
  const invalid = state === "invalid"
  const loading = state === "loading"
  const [email, setEmail] = useState(
    invalid || loading ? "admin@example.com" : ""
  )
  const [pw, setPw] = useState(invalid || loading ? "password" : "")
  const [remember, setRemember] = useState(false)
  const [tried, setTried] = useState(false)
  const [fail, setFail] = useState<Fail | null>(
    invalid
      ? loginFailNotice({
          type: "about:blank",
          title: "",
          status: 401,
          code: "INVALID_CREDENTIALS",
          remaining: 4,
        })
      : null
  )
  const [pending, setPending] = useState(loading)
  const [showPw, setShowPw] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const pwRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // 스크립트가 붙기 전에 적은 값(빠른 입력 · 브라우저 자동 완성)을 상태로 옮긴다 — 제어 입력은 붙은 뒤 렌더에서 DOM 값을 빈 상태로 덮는다
  // (W7 점검 14 · 웹킷에서 load 직후 입력의 절반 이상 · 느린 망이면 어느 엔진이나). 효과 안 setState는 이 한 번뿐 — pnpm check:early-input
  useLayoutEffect(() => {
    const typedEmail = emailRef.current?.value
    const typedPw = pwRef.current?.value
    if (typedEmail) setEmail(typedEmail)
    if (typedPw) setPw(typedPw)
    if (
      formRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')
        ?.checked
    )
      setRemember(true)
  }, [])

  const emailErr = !email.trim()
    ? common.login.emailRequired
    : !EMAIL.test(email)
      ? common.login.emailInvalid
      : ""
  const pwErr = !pw ? common.login.passwordRequired : ""
  const showEmailErr = tried ? emailErr : ""
  const showPwErr = tried ? pwErr : ""

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    setTried(true)
    if (emailErr) return emailRef.current?.focus()
    if (pwErr) return pwRef.current?.focus()
    setPending(true)
    setFail(null)
    const r = await login({ email: email.trim(), password: pw, remember })
    if (r.ok) {
      router.replace(next)
      return
    }
    setFail(loginFailNotice(r.problem))
    setPending(false)
    requestAnimationFrame(() => emailRef.current?.focus())
  }

  const credentialsWrong = !!fail?.credentials

  return (
    <Card className="w-full max-w-[384px] gap-0 p-6">
      <Card.Header className="gap-1.5">
        <Card.Title
          render={(p) => <h1 {...p} />}
          className="text-lg leading-7 font-semibold"
        >
          {common.login.title}
        </Card.Title>
        <Card.Description>{common.login.description}</Card.Description>
      </Card.Header>
      {/* method="dialog" — 스크립트가 붙기 전에 누른 제출이 쪽을 다시 불러 적은 값 · from을 잃지 않게(dialog 밖 폼은 아무 일도 하지 않는다 · HTML 표준). 붙은 뒤에는 onSubmit이 막는다 */}
      <form
        ref={formRef}
        method="dialog"
        noValidate
        onSubmit={submit}
        className="mt-4 flex flex-col gap-3"
        aria-busy={pending || undefined}
      >
        {fail && (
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
                {fail.title}
              </Alert.Title>
              {fail.detail && (
                <Alert.Description className="leading-5">
                  {fail.detail}
                </Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        )}
        <TextField
          id={`${uid}-email`}
          type="email"
          value={email}
          onChange={setEmail}
          isInvalid={!!showEmailErr || credentialsWrong}
          isDisabled={pending}
          validationBehavior="aria"
          fullWidth
          autoComplete="username"
          className="gap-2"
        >
          <Label>{common.login.email}</Label>
          <Input
            ref={emailRef}
            placeholder="name@example.com"
            aria-required
            className={FIELD}
          />
          <FieldError className="px-0">{showEmailErr}</FieldError>
        </TextField>
        <TextField
          id={`${uid}-pw`}
          type={showPw ? "text" : "password"}
          value={pw}
          onChange={setPw}
          isInvalid={!!showPwErr || credentialsWrong}
          isDisabled={pending}
          validationBehavior="aria"
          fullWidth
          autoComplete="current-password"
          className="gap-2"
        >
          <Label>{common.login.password}</Label>
          <InputGroup fullWidth className={FIELD}>
            {/* min-w-0: 웹킷 · 파이어폭스는 flex 안 입력칸이 고유 폭(size=20) 밑으로 줄지 않아 좁은 폭에서 「비밀번호 보기」가 카드 밖으로 나갔다(W8 D25 · 실측 360px +40px) */}
            <InputGroup.Input ref={pwRef} aria-required className="min-w-0" />
            <InputGroup.Suffix className="border-0 ps-0 pe-1">
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={
                  showPw ? common.login.hidePassword : common.login.showPassword
                }
                aria-pressed={showPw}
                isDisabled={pending}
                onPress={() => setShowPw((s) => !s)}
                className="size-7 rounded-[6px] md:size-7"
              >
                {showPw ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </Button>
            </InputGroup.Suffix>
          </InputGroup>
          <FieldError className="px-0">{showPwErr}</FieldError>
        </TextField>
        <div className="mt-1">
          <Checkbox
            isSelected={remember}
            onChange={setRemember}
            isDisabled={pending}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label className="text-sm font-normal">
                {common.login.remember}
              </Label>
            </Checkbox.Content>
          </Checkbox>
        </div>
        <Button
          type="submit"
          variant="primary"
          fullWidth
          isPending={pending}
          className="mt-2 h-9 md:h-9"
        >
          {pending ? <BusyMark on /> : <LogIn aria-hidden />}
          {common.login.title}
        </Button>
        <p className="text-center text-sm leading-5 text-muted">
          {common.login.forgot}
        </p>
      </form>
    </Card>
  )
}
