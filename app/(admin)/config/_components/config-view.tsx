"use client"

// 운영 설정(브라우저 쪽) — 구역 넷 제자리 고치기(입금 · 반품 · 견적 · 약관 판) + 부가세(읽기만).
//  - 저장을 누르면 확인 창(바뀌는 것 전 → 뒤 · 「다음 주문 · 견적부터 — 이미 낸 주문 · 보낸 견적서는 그대로」 — MA15) → PATCH(그 구역 칸만)
//  - 칸 검사는 저장 전에(범위 · 꼴) · 서버 칸 오류(422)는 칸에 · 그 밖 실패는 구역 안 · 한 번에 한 구역
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@heroui/react"

import { ConfirmDanger } from "@/components/kit/confirm"
import { DetailList, DetailSection } from "@/components/kit/detail-section"
import { AmountInput, Ko, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import {
  BankField,
  bankDraftOf,
  bankErrors,
  bankValueOf,
} from "@/components/trade/bank-field"
import { newIdempotencyKey, updateSettings } from "@/lib/api/client"
import type { AdminSettings, Problem, SettingsPatch } from "@/lib/api/types"
import { DOC_LABEL, DOC_VERSION, josa, SETTINGS_LIMITS } from "@/lib/b2b"
import { b2b } from "@/lib/copy/b2b"
import { config } from "@/lib/copy/config"

type Section = "transfer" | "return" | "quote" | "docs"
/** 은행 고르기의 「기타(직접 입력)」 값 */
type Draft = {
  transferDeadlineDays: number | null
  /** 은행 — 목록 안 이름 또는 BANK_OTHER(그때 bankOther가 이름 · 1.10.0 결정 ⑭) */
  bank: string
  bankOther: string
  number: string
  holder: string
  returnPeriodDays: number | null
  quoteValidDays: number | null
  terms: string
  privacy: string
}
/** 저장된 은행 → 고르기 값 · 직접 입력 칸(목록에 없는 옛 값은 직접 입력 칸에 그대로 — components/trade/bank-field.tsx) */
const bankDraft = (s: AdminSettings) => {
  const d = bankDraftOf(s.depositAccount.bank, s.banks)
  return { bank: d.bank, bankOther: d.other }
}
const draftOf = (s: AdminSettings): Draft => ({
  transferDeadlineDays: s.transferDeadlineDays,
  ...bankDraft(s),
  number: s.depositAccount.number,
  holder: s.depositAccount.holder,
  returnPeriodDays: s.returnPeriodDays,
  quoteValidDays: s.quoteValidDays,
  terms: s.documents.find((d) => d.doc === "terms")?.version ?? "",
  privacy: s.documents.find((d) => d.doc === "privacy")?.version ?? "",
})
/** 서버 칸 이름 → 초안 칸 */
const fieldKey = (f: string) =>
  f.startsWith("depositAccount.")
    ? f.slice("depositAccount.".length)
    : f.startsWith("documents.")
      ? f.slice("documents.".length)
      : f

export function ConfigView({ settings: s }: { settings: AdminSettings }) {
  const router = useRouter()
  const [editing, setEditing] = useState<Section | null>(null)
  const [draft, setDraft] = useState(() => draftOf(s))
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [problem, setProblem] = useState<Problem | null>(null)
  const [confirm, setConfirm] = useState<{
    body: SettingsPatch
    changes: string[]
  } | null>(null)

  const set =
    <K extends keyof Draft>(k: K) =>
    (v: Draft[K]) => {
      setDraft((d) => ({ ...d, [k]: v }))
      setErrors((e) => ({ ...e, [k]: undefined }))
    }
  const start = (sec: Section) => {
    setDraft(draftOf(s))
    setErrors({})
    setProblem(null)
    setEditing(sec)
  }
  const days = (
    k: "transferDeadlineDays" | "returnPeriodDays" | "quoteValidDays",
    label: string,
    e: Record<string, string>
  ) => {
    const [min, max] = SETTINGS_LIMITS[k]
    const v = draft[k]
    if (v === null || !Number.isInteger(v) || v < min || v > max)
      e[k] = config.errors.daysRange(josa(label, b2b.josa.eun), min, max)
  }

  /** 저장 — 칸 검사 → 바뀐 것만 모아 확인 창 */
  const submit = (sec: Section) => (ev: FormEvent) => {
    ev.preventDefault()
    const e: Record<string, string> = {}
    const body: SettingsPatch = {}
    const changes: string[] = []
    if (sec === "transfer") {
      days("transferDeadlineDays", config.fields.transferDeadline, e)
      // 은행은 목록에서 고르기 · 없으면 「기타: 은행 이름」(1.10.0 · 결정 ⑭ — 30자까지)
      const bd = { bank: draft.bank, other: draft.bankOther }
      const bank = bankValueOf(bd)
      const be = bankErrors(bd)
      if (be.bank) e.bank = be.bank
      if (be.other) e.bankOther = be.other
      if (!/^[0-9-]{6,20}$/.test(draft.number.trim()))
        e.number = config.errors.number
      if (!draft.holder.trim()) e.holder = config.errors.holder
      if (draft.transferDeadlineDays !== s.transferDeadlineDays) {
        body.transferDeadlineDays = draft.transferDeadlineDays ?? undefined
        changes.push(
          config.changes.days(
            config.fields.transferDeadline,
            s.transferDeadlineDays,
            draft.transferDeadlineDays
          )
        )
      }
      const acc = {
        bank,
        number: draft.number.trim(),
        holder: draft.holder.trim(),
      }
      if (JSON.stringify(acc) !== JSON.stringify(s.depositAccount)) {
        body.depositAccount = acc
        changes.push(
          config.changes.account(
            config.fields.depositAccount,
            `${s.depositAccount.bank} ${s.depositAccount.number}(${s.depositAccount.holder})`,
            `${acc.bank} ${acc.number}(${acc.holder})`
          )
        )
      }
    }
    if (sec === "return") {
      days("returnPeriodDays", config.fields.returnPeriod, e)
      if (draft.returnPeriodDays !== s.returnPeriodDays) {
        body.returnPeriodDays = draft.returnPeriodDays ?? undefined
        changes.push(
          config.changes.days(
            config.fields.returnPeriod,
            s.returnPeriodDays,
            draft.returnPeriodDays
          )
        )
      }
    }
    if (sec === "quote") {
      days("quoteValidDays", config.fields.quoteValid, e)
      if (draft.quoteValidDays !== s.quoteValidDays) {
        body.quoteValidDays = draft.quoteValidDays ?? undefined
        changes.push(
          config.changes.days(
            config.fields.quoteValid,
            s.quoteValidDays,
            draft.quoteValidDays
          )
        )
      }
    }
    if (sec === "docs") {
      const docs: NonNullable<SettingsPatch["documents"]> = []
      for (const doc of ["terms", "privacy"] as const) {
        const v = draft[doc].trim()
        if (!DOC_VERSION.test(v))
          e[doc] = config.errors.docVersion(DOC_LABEL[doc])
        const was = s.documents.find((d) => d.doc === doc)?.version
        if (v !== was) {
          docs.push({ doc, version: v })
          changes.push(config.changes.docVersion(DOC_LABEL[doc], was, v))
        }
      }
      if (docs.length) body.documents = docs
    }
    if (!Object.keys(e).length && !changes.length)
      e[
        sec === "transfer"
          ? "transferDeadlineDays"
          : sec === "return"
            ? "returnPeriodDays"
            : sec === "quote"
              ? "quoteValidDays"
              : "terms"
      ] = config.errors.unchanged
    setErrors(e)
    if (Object.keys(e).length) return
    setConfirm({ body, changes })
  }

  const sec = (k: Section) => ({
    editing: editing === k,
    locked: editing !== null && editing !== k,
    problem:
      editing === k && problem
        ? { title: problem.title, detail: problem.detail ?? "" }
        : null,
    onEdit: () => start(k),
    onCancel: () => {
      setEditing(null)
      setErrors({})
      setProblem(null)
    },
    onSubmit: submit(k),
  })
  const daysInput = (
    k: "transferDeadlineDays" | "returnPeriodDays" | "quoteValidDays",
    label: string,
    help: string
  ) => (
    <Ko>
      <AmountInput
        id={`cfg-${k}`}
        label={config.format.daysLabel(label)}
        value={draft[k]}
        onChange={set(k)}
        help={help}
        error={errors[k]}
        autoFocus
      />
    </Ko>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={config.page.title}
        description={config.page.description}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <DetailSection
          title={config.sections.transfer.title}
          description={config.sections.transfer.description}
          {...sec("transfer")}
          view={
            <DetailList
              items={[
                {
                  label: config.fields.transferDeadline,
                  value: (
                    <span className="tabular-nums">
                      {config.format.days(s.transferDeadlineDays)}
                    </span>
                  ),
                },
                {
                  label: config.fields.depositAccount,
                  value: (
                    <span className="[overflow-wrap:anywhere] tabular-nums">
                      {s.depositAccount.bank} {s.depositAccount.number}(
                      {s.depositAccount.holder})
                    </span>
                  ),
                },
              ]}
            />
          }
          form={
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {daysInput(
                  "transferDeadlineDays",
                  config.fields.transferDeadline,
                  config.format.dayRange(
                    SETTINGS_LIMITS.transferDeadlineDays[0],
                    SETTINGS_LIMITS.transferDeadlineDays[1]
                  )
                )}
              </div>
              <BankField
                id="cfg-bank"
                value={{ bank: draft.bank, other: draft.bankOther }}
                onChange={(v) =>
                  setDraft((d) => ({ ...d, bank: v.bank, bankOther: v.other }))
                }
                banks={s.banks}
                errors={{ bank: errors.bank, other: errors.bankOther }}
              />
              <TextInput
                id="cfg-holder"
                label={config.fields.holder}
                value={draft.holder}
                onChange={set("holder")}
                error={errors.holder}
              />
              <div className="sm:col-span-2">
                <TextInput
                  id="cfg-number"
                  label={config.fields.number}
                  value={draft.number}
                  onChange={set("number")}
                  help={config.bank.numberHelp}
                  error={errors.number}
                />
              </div>
            </div>
          }
        />
        <DetailSection
          title={config.sections.return.title}
          description={config.sections.return.description}
          {...sec("return")}
          view={
            <DetailList
              items={[
                {
                  label: config.fields.returnPeriod,
                  value: (
                    <span className="tabular-nums">
                      {config.format.afterShipping(s.returnPeriodDays)}
                    </span>
                  ),
                },
              ]}
            />
          }
          form={daysInput(
            "returnPeriodDays",
            config.fields.returnPeriod,
            config.format.dayRange(
              SETTINGS_LIMITS.returnPeriodDays[0],
              SETTINGS_LIMITS.returnPeriodDays[1]
            )
          )}
        />
        <DetailSection
          title={config.sections.quote.title}
          description={config.sections.quote.description}
          {...sec("quote")}
          view={
            <DetailList
              items={[
                {
                  label: config.fields.quoteValid,
                  value: (
                    <span className="tabular-nums">
                      {config.format.todayPlus(s.quoteValidDays)}
                    </span>
                  ),
                },
              ]}
            />
          }
          form={daysInput(
            "quoteValidDays",
            config.fields.quoteValid,
            config.format.dayRange(
              SETTINGS_LIMITS.quoteValidDays[0],
              SETTINGS_LIMITS.quoteValidDays[1]
            )
          )}
        />
        <DetailSection
          title={config.sections.docs.title}
          description={config.sections.docs.description}
          {...sec("docs")}
          view={
            <DetailList
              items={s.documents.map((d) => ({
                label: DOC_LABEL[d.doc],
                value: <span className="tabular-nums">{d.version}</span>,
              }))}
            />
          }
          form={
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                id="cfg-terms"
                label={config.fields.termsVersion}
                value={draft.terms}
                onChange={set("terms")}
                help="YYYY-MM-DD"
                error={errors.terms}
                autoFocus
              />
              <TextInput
                id="cfg-privacy"
                label={config.fields.privacyVersion}
                value={draft.privacy}
                onChange={set("privacy")}
                help="YYYY-MM-DD"
                error={errors.privacy}
              />
            </div>
          }
        />
        <Card role="region" aria-labelledby="cfg-vat">
          <Card.Header>
            <Card.Title id="cfg-vat">{config.sections.vat.title}</Card.Title>
            <Card.Description>
              {config.sections.vat.description}
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <DetailList
              items={[
                {
                  label: config.fields.vatRate,
                  value: (
                    <span className="tabular-nums">
                      {config.format.vat(Math.round(s.vatRate * 100))}
                    </span>
                  ),
                },
              ]}
            />
          </Card.Content>
        </Card>
      </div>

      {confirm && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && setConfirm(null)}
          title={config.confirm.title}
          body={
            <div className="flex flex-col gap-2">
              <ul className="flex list-disc flex-col gap-1 ps-5 tabular-nums">
                {confirm.changes.map((c) => (
                  <li key={c} className="[overflow-wrap:anywhere]">
                    {c}
                  </li>
                ))}
              </ul>
              <p className="font-medium">{config.confirm.note}</p>
            </div>
          }
          action={config.confirm.action}
          tone="primary"
          onConfirm={async () => {
            setProblem(null)
            const r = await updateSettings(confirm.body, newIdempotencyKey())
            if (!r.ok) {
              const fe = r.problem.status === 422 ? r.problem.errors : undefined
              if (fe?.length)
                setErrors(
                  Object.fromEntries(
                    fe.map((x) => [fieldKey(x.field), x.message])
                  )
                )
              else setProblem(r.problem)
              return
            }
            toast.success(config.confirm.done)
            setEditing(null)
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
