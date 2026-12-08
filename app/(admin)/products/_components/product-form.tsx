"use client"

// 상품 만들기(브라우저 쪽) — 관리자 초대 폼의 꼴: 머리에 [취소][만들기] · 카드 셋(기본 정보 · 수량 · 재고 · 가격 · 표시) | 옆칸 「만들면」 안내.
// 서버 422 → 요약(맨 위 · 초점 이동 · 항목 → 그 칸) + 칸 아래 오류. 같은 품번(409 SKU_TAKEN)은 품번 칸 오류로 보인다.
// 두 번 눌러도 한 번 — 저장 중 isPending + 같은 시도는 같은 Idempotency-Key. 쓰다 만 내용이 있으면 떠날 때 묻는다(취소 · ← 목록 · 탭 닫기)
import { BusyMark } from "@/components/kit/busy-mark"
import { useId, useRef, useState, type FormEvent } from "react"
import { Alert, Button, Card } from "@heroui/react"

import { BTN_H } from "@/components/kit/button-link"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { ErrorSummary } from "@/components/kit/error-summary"
import {
  AmountInput,
  ChecksInput,
  Ko,
  SelectInput,
  TextAreaInput,
  TextInput,
  type Register,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import { createProduct, newIdempotencyKey } from "@/lib/api/client"
import type { FieldError, ProductInput, Problem } from "@/lib/api/types"
import { eul } from "@/lib/b2b"
import { products } from "@/lib/copy/products"

import { AudienceField, type AudienceAccount } from "./audience-field"
import type { ProductValues } from "./values"

/** 칸 이름 — 서버 오류의 field(묶음은 pack.per · pack.unit → packPer · packUnit) */
type Key =
  | "sku"
  | "name"
  | "categoryId"
  | "spec"
  | "material"
  | "description"
  | "packPer"
  | "packUnit"
  | "moq"
  | "step"
  | "listPrice"
  | "stockQty"
  | "lowStock"
  | "audienceAccountIds"
const ORDER: Key[] = [
  "sku",
  "name",
  "categoryId",
  "spec",
  "material",
  "description",
  "packPer",
  "packUnit",
  "moq",
  "step",
  "listPrice",
  "stockQty",
  "lowStock",
  "audienceAccountIds",
]
const LABEL: Record<Key, string> = {
  sku: products.fields.sku,
  name: products.fields.name,
  categoryId: products.fields.category,
  spec: products.fields.spec,
  material: products.fields.material,
  description: products.fields.description,
  packPer: products.fields.packPer,
  packUnit: products.fields.packUnit,
  moq: "MOQ",
  step: products.fields.step,
  listPrice: products.fields.listPrice,
  stockQty: products.fields.stock,
  lowStock: products.fields.lowStock,
  audienceAccountIds: products.fields.audienceIds,
}
/** 서버 field → 칸 이름 */
const keyOf = (field: string) =>
  field === "pack.per" ? "packPer" : field === "pack.unit" ? "packUnit" : field
const FLAGS = [
  {
    id: "isNew",
    label: products.badges.isNew,
    help: products.flags.isNewHelp,
  },
  {
    id: "isPick",
    label: products.badges.isPick,
    help: products.flags.isPickHelp,
  },
  {
    id: "returnable",
    label: products.flags.returnable,
    help: products.flags.returnableHelp,
  },
]
/** 판매 중지로 등록(1.10.0 · 마-03) — 미리 등록해 두고 나중에 상세 「다시 판매」로 연다 */
const SALE_FLAG = [
  {
    id: "discontinued",
    label: products.flags.discontinued,
    help: products.flags.discontinuedHelp,
  },
]
const LIST = "/products"

export function ProductForm({
  initial,
  errors: initialErrors,
  categories,
  accounts,
  review,
}: {
  initial: ProductValues
  errors?: FieldError[]
  categories: { id: string; label: string }[]
  /** 공개 대상 고르기의 보기(승인 · 정지 거래처) */
  accounts: AudienceAccount[]
  review: string | null
}) {
  const uid = useId()
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>(() =>
    Object.fromEntries(
      (initialErrors ?? []).map((e) => [keyOf(e.field), e.message])
    )
  )
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)
  const keyRef = useRef<string | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const fieldEls = useRef<Partial<Record<Key, HTMLElement | null>>>({})
  const register =
    (k: Key): Register =>
    (el) => {
      fieldEls.current[k] = el
    }
  const set =
    <K extends keyof ProductValues>(k: K) =>
    (v: ProductValues[K]) =>
      setValues((s) => ({ ...s, [k]: v }))

  const dirty = JSON.stringify(values) !== JSON.stringify(initial)
  // 떠날 때 안내(6차 초안 결정 — 링크 · 뒤로는 우리 창 · 새로 고침 · 닫기는 브라우저 경고 · components/kit/leave-guard.tsx)
  const leave = useLeaveGuard(dirty, { body: products.form.leave.body })
  const go = leave.go

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    setPending(true)
    setProblem(null)
    keyRef.current ??= newIdempotencyKey()
    const v = values
    const body = {
      sku: v.sku.trim().toUpperCase(),
      name: v.name,
      categoryId: v.categoryId || undefined,
      spec: v.spec,
      material: v.material,
      description: v.description,
      pack: { per: v.packPer, unit: v.packUnit },
      moq: v.moq,
      step: v.step,
      listPrice: v.listPrice,
      stockQty: v.stockQty,
      lowStock: v.lowStock,
      isNew: v.flags.includes("isNew"),
      isPick: v.flags.includes("isPick"),
      returnable: v.flags.includes("returnable"),
      discontinued: v.discontinued,
      audience: v.audience,
      ...(v.audience === "selected"
        ? { audienceAccountIds: v.audienceIds }
        : {}),
    } as unknown as ProductInput
    const r = await createProduct(body, keyRef.current, review)
    keyRef.current = null
    setPending(false)
    if (r.ok) {
      toast.success(products.form.created(eul(`${r.data.sku} ${r.data.name}`)))
      leave.done(`/products/${r.data.id}`)
      return
    }
    if (r.status === 422 && r.problem.errors) {
      setErrors(
        Object.fromEntries(
          r.problem.errors.map((x) => [keyOf(x.field), x.message])
        )
      )
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    if (r.problem.code === "SKU_TAKEN") {
      setErrors({ sku: r.problem.detail ?? r.problem.title })
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setErrors({})
    setProblem(r.problem)
    toast.error(r.problem.title)
  }

  const items = ORDER.filter((k) => errors[k]).map((k) => ({
    key: k,
    label: LABEL[k],
    message: errors[k]!,
    href: `#${uid}-${k}`,
  }))
  const f = (k: Key, label = LABEL[k]) => ({
    id: `${uid}-${k}`,
    label,
    error: errors[k],
    register: register(k),
  })

  return (
    <>
      <form
        noValidate
        onSubmit={submit}
        aria-label={products.create}
        className="flex flex-col gap-6"
      >
        <div>
          <PageHead
            back={{ href: LIST, label: products.back }}
            title={products.create}
            description={products.form.description}
            actions={
              <>
                <Button
                  variant="outline"
                  className={BTN_H}
                  onPress={() => go(LIST)}
                  isDisabled={pending}
                >
                  {products.form.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className={BTN_H}
                  isPending={pending}
                >
                  <BusyMark on={pending} />
                  {products.form.submit}
                </Button>
              </>
            }
          />
        </div>

        {items.length > 0 && (
          <ErrorSummary
            ref={summaryRef}
            title={products.form.errorSummary(items.length)}
            items={items}
            onGo={(k) =>
              k === "audienceAccountIds"
                ? document.getElementById(`${uid}-audience`)?.focus()
                : fieldEls.current[k as Key]?.focus()
            }
          />
        )}
        {problem && (
          <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.title}</Alert.Title>
              <Alert.Description>{problem.detail}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-4">
            <Card role="region" aria-labelledby={`${uid}-h1`}>
              <Card.Header>
                <Card.Title id={`${uid}-h1`}>
                  {products.form.basic.title}
                </Card.Title>
                <Card.Description>
                  {products.form.basic.description}
                </Card.Description>
              </Card.Header>
              <Card.Content className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  {...f("sku")}
                  value={values.sku}
                  onChange={set("sku")}
                  placeholder={products.form.skuPlaceholder}
                  help={products.form.skuHelp}
                />
                <SelectInput
                  {...f("categoryId")}
                  value={values.categoryId}
                  onChange={set("categoryId")}
                  options={categories}
                  placeholder={products.form.categoryPlaceholder}
                />
                <TextInput
                  {...f("name")}
                  value={values.name}
                  onChange={set("name")}
                  placeholder={products.form.namePlaceholder}
                  help={products.form.nameHelp}
                />
                <TextInput
                  {...f("spec")}
                  value={values.spec}
                  onChange={set("spec")}
                  placeholder={products.form.specPlaceholder}
                  help={products.form.specHelp}
                />
                <TextInput
                  {...f("material")}
                  optional
                  value={values.material}
                  onChange={set("material")}
                  placeholder={products.form.materialPlaceholder}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Ko>
                    <AmountInput
                      {...f("packPer")}
                      value={values.packPer}
                      onChange={set("packPer")}
                      help={products.form.packPerHelp}
                    />
                  </Ko>
                  <TextInput
                    {...f("packUnit")}
                    value={values.packUnit}
                    onChange={set("packUnit")}
                    help={products.form.packUnitHelp}
                  />
                </div>
                <div className="sm:col-span-2">
                  <TextAreaInput
                    {...f("description")}
                    optional
                    value={values.description}
                    onChange={set("description")}
                  />
                </div>
              </Card.Content>
            </Card>
            <Card role="region" aria-labelledby={`${uid}-h2`}>
              <Card.Header>
                <Card.Title id={`${uid}-h2`}>
                  {products.form.qty.title}
                </Card.Title>
                <Card.Description>
                  {products.form.qty.description}
                </Card.Description>
              </Card.Header>
              <Card.Content className="grid gap-4 sm:grid-cols-2">
                <Ko>
                  <AmountInput
                    {...f("moq")}
                    value={values.moq}
                    onChange={set("moq")}
                    help={products.form.moqHelp}
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    {...f("step")}
                    value={values.step}
                    onChange={set("step")}
                    help={products.form.stepHelp}
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    {...f("stockQty")}
                    value={values.stockQty}
                    onChange={set("stockQty")}
                    help={products.form.stockHelp}
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    {...f("lowStock")}
                    value={values.lowStock}
                    onChange={set("lowStock")}
                    help={products.form.lowStockHelp}
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    {...f("listPrice", products.fields.listPriceFull)}
                    value={values.listPrice}
                    onChange={set("listPrice")}
                    help={products.form.listPriceHelp}
                  />
                </Ko>
              </Card.Content>
            </Card>
            <Card role="region" aria-labelledby={`${uid}-h4`}>
              <Card.Header>
                <Card.Title id={`${uid}-h4`}>
                  {products.fields.audience}
                </Card.Title>
                <Card.Description>
                  {products.form.audienceDescription}
                </Card.Description>
              </Card.Header>
              <Card.Content>
                <AudienceField
                  id={`${uid}-audience`}
                  audience={values.audience}
                  ids={values.audienceIds}
                  accounts={accounts}
                  onChange={(audience, audienceIds) => {
                    setValues((s) => ({ ...s, audience, audienceIds }))
                    setErrors((e) => ({ ...e, audienceAccountIds: undefined }))
                  }}
                  error={errors.audienceAccountIds}
                />
              </Card.Content>
            </Card>
            <Card role="region" aria-labelledby={`${uid}-h3`}>
              <Card.Header>
                <Card.Title id={`${uid}-h3`}>
                  {products.fields.flags}
                </Card.Title>
              </Card.Header>
              <Card.Content className="flex flex-col gap-4">
                <ChecksInput
                  id={`${uid}-flags`}
                  label={products.fields.flags}
                  value={values.flags}
                  onChange={set("flags")}
                  options={FLAGS}
                />
                <ChecksInput
                  id={`${uid}-sale`}
                  label={products.fields.sale}
                  value={values.discontinued ? ["discontinued"] : []}
                  onChange={(v) =>
                    set("discontinued")(v.includes("discontinued"))
                  }
                  options={SALE_FLAG}
                />
              </Card.Content>
            </Card>
          </div>
          <Card role="region" aria-labelledby={`${uid}-n`}>
            <Card.Header>
              <Card.Title id={`${uid}-n`}>
                {products.form.after.title}
              </Card.Title>
            </Card.Header>
            <Card.Content>
              <ul className="flex list-disc flex-col gap-2 ps-5 text-sm text-muted">
                <li>{products.form.after.shown}</li>
                <li>{products.form.after.price}</li>
                <li>{products.form.after.audit}</li>
              </ul>
            </Card.Content>
          </Card>
        </div>
      </form>
      {leave.dialog}
    </>
  )
}
