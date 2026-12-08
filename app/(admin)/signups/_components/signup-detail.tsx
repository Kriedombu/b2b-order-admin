"use client"

// 가입 신청 상세(브라우저 쪽) — 머리(← 목록 · 상호 · 상태 배지 · 신청일 · 번호 | 반려 · 승인) → 두 열(사업자 정보 · 담당자 · 사업자등록증 | 처리).
//  - 승인: 확인 창(등급 고르기 — 기본 B · 할인율(%) — 기본 0 · 1.10.0 7-③ · 0원이 되는 상품이 생기면 그 칸에 422 · 승인하면 일어나는 일) → POST decide { approve: true, grade, discountRate } → 알림 → 목록으로(승인된 계정은 가입 신청이 아니다)
//  - 반려: 확인 창(사유 칸 — 거래처가 그대로 읽는다 · 2자 이상) → POST decide { approve: false, reason } → 알림 → 이 화면을 새로(반려 상태로)
//  - 실패(409 이미 처리됨 · 409 거래처가 신청을 취소함(1.10.0 정책 ⑬ — 「목록으로」) · 422 칸 · 500 · 연결)는 창 안에 이유 + 다음 할 일(창은 열린 채). 칸 오류는 그 칸에
//  - 반려된 신청은 행동을 두지 않는다 — 거래처가 고쳐 다시 신청하면 승인 대기로 돌아온다(A2)
//  - 담당자 연락처 · 사업자등록증은 개인정보 — 이 화면을 연 일 · 파일을 연 일이 감사 기록에 남는다(검수 7-5 — 화면에 그렇게 적는다)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button, Card } from "@heroui/react"
import { FileText } from "lucide-react"

