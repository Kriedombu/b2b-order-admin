"use client"

// 사업자등록증 교체(1.11.0 · 아 — 최고 관리자만 · 계약 adminReplaceAccountBizCert) — 「회사 · 담당자」 구역의 등록증 줄 「등록증 교체」로 연다.
//  - 파일(JPG · PNG · 4MB까지 — 형식은 서버가 파일 내용으로 다시 본다) + 수정 사유(2-200자 — 감사 기록) → PUT multipart
//  - 칸 오류(화면 검사 · 서버 422 file · reason)는 그 칸에 · 그 밖 실패는 창 안에(창은 열린 채) · 성공하면 알림 + 상세 갱신
//  - 브라우저 기본 파일 칸은 영어 문구라 숨기고 한국어 단추로 연다(components/kit/csv-import.tsx와 같은 꼴)
import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"
import { FileUp } from "lucide-react"

import { ConfirmDanger } from "@/components/kit/confirm"
import { TextAreaInput } from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import { newIdempotencyKey, replaceAccountBizCert } from "@/lib/api/client"
import type { AccountDetail, Problem } from "@/lib/api/types"
import { formatBytes } from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"

const MAX = 4 * 1_048_576
const TYPES = ["image/jpeg", "image/png"]
const T = accounts.bizCertDialog

export function BizCertDialog({
  account: a,
  review,
  onClose,
}: {
  account: AccountDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<{ file?: string; reason?: string }>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)

  const save = async () => {
    setRefusal(null)
    const e: { file?: string; reason?: string } = {}
    if (!file) e.file = T.fileRequired
    else if (file.size > MAX) e.file = T.fileTooBig
    else if (!TYPES.includes(file.type)) e.file = T.fileType
    const r0 = reason.trim()
    if (r0.length < 2 || r0.length > 200) e.reason = T.reasonInvalid
    if (Object.keys(e).length || !file) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const r = await replaceAccountBizCert(
      a.id,
      file,
      r0,
      newIdempotencyKey(),
      review
    )
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors(Object.fromEntries(fe.map((x) => [x.field, x.message])))
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(T.done(r.data.companyName))
    router.refresh()
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={T.title(a.companyName)}
      body={
        <div className="flex flex-col gap-3">
          <p>{T.body}</p>
          <div className="flex flex-col gap-1.5">
            <span id="biz-cert-file-label" className="text-sm font-medium">
              {T.file}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                className="hidden"
                tabIndex={-1}
                aria-hidden
                data-biz-cert-input
                onChange={(ev) => {
                  setFile(ev.target.files?.[0] ?? null)
                  setErrors((x) => ({ ...x, file: undefined }))
                }}
              />
              <Button
                variant="outline"
                autoFocus
                onPress={() => input.current?.click()}
                aria-labelledby="biz-cert-file-label biz-cert-file-button"
                aria-describedby="biz-cert-file-help biz-cert-file-error"
                id="biz-cert-file-button"
              >
                <FileUp aria-hidden />
                {T.choose}
              </Button>
              <span id="biz-cert-file-help" className="text-sm text-muted">
                {file ? T.chosen(file.name, formatBytes(file.size)) : T.noFile}{" "}
                · {T.help}
              </span>
            </div>
            {errors.file && (
              <p
                id="biz-cert-file-error"
                className="text-sm font-medium text-danger"
              >
                {errors.file}
              </p>
            )}
          </div>
          <TextAreaInput
            id="biz-cert-reason"
            label={T.reason}
            value={reason}
            onChange={(v) => {
              setReason(v)
              setErrors((x) => ({ ...x, reason: undefined }))
            }}
            help={T.reasonHelp}
            error={errors.reason}
          />
          {refusal && (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          )}
        </div>
      }
      action={T.action}
      tone="primary"
      onConfirm={save}
    />
  )
}
