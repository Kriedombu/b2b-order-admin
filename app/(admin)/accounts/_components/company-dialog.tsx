"use client"

// 거래처 회사 정보 고치기(W3 AD-01 · 계약 adminUpdateAccount v1.1) — 「회사 · 담당자」 카드 머리 단추로 연다.
//  - 칸 넷(상호 · 대표자 · 주소 · 회사 전화 — 처음 값은 지금 값) + 사유(필수 — 감사 기록에 남는다) → 바뀌는 것(전 → 뒤)을 창 안에 보이고 「고치기」
//  - 바꾼 칸만 보낸다. 칸 오류는 그 칸에 · 그 밖 실패는 창 안에(창은 열린 채) — 등급 · 할인율 바꾸기 창과 같은 꼴
//  - 사업자등록번호 · 담당자 · 로그인 아이디는 고치지 않는다(창 안에 어디서 바뀌는지 한 줄)
import { useState } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDanger } from "@/components/kit/confirm"
import { TextAreaInput, TextInput } from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import { newIdempotencyKey, updateAccount } from "@/lib/api/client"
import type {
  AccountCompanyPatch,
  AccountDetail,
  Problem,
} from "@/lib/api/types"
import { eul } from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"

const FIELDS = [
  { key: "name", label: accounts.fields.companyName, max: 60 },
  { key: "ceo", label: accounts.fields.ceo, max: 30 },
  { key: "address", label: accounts.fields.address, max: 120 },
  { key: "phone", label: accounts.fields.companyPhone, max: 20 },
] as const
type Key = (typeof FIELDS)[number]["key"]
type Errors = Partial<Record<Key | "reason", string>>

export function CompanyDialog({
  account: a,
  review,
  onClose,
}: {
  account: AccountDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [values, setValues] = useState<Record<Key, string>>({
    name: a.company.name,
    ceo: a.company.ceo,
    address: a.company.address,
    phone: a.company.phone,
  })
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)

  const changed = FIELDS.filter(
    (f) => values[f.key].trim() !== a.company[f.key]
  )

  const save = async () => {
    setRefusal(null)
    const e: Errors = {}
    for (const f of FIELDS) {
      const t = values[f.key].trim()
      if (!t) e[f.key] = accounts.companyDialog.required(eul(f.label))
      else if (t.length > f.max)
        e[f.key] = accounts.companyDialog.tooLong(f.max)
    }
    if (!Object.keys(e).length && !changed.length)
      e.name = accounts.companyDialog.noChange
    const r0 = reason.trim()
    if (r0.length < 2 || r0.length > 200)
      e.reason = accounts.companyDialog.reasonInvalid
    if (Object.keys(e).length) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const body: AccountCompanyPatch = { reason: r0 }
    for (const f of changed) body[f.key] = values[f.key].trim()
    const r = await updateAccount(a.id, body, newIdempotencyKey(), review)
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors(Object.fromEntries(fe.map((x) => [x.field, x.message])))
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(accounts.companyDialog.done(r.data.companyName))
    router.refresh()
  }
  const set = (k: Key, v: string) => {
    setValues((x) => ({ ...x, [k]: v }))
    setErrors((x) => ({ ...x, [k]: undefined }))
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={accounts.companyDialog.title(a.companyName)}
      body={
        <div className="flex flex-col gap-3">
          {FIELDS.map((f, i) => (
            <TextInput
              key={f.key}
              id={`company-${f.key}`}
              label={f.label}
              value={values[f.key]}
              onChange={(v) => set(f.key, v)}
              help={accounts.companyDialog.maxHelp(f.max)}
              error={errors[f.key]}
              autoFocus={i === 0}
            />
          ))}
          <TextAreaInput
            id="company-reason"
            label={accounts.companyDialog.reasonLabel}
            value={reason}
            onChange={(v) => {
              setReason(v)
              setErrors((x) => ({ ...x, reason: undefined }))
            }}
            help={accounts.companyDialog.reasonHelp}
            error={errors.reason}
          />
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {changed.length > 0 && (
                <ul className="list-disc ps-5 [overflow-wrap:anywhere]">
                  {changed.map((f) => (
                    <li key={f.key}>
                      {f.label} {a.company[f.key]} → {values[f.key].trim()}
                    </li>
                  ))}
                </ul>
              )}
              {changed.some((f) => f.key === "name") && (
                <p>{accounts.companyDialog.nameNote}</p>
              )}
              <p className="text-muted">{accounts.companyDialog.fixedNote}</p>
            </div>
          )}
        </div>
      }
      action={accounts.companyDialog.action}
      tone="primary"
      onConfirm={save}
    />
  )
}
