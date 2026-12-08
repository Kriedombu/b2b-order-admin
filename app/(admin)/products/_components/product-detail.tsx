"use client"

// 상품 상세(브라우저 쪽) — 머리(← 목록 · 품번 품명 · 판매 · 재고 배지 | 기본가 바꾸기 · 판매 중지/다시 판매) → 두 열(구역 넷 제자리 고치기 | 요약).
//  - 구역 고치기(상세 구역 부품 — 한 번에 한 구역): 기본 정보(품명 · 분류 · 규격 · 재질 · 설명 · 묶음) · 수량 규칙(MOQ · 단위 — MOQ는 단위의 배수) · 재고(수 · 적음 기준) · 표시(신상품 · 추천 · 반품 가능)
//    → PATCH /admin/products/{id}(그 구역 칸만) → 알림 · 제자리. 칸 오류(422)는 칸에 · 그 밖 실패는 구역 안 알림
//  - 기본가 바꾸기: 확인 창(금액 · 가격이 바뀌는 거래처 수 — listPriceAffects · 상품별 공급가 거래처는 그대로 · 이미 들어온 주문 · 보낸 견적서 그대로 — MA03 · R22)
//  - 판매 중지 · 다시 판매: 확인 창(거래처 화면에서 「주문 불가」 · 장바구니 줄은 남음 — A30)
//  - 품번은 바꿀 수 없다(보기에만)
//  - 공개 대상(1.10.0 · 요청서 2): 구역 하나 — 전체 거래처 · 고른 거래처만(거래처 고르기 · 최대 200) → PATCH audience · audienceAccountIds(목록 전체)
//  - 사진(1.4.0): 기본 정보 아래 구역 하나 — 올리기 · 순서 · 대표 · 바꾸기 · 빼기는 누를 때마다 저장(_components/product-photos.tsx)
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"

