"use client"

// 문의 상세(브라우저 쪽) — 머리(← 목록 · 제목 · 상태 배지 · 거래처 · 문의일) → 두 열(문의 본문 · 답변 | 옆칸 거래처 · 붙은 상품 · 주문).
//  - 답변: 답변 대기면 쓰는 칸이 처음부터 열려 있다(자주 하는 일 — 기준 ①) · 보낸 답변은 「고치기」로 고친다(MQ12 — 고친 때가 남는다 · 거래처 알림 없음 · A23)
//  - 칸 오류(422)는 칸에 · 그 밖 실패는 구역 안
import { useState, type FormEvent } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { useRouter } from "next/navigation"
import { Card } from "@heroui/react"

import { DetailSection } from "@/components/kit/detail-section"
import { TextAreaInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { StatusBadge } from "@/components/kit/status-badge"
import { toast } from "@/components/kit/toaster"
import { answerInquiry, newIdempotencyKey } from "@/lib/api/client"
import type { AdminInquiry, Problem } from "@/lib/api/types"
import { INQUIRY_STATUS_LABEL, INQUIRY_TONES, TEXT_LIMITS } from "@/lib/b2b"
import { inquiries } from "@/lib/copy/inquiries"
import { formatDateTime } from "@/lib/format"

const C = inquiries.detail

const [MIN, MAX] = TEXT_LIMITS.answer
const link =
  "font-medium text-link underline-offset-4 [overflow-wrap:anywhere] hover:underline"

export function InquiryDetailView({
  listHref,
  inquiry: q,
  review,
}: {
  /** 「목록」 주소 — 들어온 목록의 조건(from · W8 개선 운영-03) */
  listHref: string
  inquiry: AdminInquiry
  review: string | null
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(q.answer === null)
  const [text, setText] = useState(q.answer ?? "")
  const [error, setError] = useState<string | undefined>()
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    const t = text.trim()
    if (t.length < MIN) return setError(C.errors.min(MIN))
    if (t.length > MAX) return setError(C.errors.max(MAX))
    if (t === q.answer) return setError(C.errors.unchanged)
    setPending(true)
    setProblem(null)
    const r = await answerInquiry(
      q.id,
      { answer: t },
      newIdempotencyKey(),
      review
    )
    setPending(false)
    if (r.ok) {
      toast.success(q.answer === null ? C.toast.sent : C.toast.updated)
      setEditing(false)
      router.refresh()
      return
    }
    const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
    if (fe) setError(fe.message)
    else setProblem(r.problem)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: listHref, label: inquiries.back }}
        title={q.subject}
        badge={
          <StatusBadge
            status={INQUIRY_STATUS_LABEL[q.status]}
            map={INQUIRY_TONES}
          />
        }
        meta={
          <span className="[overflow-wrap:anywhere]">
            {C.head(q.companyName)}{" "}
            <span className="tabular-nums">{formatDateTime(q.createdAt)}</span>
          </span>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card role="region" aria-labelledby="inq-body">
            <Card.Header>
              <Card.Title id="inq-body">{C.body}</Card.Title>
            </Card.Header>
            <Card.Content>
              <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                {q.body}
              </p>
            </Card.Content>
          </Card>
          <DetailSection
            title={C.answer}
            description={
              q.answeredAt
                ? C.answered(
                    formatDateTime(q.answeredAt),
                    q.answerEditedAt
                      ? C.edited(formatDateTime(q.answerEditedAt))
                      : ""
                  )
                : C.unanswered
            }
            editing={editing}
            pending={pending}
            problem={
              problem
                ? { title: problem.title, detail: problem.detail ?? "" }
                : null
            }
            onEdit={() => {
              setText(q.answer ?? "")
              setError(undefined)
              setProblem(null)
              setEditing(true)
            }}
            onCancel={() => {
              // 답변 대기면 닫을 곳이 없다 — 쓰던 글만 비운다
              setText(q.answer ?? "")
              setError(undefined)
              setProblem(null)
              if (q.answer !== null) setEditing(false)
            }}
            onSubmit={save}
            saveLabel={q.answer === null ? C.submit : C.save}
            view={
              q.answer ? (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {q.answer}
                </p>
              ) : (
                <p className="text-sm text-muted">{C.none}</p>
              )
            }
            form={
              <TextAreaInput
                id="inq-answer"
                label={C.answer}
                value={text}
                onChange={(v) => {
                  setText(v)
                  setError(undefined)
                }}
                help={C.help(MIN, MAX)}
                error={error}
                autoFocus={q.answer !== null}
              />
            }
          />
        </div>
        <AsidePanel label={C.aside.label}>
          <SummaryCard
            title={C.aside.title}
            items={[
              {
                label: C.aside.company,
                value: (
                  <Link
                    prefetch={false}
                    href={`/accounts/${q.accountId}`}
                    className={link}
                  >
                    {q.companyName}
                    <NavPending />
                  </Link>
                ),
              },
              {
                label: C.aside.product,
                value: q.product ? (
                  <Link
                    prefetch={false}
                    href={`/products/${q.product.id}`}
                    className={link}
                  >
                    {`${q.product.sku} ${q.product.name}`}
                    <NavPending />
                  </Link>
                ) : (
                  <span className="text-muted">—</span>
                ),
              },
              {
                label: C.aside.order,
                value: q.order ? (
                  <Link
                    prefetch={false}
                    href={`/orders/${q.order.id}`}
                    className={`${link} tabular-nums`}
                  >
                    {q.order.number}
                    <NavPending />
                  </Link>
                ) : (
                  <span className="text-muted">—</span>
                ),
              },
            ]}
          />
        </AsidePanel>
      </div>
    </div>
  )
}
