"use client"

// 감사 기록 내려받기 창(1.10.0 · R29 · 결정 ⑬) — 관리자 이메일 · 거래처 상호가 든 기록이라 비밀번호를 다시 묻는다(최고 관리자만 — 감사 기록 화면 자체가 최고 관리자만).
// 비밀번호 다시 확인 10분(1.11.0 · 사): 이 세션의 창 안이면 칸 없이 · 403 REAUTH_REQUIRED면 칸 + 그 글(components/platform/reauth.ts)
// 목록의 지금 거르기 그대로 · 틀린 비밀번호는 칸 오류(창은 열린 채) · 1만 줄이 넘으면 이유를 창 안에 · 내려받으면 감사 기록 「감사 기록 내려받기」(거르기 조건)
import { useState } from "react"

import { ConfirmDanger } from "@/components/kit/confirm"
import { TextInput } from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import { useReauth } from "@/components/platform/reauth"
import { downloadAudit } from "@/lib/api/client"
import type { AuditExportRequest, Problem } from "@/lib/api/types"
import { audit } from "@/lib/copy/audit"
import { formatDateTime } from "@/lib/format"

export function AuditExportDialog({
  filters,
  summary,
  onClose,
}: {
  /** 목록의 거르기(그대로 보낸다) */
  filters: Omit<AuditExportRequest, "password">
  /** 걸린 조건 글 — 「전체 기록」 · 「대상: 한빛물산」 … */
  summary: string
  onClose: () => void
}) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const reauth = useReauth()
  const ask = reauth.until === null
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={audit.export.title}
      body={
        <div className="flex flex-col gap-3">
          <p>{audit.export.body(summary)}</p>
          {ask ? (
            <TextInput
              id="audit-export-password"
              label={audit.export.password}
              type="password"
              value={password}
              onChange={(v) => {
                setPassword(v)
                setError(undefined)
              }}
              help={audit.export.help}
              error={error}
              autoFocus
            />
          ) : (
            <p className="text-muted">
              {audit.export.reauthOk(formatDateTime(reauth.until!))}
            </p>
          )}
          {refusal && (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          )}
        </div>
      }
      action={audit.export.action}
      tone="primary"
      busyNote={audit.export.busy}
      onConfirm={async () => {
        setRefusal(null)
        if (ask && !password) {
          setError(audit.export.passwordRequired)
          throw new Error("VALIDATION")
        }
        const r = await downloadAudit(ask ? { ...filters, password } : filters)
        if (!r.ok) {
          const fe =
            r.problem.status === 422 ? r.problem.errors?.[0] : undefined
          if (fe?.field === "password") setError(fe.message)
          else if (fe)
            setRefusal({
              ...r.problem,
              title: audit.export.failed,
              detail: fe.message,
            })
          else setRefusal(r.problem)
          if (r.problem.code === "REAUTH_REQUIRED") reauth.expire()
          throw new Error(r.problem.code)
        }
        if (ask) void reauth.refresh()
        toast.success(audit.export.done)
      }}
    />
  )
}