import { BTN_H } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { DetailList, DetailSection } from "@/components/kit/detail-section"
import {
  AmountInput,
  ChecksInput,
  Ko,
  SelectInput,
  TextAreaInput,
  TextInput,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { toast } from "@/components/kit/toaster"
import { newIdempotencyKey, updateProduct } from "@/lib/api/client"
import type {
  AdminCategory,
  AdminProductDetail,
  Problem,
  ProductPatch,
} from "@/lib/api/types"
import { AUDIENCE_LABEL, STOCK_LABEL, eul } from "@/lib/b2b"
import { products } from "@/lib/copy/products"
import { formatNumber, formatWon } from "@/lib/format"

import { AudienceField, type AudienceAccount } from "./audience-field"
import { FlagChips, SaleChip, StockChip } from "./badges"
import { ProductPhotos } from "./product-photos"

type Section = "basic" | "qty" | "stock" | "flags" | "audience"
const KEEP = products.detail.keep
const Wrap = ({ children }: { children: string }) => (
  <span className="[overflow-wrap:anywhere]">{children}</span>
)
const FLAG_OPTIONS = [
  { id: "isNew", label: products.badges.isNew },
  { id: "isPick", label: products.badges.isPick },
  {
    id: "returnable",
    label: products.flags.returnable,
    help: products.flags.returnableHelp,
  },
]

export function ProductDetailView({
  product: p,
  categories,
  accounts,
  review,
}: {
  product: AdminProductDetail
  categories: AdminCategory[]
  /** 공개 대상 고르기의 보기(승인 · 정지 거래처) */
  accounts: AudienceAccount[]
  review: string | null
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<Section | null>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState(() => draftOf(p))
  const [dialog, setDialog] = useState<"price" | "sale" | null>(null)

  const start = (s: Section) => {
    setDraft(draftOf(p))
    setErrors({})
    setProblem(null)
    setEditing(s)
  }
  const cancel = () => {
    setEditing(null)
    setErrors({})
    setProblem(null)
  }
  const set =
    <K extends keyof Draft>(k: K) =>
    (v: Draft[K]) => {
      setDraft((d) => ({ ...d, [k]: v }))
      setErrors((e) => ({ ...e, [k]: "" }))
    }
  const save = (body: ProductPatch, done: string) => async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    setPending(true)
    setProblem(null)
    const r = await updateProduct(p.id, body, newIdempotencyKey(), review)
    setPending(false)
    if (r.ok) {
      toast.success(done)
      setEditing(null)
      router.refresh()
      return
    }
    if (r.status === 422 && r.problem.errors) {
      setErrors(
        Object.fromEntries(
          r.problem.errors.map((x) => [
            // 묶음은 pack.per · pack.unit → 칸 packPer · packUnit
            x.field === "pack.per"
              ? "packPer"
              : x.field === "pack.unit"
                ? "packUnit"
                : x.field,
            x.message,
          ])
        )
      )
      return
    }
    setProblem(r.problem)
  }
  const sec = (s: Section) => ({
    editing: editing === s,
    locked: editing !== null && editing !== s,
    pending: editing === s && pending,
    problem:
      editing === s && problem
        ? { title: problem.title, detail: problem.detail ?? "" }
        : null,
    onEdit: () => start(s),
    onCancel: cancel,
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: "/products", label: products.back }}
        title={`${p.sku} ${p.name}`}
        badge={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <SaleChip discontinued={p.discontinued} />
            <StockChip level={p.stockLevel} />
          </span>
        }
        meta={
          <span className="tabular-nums">
            {p.sku} · {p.categoryName}
          </span>
        }
        actions={
          <>
            <Button
              variant="outline"
              className={BTN_H}
              onPress={() => setDialog("price")}
            >
              {products.detail.changePrice}
            </Button>
            {p.discontinued ? (
              <Button
                variant="outline"
                className={BTN_H}
                onPress={() => setDialog("sale")}
              >
                {products.detail.resume}
              </Button>
            ) : (
              <Button
                variant="ghost"
                className={`${BTN_H} rounded-(--radius) px-3 text-sm font-medium text-danger hover:bg-danger-soft`}
                onPress={() => setDialog("sale")}
              >
                {products.badges.discontinued}
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <DetailSection
            title={products.form.basic.title}
            description={products.detail.basic.description}
            {...sec("basic")}
            onSubmit={save(
              {
                name: draft.name,
                categoryId: draft.categoryId,
                spec: draft.spec,
                material: draft.material,
                description: draft.description,
                pack: { per: draft.packPer ?? NaN, unit: draft.packUnit },
              } as ProductPatch,
              products.detail.basic.saved
            )}
            view={
              <DetailList
                items={[
                  {
                    label: products.fields.sku,
                    value: <span className="tabular-nums">{p.sku}</span>,
                  },
                  { label: products.fields.name, value: <Wrap>{p.name}</Wrap> },
                  { label: products.fields.category, value: p.categoryName },
                  { label: products.fields.spec, value: <Wrap>{p.spec}</Wrap> },
                  {
                    label: products.fields.material,
                    value: p.material ? (
                      <Wrap>{p.material}</Wrap>
                    ) : (
                      <span className="text-muted">—</span>
                    ),
                  },
                  {
                    label: products.fields.pack,
                    value: `${formatNumber(p.pack.per)}${p.pack.unit}`,
                  },
                  {
                    label: products.fields.description,
                    value: p.description ? (
                      <Wrap>{p.description}</Wrap>
                    ) : (
                      <span className="text-muted">—</span>
                    ),
                  },
                ]}
              />
            }
            form={
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  id="p-name"
                  label={products.fields.name}
                  value={draft.name}
                  onChange={set("name")}
                  error={errors.name}
                  autoFocus
                />
                <SelectInput
                  id="p-cat"
                  label={products.fields.category}
                  value={draft.categoryId}
                  onChange={set("categoryId")}
                  options={categories.map((c) => ({ id: c.id, label: c.name }))}
                  placeholder={products.form.categoryPlaceholder}
                  error={errors.categoryId}
                />
                <TextInput
                  id="p-spec"
                  label={products.fields.spec}
                  value={draft.spec}
                  onChange={set("spec")}
                  error={errors.spec}
                />
                <TextInput
                  id="p-mat"
                  label={products.fields.material}
                  optional
                  value={draft.material}
                  onChange={set("material")}
                  error={errors.material}
                />
                <Ko>
                  <AmountInput
                    id="p-per"
                    label={products.fields.packPer}
                    value={draft.packPer}
                    onChange={set("packPer")}
                    error={errors.packPer}
                  />
                </Ko>
                <TextInput
                  id="p-unit"
                  label={products.fields.packUnit}
                  value={draft.packUnit}
                  onChange={set("packUnit")}
                  help={products.form.packUnitHelp}
                  error={errors.packUnit}
                />
                <div className="sm:col-span-2">
                  <TextAreaInput
                    id="p-desc"
                    label={products.fields.description}
                    optional
                    value={draft.description}
                    onChange={set("description")}
                    error={errors.description}
                  />
                </div>
              </div>
            }
          />
          <ProductPhotos
            productId={p.id}
            productName={p.name}
            images={p.images}
            cover={p.cover}
            review={review}
          />
          <DetailSection
            title={products.detail.qty.title}
            description={products.detail.qty.description}
            {...sec("qty")}
            onSubmit={save(
              { moq: draft.moq ?? NaN, step: draft.step ?? NaN },
              products.detail.qty.saved
            )}
            view={
              <DetailList
                items={[
                  {
                    label: "MOQ",
                    value: (
                      <span className="tabular-nums">
                        {products.detail.bundles(formatNumber(p.moq))}
                      </span>
                    ),
                  },
                  {
                    label: products.fields.step,
                    value: (
                      <span className="tabular-nums">
                        {products.detail.bundles(formatNumber(p.step))}
                      </span>
                    ),
                  },
                ]}
              />
            }
            form={
              <div className="grid gap-4 sm:grid-cols-2">
                <Ko>
                  <AmountInput
                    id="p-moq"
                    label="MOQ"
                    value={draft.moq}
                    onChange={set("moq")}
                    error={errors.moq}
                    autoFocus
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    id="p-step"
                    label={products.fields.step}
                    value={draft.step}
                    onChange={set("step")}
                    error={errors.step}
                  />
                </Ko>
              </div>
            }
          />
          <DetailSection
            title={products.fields.stock}
            description={products.detail.stock.description}
            {...sec("stock")}
            onSubmit={save(
              {
                stockQty: draft.stockQty ?? NaN,
                lowStock: draft.lowStock ?? NaN,
              },
              products.detail.stock.saved
            )}
            view={
              <DetailList
                items={[
                  {
                    label: products.fields.stock,
                    value: (
                      <span className="tabular-nums">
                        {products.detail.stock.value(
                          formatNumber(p.stockQty),
                          STOCK_LABEL[p.stockLevel]
                        )}
                      </span>
                    ),
                  },
                  {
                    label: products.fields.lowStock,
                    value: (
                      <span className="tabular-nums">
                        {products.detail.stock.low(formatNumber(p.lowStock))}
                      </span>
                    ),
                  },
                ]}
              />
            }
            form={
              <div className="grid gap-4 sm:grid-cols-2">
                <Ko>
                  <AmountInput
                    id="p-stock"
                    label={products.fields.stock}
                    value={draft.stockQty}
                    onChange={set("stockQty")}
                    error={errors.stockQty}
                    autoFocus
                    help={products.detail.stock.help}
                  />
                </Ko>
                <Ko>
                  <AmountInput
                    id="p-low"
                    label={products.fields.lowStock}
                    value={draft.lowStock}
                    onChange={set("lowStock")}
                    error={errors.lowStock}
                  />
                </Ko>
              </div>
            }
          />
          <DetailSection
            title={products.fields.audience}
            description={products.detail.audience.description}
            {...sec("audience")}
            onSubmit={save(
              draft.audience === "selected"
                ? {
                    audience: "selected",
                    audienceAccountIds: draft.audienceIds,
                  }
                : { audience: "all" },
              products.detail.audience.saved
            )}
            view={
              <DetailList
                items={[
                  {
                    label: products.fields.audience,
                    value: AUDIENCE_LABEL[p.audience],
                  },
                  ...(p.audience === "selected"
                    ? [
                        {
                          label: products.detail.audience.chosen(
                            formatNumber(p.audienceAccounts.length)
                          ),
                          value: (
                            <Wrap>
                              {p.audienceAccounts
                                .map((a) => a.companyName)
                                .join(" · ")}
                            </Wrap>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            }
            form={
              <AudienceField
                id="p-audience"
                audience={draft.audience}
                ids={draft.audienceIds}
                accounts={accounts}
                onChange={(audience, audienceIds) => {
                  setDraft((d) => ({ ...d, audience, audienceIds }))
                  setErrors((e) => ({ ...e, audienceAccountIds: "" }))
                }}
                error={errors.audienceAccountIds || undefined}
              />
            }
          />
          <DetailSection
            title={products.fields.flags}
            {...sec("flags")}
            onSubmit={save(
              {
                isNew: draft.flags.includes("isNew"),
                isPick: draft.flags.includes("isPick"),
                returnable: draft.flags.includes("returnable"),
              },
              products.detail.flagsSaved
            )}
            view={<FlagChips p={p} />}
            form={
              <ChecksInput
                id="p-flags"
                label={products.fields.flags}
                value={draft.flags}
                onChange={set("flags")}
                options={FLAG_OPTIONS}
              />
            }
          />
        </div>
        <AsidePanel label={products.detail.aside.title}>
          <SummaryCard
            title={products.detail.aside.title}
            items={[
              {
                label: products.fields.listPrice,
                value: (
                  <span className="font-semibold tabular-nums">
                    {formatWon(p.listPrice)}
                  </span>
                ),
              },
              {
                label: products.detail.aside.offered,
                value: (
                  <span className="tabular-nums">
                    {products.detail.aside.places(p.offeredAccountCount)}
                  </span>
                ),
              },
              {
                label: products.detail.aside.contract,
                value: (
                  <span className="tabular-nums">
                    {products.detail.aside.places(p.contractAccountCount)}
                  </span>
                ),
              },
              {
                label: products.fields.sale,
                value: <SaleChip discontinued={p.discontinued} />,
              },
            ]}
          />
        </AsidePanel>
      </div>

      {dialog === "price" && (
        <PriceDialog
          product={p}
          review={review}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "sale" && (
        <SaleDialog
          product={p}
          review={review}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}

type Draft = ReturnType<typeof draftOf>
function draftOf(p: AdminProductDetail) {
  return {
    name: p.name,
    categoryId: p.categoryId,
    spec: p.spec,
    material: p.material,
    description: p.description,
    packPer: p.pack.per as number | null,
    packUnit: p.pack.unit,
    moq: p.moq as number | null,
    step: p.step as number | null,
    stockQty: p.stockQty as number | null,
    lowStock: p.lowStock as number | null,
    flags: [
      p.isNew && "isNew",
      p.isPick && "isPick",
      p.returnable && "returnable",
    ].filter(Boolean) as string[],
    audience: p.audience,
    audienceIds: p.audienceAccounts.map((a) => a.id),
  }
}

function PriceDialog({
  product: p,
  review,
  onClose,
}: {
  product: AdminProductDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [amount, setAmount] = useState<number | null>(p.listPrice)
  const [field, setField] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={products.detail.price.title(p.sku, p.name)}
      body={
        <div className="flex flex-col gap-3">
          <Ko>
            <AmountInput
              id="p-list"
              label={products.fields.listPriceFull}
              value={amount}
              onChange={(v) => {
                setAmount(v)
                setField(undefined)
              }}
              error={field}
              autoFocus
            />
          </Ko>
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {amount !== null && amount >= 1 && amount !== p.listPrice && (
                <p>
                  {products.detail.price.from}
                  {formatWon(p.listPrice)} →{" "}
                  <strong className="font-semibold">{formatWon(amount)}</strong>
                </p>
              )}
              <p>
                {products.detail.price.affects(
                  p.listPriceAffects,
                  p.contractAccountCount
                )}
              </p>
              <p className="font-medium">{KEEP}</p>
            </div>
          )}
        </div>
      }
      action={products.detail.price.action}
      tone="primary"
      onConfirm={async () => {
        setRefusal(null)
        if (amount === null || !Number.isInteger(amount) || amount < 1) {
          setField(products.detail.price.invalid)
          throw new Error("VALIDATION")
        }
        if (amount === p.listPrice) {
          setField(products.detail.price.same)
          throw new Error("VALIDATION")
        }
        const r = await updateProduct(
          p.id,
          { listPrice: amount },
          newIdempotencyKey(),
          review
        )
        if (!r.ok) {
          const fe =
            r.problem.status === 422 ? r.problem.errors?.[0] : undefined
          if (fe) setField(fe.message)
          else setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(products.detail.price.done(formatWon(amount)))
        router.refresh()
      }}
    />
  )
}

function SaleDialog({
  product: p,
  review,
  onClose,
}: {
  product: AdminProductDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const stop = !p.discontinued
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={
        stop
          ? products.detail.sale.stopTitle(p.sku, p.name)
          : products.detail.sale.resumeTitle(eul(`『${p.sku} ${p.name}』`))
      }
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : stop ? (
          <div className="flex flex-col gap-1">
            <p>{products.detail.sale.stopBody}</p>
            <p className="font-medium">{KEEP}</p>
          </div>
        ) : (
          products.detail.sale.resumeBody(p.offeredAccountCount)
        )
      }
      action={stop ? products.badges.discontinued : products.detail.resume}
      tone={stop ? "danger" : "primary"}
      onConfirm={async () => {
        setRefusal(null)
        const r = await updateProduct(
          p.id,
          { discontinued: stop },
          newIdempotencyKey(),
          review
        )
        if (!r.ok) {
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(
          stop ? products.detail.sale.stopped : products.detail.sale.resumed
        )
        router.refresh()
      }}
    />
  )
}
