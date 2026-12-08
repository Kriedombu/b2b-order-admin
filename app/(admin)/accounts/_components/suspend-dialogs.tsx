"use client"

// 거래처 정지 · 정지 해제 창(1.10.0 · 8-① · N11 — 최고 관리자만 · 결정 ①). 쪽이 역할을 보고 단추를 그리고, 목 · 서버도 403으로 막는다
//  - 정지: 사유 칸(2-200자 — 거래처 상세 머리 · 감사 기록에 남는다) + 일어나는 일 → POST /admin/accounts/{id}/suspend → 알림 → 이 화면을 새로
//  - 정지 해제: 확인만 → POST …/resume → 알림 → 이 화면을 새로
//  - 실패: 사유 칸 오류(422)는 그 칸에 · 다른 창에서 이미 처리함(409 ALREADY_SUSPENDED · NOT_SUSPENDED)은 창 안 이유 + 「새로고침」 · 그 밖은 창 안 이유(창은 열린 채)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"

import { ConfirmDanger } from "@/components/kit/confirm"
import { TextAreaInput } from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import {
  newIdempotencyKey,
  resumeAccount,
  suspendAccount,
} from "@/lib/api/client"
import { demoAware } from "@/lib/api/messages"
import type { AccountDetail, Problem } from "@/lib/api/types"
import { SUSPEND_REASON_MAX, SUSPEND_REASON_MIN } from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"

/** 창 안 거절 — 이유 한 줄 + (다른 창에서 이미 처리했으면) 「새로고침」 */
function Refusal({ p, onReload }: { p: Problem; onReload: () => void }) {
  const stale = p.code === "ALREADY_SUSPENDED" || p.code === "NOT_SUSPENDED"
  return (
    <div role="alert" className="flex flex-col gap-2">
      <p className="text-danger">
        <strong className="font-semibold">{p.title}</strong> — {p.detail}
      </p>
      {stale && (
        <div>
          <Button size="sm" variant="outline" onPress={onReload}>
            {accounts.reload}
          </Button>
        </div>
      )}
    </div>
  )
}

export function SuspendDialog({
  account: a,
  review,
  onClose,
}: {
  account: AccountDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [reason, setReason] = useState("")
  const [field, setField] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const reload = () => {
    onClose()
    router.refresh()
  }

  const confirm = async () => {
    setRefusal(null)
    const text = reason.trim()
    if (text.length < SUSPEND_REASON_MIN || text.length > SUSPEND_REASON_MAX) {
      setField(
        accounts.suspendDialog.reasonInvalid(
          SUSPEND_REASON_MIN,
          SUSPEND_REASON_MAX
        )
      )
      throw new Error("VALIDATION")
    }
    const r = await suspendAccount(
      a.id,
      { reason: text },
      newIdempotencyKey(),
      review
    )
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
      if (fe) setField(fe.message)
      // 데모 체험 거래처(1.14.0 DEMO_LOCKED)는 화면 문구로
      else setRefusal(demoAware(r.problem))
      throw new Error(r.problem.code)
    }
    toast.success(accounts.suspendDialog.done(a.companyName))
    router.refresh()
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={accounts.suspendDialog.title(a.companyName)}
      body={
        <div className="flex flex-col gap-3">
          <TextAreaInput
            id="suspend-reason"
            label={accounts.suspendDialog.reasonLabel}
            value={reason}
            onChange={(v) => {
              setReason(v.slice(0, SUSPEND_REASON_MAX))
              setField(undefined)
            }}
            placeholder={accounts.suspendDialog.reasonPlaceholder}
            help={accounts.suspendDialog.reasonHelp(
              SUSPEND_REASON_MIN,
              SUSPEND_REASON_MAX
            )}
            error={field}
            autoFocus
          />
          {refusal ? (
            <Refusal p={refusal} onReload={reload} />
          ) : (
            <ul className="list-disc ps-5">
              <li>{accounts.suspendDialog.effects.logout}</li>
              <li>{accounts.suspendDialog.effects.ongoing}</li>
              <li>{accounts.suspendDialog.effects.bizNo}</li>
            </ul>
          )}
        </div>
      }
      action={accounts.detail.head.suspend}
      onConfirm={confirm}
    />
  )
}

export function ResumeDialog({
  account: a,
  review,
  onClose,
}: {
  account: AccountDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const reload = () => {
    onClose()
    router.refresh()
  }

  const confirm = async () => {
    setRefusal(null)
    const r = await resumeAccount(a.id, newIdempotencyKey(), review)
    if (!r.ok) {
      setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(accounts.resumeDialog.done(a.companyName))
    router.refresh()
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={accounts.resumeDialog.title(a.companyName)}
      body={
        refusal ? (
          <Refusal p={refusal} onReload={reload} />
        ) : (
          <p>{accounts.resumeDialog.body}</p>
        )
      }
      action={accounts.detail.head.resume}
      tone="primary"
      onConfirm={confirm}
    />
  )
}
