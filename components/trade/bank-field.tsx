"use client"

// 은행 칸(1.10.0 결정 ⑭ · 6차 ④ 8 — 사용자 웹 BankField 꼴) — 목록에서 선택 · 없으면 「기타(직접 입력)」 → 은행 이름 칸 → 「기타: 이름」으로 보낸다.
// 설정 입금 계좌 · 담당자 취소 환불 계좌가 같이 쓴다. 값은 고르기 · 이름 한 쌍(BankDraft) — 보낼 글은 bankValueOf, 저장된 글 → 쌍은 bankDraftOf.
// 판정은 백엔드 isBank(src/shop/rules.ts — 목록 안 이름 또는 「기타: 이름」 · 30자까지)와 같다(lib/b2b.ts isBank)
import { SelectInput, TextInput } from "@/components/kit/form-fields"
import { BANK_OTHER_PREFIX } from "@/lib/b2b"
import { common } from "@/lib/copy/common"

/** 고르기 값 「기타(직접 입력)」 */
export const BANK_OTHER = "__other"
const MAX = 30

export type BankDraft = { bank: string; other: string }

/** 저장된 은행 글 → 고르기 · 이름(목록에 없는 옛 값은 이름 칸에 그대로) */
export function bankDraftOf(
  value: string,
  banks: readonly string[]
): BankDraft {
  if (!value) return { bank: "", other: "" }
  if (banks.includes(value)) return { bank: value, other: "" }
  return {
    bank: BANK_OTHER,
    other: value.startsWith(BANK_OTHER_PREFIX)
      ? value.slice(BANK_OTHER_PREFIX.length)
      : value,
  }
}

/** 보낼 은행 글 — 목록 이름 또는 「기타: 이름」 */
export const bankValueOf = (d: BankDraft) =>
  d.bank === BANK_OTHER ? `${BANK_OTHER_PREFIX}${d.other.trim()}` : d.bank

/** 칸 오류 — 고르기(bank) · 이름(other) */
export function bankErrors(d: BankDraft): { bank?: string; other?: string } {
  if (!d.bank) return { bank: common.bank.required }
  if (d.bank !== BANK_OTHER) return {}
  if (!d.other.trim()) return { other: common.bank.otherRequired }
  if (bankValueOf(d).length > MAX)
    return { other: common.bank.otherMax(MAX - BANK_OTHER_PREFIX.length) }
  return {}
}

export function BankField({
  id,
  value,
  onChange,
  banks,
  errors = {},
  label = common.bank.label,
  otherLabel = common.bank.otherLabel,
}: {
  /** 요소 id 머리 — 고르기 <id> · 이름 <id>-other */
  id: string
  value: BankDraft
  onChange: (next: BankDraft) => void
  banks: readonly string[]
  errors?: { bank?: string; other?: string }
  label?: string
  otherLabel?: string
}) {
  return (
    <>
      <SelectInput
        id={id}
        label={label}
        value={value.bank}
        onChange={(bank) => onChange({ ...value, bank })}
        options={[...banks, { id: BANK_OTHER, label: common.bank.other }]}
        placeholder={common.bank.placeholder}
        error={errors.bank}
      />
      {value.bank === BANK_OTHER && (
        <TextInput
          id={`${id}-other`}
          label={otherLabel}
          value={value.other}
          onChange={(other) => onChange({ ...value, other })}
          help={common.bank.otherHelp}
          error={errors.other}
        />
      )}
    </>
  )
}
