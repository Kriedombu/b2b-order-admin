"use client"

// 공개 대상 칸(1.10.0 · 요청서 2 · 결정 ③) — 상품 등록 · 상세가 같이 쓴다.
//  - 하나 고르기: 「전체 거래처」(기본) · 「고른 거래처만」
//  - 고른 거래처만이면 거래처 체크 목록(승인 · 정지 거래처 — 서버 화면이 넘긴다) + 상호 · 사업자등록번호 검색(목록만 좁힌다 — 고른 값은 그대로) · 고른 수 / 최대 200
//  - 칸 오류(422 audienceAccountIds)는 목록 아래에. 오류 요약이 초점을 줄 자리는 묶음(id)
import { useId, useState } from "react"

import {
  ChecksInput,
  ChoiceInput,
  TextInput,
} from "@/components/kit/form-fields"
import type { ProductAudience } from "@/lib/api/types"
import { AUDIENCE_MAX, AUDIENCE_OPTIONS } from "@/lib/b2b"
import { products } from "@/lib/copy/products"
import { formatNumber } from "@/lib/format"

export type AudienceAccount = { id: string; label: string; bizNo: string }

export function AudienceField({
  id,
  audience,
  ids,
  accounts,
  onChange,
  error,
}: {
  id: string
  audience: ProductAudience
  ids: string[]
  accounts: AudienceAccount[]
  onChange: (audience: ProductAudience, ids: string[]) => void
  error?: string
}) {
  const uid = useId()
  const [q, setQ] = useState("")
  const term = q.trim().toLowerCase()
  const digits = term.replace(/[^0-9]/g, "")
  const shown = accounts.filter(
    (a) =>
      !term ||
      a.label.toLowerCase().includes(term) ||
      (digits.length >= 3 && a.bizNo.includes(digits))
  )
  return (
    <div id={id} tabIndex={-1} className="flex flex-col gap-3 outline-none">
      <ChoiceInput
        id={`${id}-mode`}
        label={products.fields.audience}
        value={audience}
        onChange={(v) => onChange(v as ProductAudience, ids)}
        options={AUDIENCE_OPTIONS}
      />
      {audience === "selected" && (
        <div className="flex flex-col gap-2 rounded-(--radius) border border-border p-3">
          <TextInput
            id={`${uid}-q`}
            label={products.audience.search}
            optional
            value={q}
            onChange={setQ}
            placeholder={products.audience.searchPlaceholder}
            help={products.audience.searchHelp(
              formatNumber(ids.length),
              formatNumber(AUDIENCE_MAX)
            )}
          />
          {shown.length ? (
            <ChecksInput
              id={`${id}-accounts`}
              label={products.fields.audienceIds}
              value={ids}
              onChange={(v) => onChange("selected", v)}
              options={shown.map((a) => ({
                id: a.id,
                label: a.label,
                help: a.bizNo,
                disabled: !ids.includes(a.id) && ids.length >= AUDIENCE_MAX,
              }))}
              columns={2}
              error={error}
            />
          ) : (
            <p className="text-sm text-muted">
              {accounts.length
                ? products.audience.noMatch
                : products.audience.noAccounts}
            </p>
          )}
          {!shown.length && error && (
            <p className="text-xs text-danger">{error}</p>
          )}
        </div>
      )}
    </div>
  )
}