import { BTN_H, ButtonLink, NewTabLink } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { DetailList } from "@/components/kit/detail-section"
import {
  SelectInput,
  TextAreaInput,
  TextInput,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { StatusBadge } from "@/components/kit/status-badge"
import { toast } from "@/components/kit/toaster"
import { decideSignup, newIdempotencyKey } from "@/lib/api/client"
import type { Grade, Problem, SignupDetail } from "@/lib/api/types"
import {
  DEFAULT_GRADE,
  formatBizNo,
  formatBytes,
  parseRatePercent,
  REJECT_REASON_MAX,
  REJECT_REASON_MIN,
  SIGNUP_STATUS_LABEL,
  SIGNUP_TONES,
  eul,
} from "@/lib/b2b"
import { signups } from "@/lib/copy/signups"
import { formatDateTime } from "@/lib/format"

import { ResubmittedChip } from "./signups-list"

const permText = (g: Grade) =>
  [
    g.permissions.quote ? signups.detail.perm.quote : null,
    g.permissions.card ? signups.detail.perm.card : null,
    g.permissions.transfer ? signups.detail.perm.transfer : null,
  ]
    .filter(Boolean)
    .join(" · ") || signups.detail.perm.none

/** 길어도 칸을 넘지 않게(아무 데서나 줄바꿈) */
const Wrap = ({ children }: { children: string }) => (
  <span className="[overflow-wrap:anywhere]">{children}</span>
)

export function SignupDetailView({
  listHref,
  signup: s,
  grades,
  review,
}: {
  /** 「목록」 주소 — 들어온 목록의 조건(from · W8 개선 운영-03) */
  listHref: string
  signup: SignupDetail
  grades: Grade[]
  review: string | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState<"approve" | "reject" | null>(null)
  const [grade, setGrade] = useState(
    grades.some((g) => g.id === DEFAULT_GRADE)
      ? DEFAULT_GRADE
      : (grades[0]?.id ?? "")
  )
  const [reason, setReason] = useState("")
  const [rate, setRate] = useState("0")
  const [rateError, setRateError] = useState<string | undefined>()
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const pending = s.status === "pending"
  const picked = grades.find((g) => g.id === grade)

  const ask = (k: "approve" | "reject") => {
    setRefusal(null)
    setFieldError(undefined)
    setRateError(undefined)
    setOpen(k)
  }
  const close = () => {
    setOpen(null)
    setRefusal(null)
    setFieldError(undefined)
    setRateError(undefined)
  }
  const fail = (p: Problem): never => {
    const e = p.errors?.[0]
    if (p.status === 422 && e) {
      if (e.field === "discountRate") setRateError(e.message)
      else setFieldError(e.message)
      setRefusal(null)
    } else setRefusal(p)
    throw new Error(p.code)
  }

  const approve = async () => {
    setRefusal(null)
    const parsed = parseRatePercent(rate)
    if (typeof parsed === "string") {
      setRateError(parsed)
      throw new Error("VALIDATION")
    }
    const r = await decideSignup(
      s.id,
      { approve: true, grade, reason: null, discountRate: parsed },
      newIdempotencyKey(),
      review
    )
    if (!r.ok) fail(r.problem)
    toast.success(
      signups.detail.approveDialog.done(eul(`『${s.companyName}』`))
    )
    // 승인 뒤에는 새 거래처 상세로 — 등급 · 가격을 이어서 본다(W8 개선 F가-11 · 라-04 · 거래처 id = 신청 id)
    router.push(`/accounts/${encodeURIComponent(s.id)}`)
    router.refresh()
  }
  const reject = async () => {
    setRefusal(null)
    const text = reason.trim()
    if (text.length < REJECT_REASON_MIN) {
      setFieldError(signups.detail.rejectDialog.reasonShort(REJECT_REASON_MIN))
      throw new Error("VALIDATION")
    }
    const r = await decideSignup(
      s.id,
      { approve: false, reason: text, grade: null },
      newIdempotencyKey(),
      review
    )
    if (!r.ok) fail(r.problem)
    toast.success(signups.detail.rejectDialog.done(eul(`『${s.companyName}』`)))
    setReason("")
    router.refresh()
  }

  const why = refusal && (
    <div role="alert" className="flex flex-col gap-2">
      <p className="text-danger">
        <strong className="font-semibold">{refusal.title}</strong> —{" "}
        {refusal.detail}
      </p>
      {/* 거래처가 신청을 취소함(1.10.0 · 정책 ⑬) — 이 신청은 더 처리할 일이 없다 */}
      {refusal.code === "SIGNUP_CANCELED" && (
        <div>
          <ButtonLink href={listHref} tone="outline" size="sm">
            {signups.detail.toList}
          </ButtonLink>
        </div>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: listHref, label: signups.back }}
        title={s.companyName}
        badge={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <StatusBadge
              status={SIGNUP_STATUS_LABEL[s.status]}
              map={SIGNUP_TONES}
            />
            {s.resubmitted && <ResubmittedChip />}
          </span>
        }
        meta={
          <span className="tabular-nums">
            {signups.detail.applied(formatDateTime(s.appliedAt))}
          </span>
        }
        actions={
          pending ? (
            <>
              <Button
                variant="ghost"
                className={`${BTN_H} rounded-(--radius) px-3 text-sm font-medium text-danger hover:bg-danger-soft`}
                onPress={() => ask("reject")}
              >
                {signups.detail.reject}
              </Button>
              <Button className={BTN_H} onPress={() => ask("approve")}>
                {signups.detail.approve}
              </Button>
            </>
          ) : undefined
        }
      />

      {!pending && (
        <Alert status="danger" className="max-w-3xl">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{signups.detail.rejected.title}</Alert.Title>
            <Alert.Description>
              {signups.detail.rejected.reasonLabel} {s.rejectReason}
              <br />
              {signups.detail.rejected.body}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card role="region" aria-labelledby="signup-company">
            <Card.Header>
              <Card.Title id="signup-company">
                {signups.detail.company.title}
              </Card.Title>
              <Card.Description>
                {signups.detail.company.description}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={[
                  {
                    label: signups.fields.companyName,
                    value: <Wrap>{s.company.name}</Wrap>,
                  },
                  {
                    label: signups.fields.bizNo,
                    value: (
                      <span className="tabular-nums">
                        {formatBizNo(s.company.bizNo)}
                      </span>
                    ),
                  },
                  {
                    label: signups.fields.ceo,
                    value: <Wrap>{s.company.ceo}</Wrap>,
                  },
                  {
                    label: signups.fields.address,
                    value: <Wrap>{s.company.address}</Wrap>,
                  },
                  {
                    label: signups.fields.phone,
                    value: (
                      <span className="tabular-nums">{s.company.phone}</span>
                    ),
                  },
                ]}
              />
            </Card.Content>
          </Card>
          <Card role="region" aria-labelledby="signup-manager">
            <Card.Header>
              <Card.Title id="signup-manager">
                {signups.detail.manager.title}
              </Card.Title>
              <Card.Description>
                {signups.detail.manager.description}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={[
                  {
                    label: signups.fields.name,
                    value: <Wrap>{s.manager.name}</Wrap>,
                  },
                  {
                    label: signups.fields.mobile,
                    value: (
                      <span className="tabular-nums">{s.manager.phone}</span>
                    ),
                  },
                  {
                    label: signups.fields.email,
                    value: <Wrap>{s.manager.email}</Wrap>,
                  },
                  {
                    label: signups.fields.loginId,
                    value: <Wrap>{s.email}</Wrap>,
                  },
                ]}
              />
            </Card.Content>
          </Card>
          <Card role="region" aria-labelledby="signup-cert">
            <Card.Header>
              <Card.Title id="signup-cert">
                {signups.detail.cert.title}
              </Card.Title>
              <Card.Description>
                {signups.detail.cert.description}
              </Card.Description>
            </Card.Header>
            {/* 7차 #8 — 거래처 상세와 같은 꼴: 첫 줄 아이콘 + 파일 이름(크기) · 다음 줄 단추(sm) */}
            <Card.Content className="flex flex-col items-start gap-2 text-start">
              <span className="flex min-w-0 items-start gap-2 text-sm">
                <FileText
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-muted"
                />
                <span className="min-w-0">
                  <Wrap>{s.bizCert.name}</Wrap>
                  <span className="ms-2 whitespace-nowrap text-muted tabular-nums">
                    {formatBytes(s.bizCert.size)}
                  </span>
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                <NewTabLink
                  href={s.bizCert.url}
                  size="sm"
                  srText={signups.detail.cert.openSr}
                >
                  {signups.detail.cert.open}
                </NewTabLink>
              </span>
            </Card.Content>
          </Card>
        </div>
        <AsidePanel label={signups.detail.aside.title}>
          <SummaryCard
            title={signups.detail.aside.title}
            items={[
              {
                label: signups.fields.status,
                value: (
                  <StatusBadge
                    status={SIGNUP_STATUS_LABEL[s.status]}
                    map={SIGNUP_TONES}
                  />
                ),
              },
              {
                label: signups.fields.appliedAt,
                value: (
                  <span className="tabular-nums">
                    {formatDateTime(s.appliedAt)}
                  </span>
                ),
              },
              ...(s.previousRejectReason
                ? [
                    {
                      label: signups.detail.aside.previousReject,
                      value: <Wrap>{s.previousRejectReason}</Wrap>,
                    },
                  ]
                : []),
            ]}
          />
          {pending && (
            <p className="text-sm leading-6 text-muted">
              {signups.detail.aside.note}
            </p>
          )}
        </AsidePanel>
      </div>

      {open === "approve" && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && close()}
          title={signups.detail.approveDialog.title(
            eul(`『${s.companyName}』`)
          )}
          body={
            <div className="flex flex-col gap-3">
              <SelectInput
                id="signup-grade"
                label={signups.fields.grade}
                value={grade}
                onChange={(v) => {
                  setGrade(v)
                  setFieldError(undefined)
                }}
                options={grades.map((g) => ({ id: g.id, label: g.name }))}
                placeholder={signups.detail.approveDialog.gradePlaceholder}
                help={
                  picked
                    ? signups.detail.approveDialog.gradeHelp(permText(picked))
                    : undefined
                }
                error={fieldError}
              />
              <TextInput
                id="signup-rate"
                label={signups.detail.approveDialog.rateLabel}
                value={rate}
                onChange={(v) => {
                  setRate(v)
                  setRateError(undefined)
                }}
                help={signups.detail.approveDialog.rateHelp}
                error={rateError}
              />
              {why ?? <p>{signups.detail.approveDialog.body}</p>}
            </div>
          }
          action={signups.detail.approve}
          tone="primary"
          onConfirm={approve}
        />
      )}
      {open === "reject" && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && close()}
          title={signups.detail.rejectDialog.title(s.companyName)}
          body={
            <div className="flex flex-col gap-3">
              <TextAreaInput
                id="signup-reason"
                label={signups.detail.rejectDialog.reasonLabel}
                value={reason}
                onChange={(v) => {
                  setReason(v.slice(0, REJECT_REASON_MAX))
                  setFieldError(undefined)
                }}
                placeholder={signups.detail.rejectDialog.reasonPlaceholder}
                help={signups.detail.rejectDialog.reasonHelp(
                  REJECT_REASON_MIN,
                  REJECT_REASON_MAX
                )}
                error={fieldError}
                autoFocus
              />
              {why ?? <p>{signups.detail.rejectDialog.body}</p>}
            </div>
          }
          action={signups.detail.reject}
          onConfirm={reject}
        />
      )}
    </div>
  )
}
