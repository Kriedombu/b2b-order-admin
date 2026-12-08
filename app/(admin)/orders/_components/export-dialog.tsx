"use client"

// 주문 내려받기 창(M12 · MA25) — 받는 분 · 연락처 · 주소가 든 개인정보라 비밀번호를 다시 묻는다(최고 관리자만 — 운영자에게는 단추를 두지 않고 서버도 403).
// 주문 목록의 지금 거르기 그대로 내려받는다(MA13). 틀린 비밀번호는 칸 오류(창은 열린 채) · 내려받으면 감사 기록 「주문 내려받기」
// 한 번에 1만 건까지(1.12.0 · 라 — 안내 글 · 넘으면 서버 422 from → 창 안 알림 · 6차 #25)
// 비밀번호 다시 확인 10분(1.11.0 · 사): 이 세션의 창 안이면 칸 없이 내려받는다 · 서버가 403 REAUTH_REQUIRED면 칸을 보이고 그 글(components/platform/reauth.ts)
import { useRef, useState } from "react"

import { ConfirmDanger } from "@/components/kit/confirm"
import { TextInput } from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import { useReauth } from "@/components/platform/reauth"
import { downloadOrders } from "@/lib/api/client"
import type { OrderExportRequest, Problem } from "@/lib/api/types"
import { orders } from "@/lib/copy/orders"
import { formatDateTime } from "@/lib/format"

export function OrderExportDialog({
  filters,
  summary,
  onClose,
}: {
  /** 주문 목록의 거르기(그대로 보낸다) */
  filters: Omit<OrderExportRequest, "password">
  /** 걸린 조건 글 — 「전체 주문」 · 「상태: 출고 준비」 … */
  summary: string
  onClose: () => void
}) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  // 「다운로드 취소」(W8 운영-19) — 주문이 많으면 만드는 데 오래 걸린다(스테이징 17초 실측 — 백엔드 RC-023)
  const abort = useRef<AbortController | null>(null)
  const reauth = useReauth()
  const ask = reauth.until === null
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={orders.export.title}
      body={
        <div className="flex flex-col gap-3">
          <p>
            {summary} {orders.export.body}
          </p>
          <p className="text-muted">{orders.export.limit}</p>
          {ask ? (
            <TextInput
              id="export-password"
              label={orders.export.password}
              type="password"
              value={password}
              onChange={(v) => {
                setPassword(v)
                setError(undefined)
              }}
              help={orders.export.passwordHelp}
              error={error}
              autoFocus
            />
          ) : (
            <p className="text-muted">
              {orders.export.reauthOk(formatDateTime(reauth.until!))}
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
      action={orders.export.action}
      tone="primary"
      busyNote={orders.export.busy}
      onAbort={() => abort.current?.abort()}
      abortLabel={orders.export.abort}
      onConfirm={async () => {
        setRefusal(null)
        if (ask && !password) {
          setError(orders.export.passwordRequired)
          throw new Error("VALIDATION")
        }
        abort.current = new AbortController()
        const r = await downloadOrders(
          ask ? { ...filters, password } : filters,
          abort.current.signal
        )
        abort.current = null
        if (!r.ok && "aborted" in r) {
          toast.success(orders.export.aborted)
          return
        }
        if (!r.ok) {
          // 비밀번호 칸의 422만 칸 밑 · 다른 칸(거르기 · 건수 상한 등)의 422는 창 안 알림(감사 기록 내려받기와 같은 꼴 — 6차 #25)
          const fe =
            r.problem.status === 422 ? r.problem.errors?.[0] : undefined
          if (fe?.field === "password") setError(fe.message)
          else if (fe)
            setRefusal({
              ...r.problem,
              title: orders.export.failed,
              detail: fe.message,
            })
          else setRefusal(r.problem)
          // 창이 끝났다(다른 탭 · 시간 지남) — 칸을 보이고 서버 글을 그대로
          if (r.problem.code === "REAUTH_REQUIRED") reauth.expire()
          throw new Error(r.problem.code)
        }
        if (ask) void reauth.refresh()
        toast.success(orders.export.done)
      }}
    />
  )
}
