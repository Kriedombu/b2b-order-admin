"use client"

// 거래처 가격 창 둘(M03 2/2) — 모두 POST /admin/accounts/{id}/pricing(바꾼 칸만) · 확인 창에 바뀌는 것(전 → 뒤)과 「이미 들어온 주문 · 보낸 견적서 금액은 그대로」(MA03 · R22)
//  - ProductPriceDialog: 가격 표 한 행 — 공급가 정하기 · 고치기(금액 칸) / 공급가 지우기 / 판매 막기 · 열기(「전체 상품」 거래처의 뺄 상품)
//  - OfferDialog: 판매 가능 상품을 정하는 방식 — 전체 상품(뺄 상품은 표의 행에서) / 고른 분류만(체크박스)
//  - 판매 상품 방식 · 판매 제한을 바꾸는 창은 바꾸기 전 영향 수(1.10.0 · 정책 ⑰ · 마-21 · 라-14 — GET pricing/impact)를 보인다:
//    「판매 제한 N개가 지워집니다 · 장바구니 N줄 · 견적함 N줄 · 견적 N건에 영향」 · 못 불러오면 그렇게 적고 변경은 막지 않는다
// 칸 오류(422)는 그 칸에 · 그 밖 실패는 창 안에(창은 열린 채 — ConfirmDanger가 던진 것을 받는다). 성공하면 알림 → 화면을 새로(표의 지금 가격도)
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"

import { ConfirmDanger } from "@/components/kit/confirm"
import {
  AmountInput,
  ChecksInput,
  ChoiceInput,
  Ko,
} from "@/components/kit/form-fields"
import { toast } from "@/components/kit/toaster"
import {
  getPricingImpact,
  newIdempotencyKey,
  setAccountPricing,
} from "@/lib/api/client"
import type {
  AdminPricingRejected,
  AccountDetail,
  AccountOffer,
  AccountPriceRow,
  AccountPricingPatch,
  AdminCategory,
  ApiResult,
  PricingImpact,
  Problem,
} from "@/lib/api/types"
import { PRICE_SOURCE_LABEL, eul, formatRate, sameOffer } from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"
import { formatWon } from "@/lib/format"

import type { PriceAction } from "./prices-table"

const KEEP = accounts.keep

/** 상품별 공급가가 없을 때의 가격(사용자 웹 목 priceFor와 같은 규칙 — 만분율 · 원 미만 버림) */
export const ruleFallback = (listPrice: number, rate: number) =>
  rate > 0
    ? Math.floor((listPrice * (10_000 - Math.round(rate * 10_000))) / 10_000)
    : listPrice

/**
 * 가격 창 안의 거절 — 이유 한 줄. 다른 창에서 먼저 바꿨으면(409 PRICING_CHANGED · 계약 1.8.0 라-11) 지금 조건 + 「새로고침」
 * (창을 닫고 상세를 지금 값으로 다시 그린다 — 사진 정리 409 IMAGES_CHANGED와 같은 꼴). 늦은 쪽이 안내 없이 덮어쓰지 않는다
 */
export function PricingRefusal({
  p,
  onReload,
}: {
  p: Problem | AdminPricingRejected
  onReload: () => void
}) {
  const now = "current" in p && p.code === "PRICING_CHANGED" ? p.current : null
  return (
    <div role="alert" className="flex flex-col gap-2">
      <p className="text-danger">
        <strong className="font-semibold">{p.title}</strong> — {p.detail}
      </p>
      {now && (
        <>
          <p className="tabular-nums">
            {accounts.pricingDialog.now(
              now.gradeName,
              formatRate(now.discountRate)
            )}
          </p>
          <div>
            <Button size="sm" variant="outline" onPress={onReload}>
              {accounts.reload}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

/** 영향 수 글 — 지워지는 판매 제한이 있으면 앞에 */
export const impactText = (i: PricingImpact) =>
  [
    i.restrictionsDropped > 0
      ? accounts.pricingDialog.impact.dropped(i.restrictionsDropped)
      : null,
    accounts.pricingDialog.impact.lines(
      i.cartLines,
      i.basketLines,
      i.openQuotes
    ),
  ]
    .filter(Boolean)
    .join(" · ")

/** 바꾼 뒤의 판매 가능 상품으로 영향 수를 읽는다(고를 때마다 · 200ms 모아서). offer가 null이면 읽지 않는다. 결과가 지금 고른 값의 것이 아니면 null(읽는 중) */
function useImpact(
  accountId: string,
  offer: AccountOffer | null,
  review: string | null
): ApiResult<PricingImpact> | null {
  const key = offer ? JSON.stringify(offer) : ""
  const [got, setGot] = useState<{
    key: string
    r: ApiResult<PricingImpact>
  } | null>(null)
  useEffect(() => {
    if (!key) return
    let live = true
    const t = setTimeout(async () => {
      const r = await getPricingImpact(
        accountId,
        JSON.parse(key) as AccountOffer,
        review
      )
      if (live) setGot({ key, r })
    }, 200)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [accountId, key, review])
  return got && got.key === key ? got.r : null
}

/** 창 안 영향 수 한 줄(읽는 중 · 결과 · 못 읽음) — 화면 읽기가 바뀐 글을 읽도록 status */
function ImpactNote({ r }: { r: ApiResult<PricingImpact> | null }) {
  return (
    <p role="status" className="font-medium tabular-nums">
      {r === null
        ? accounts.pricingDialog.impact.loading
        : r.ok
          ? impactText(r.data)
          : accounts.pricingDialog.impact.failed}
    </p>
  )
}

/** 보내기 — 실패면 칸 오류 · 창 안 이유를 정하고 던진다(창은 열린 채) */
async function submit(
  account: AccountDetail,
  body: Omit<AccountPricingPatch, "expectedPricingVersion">,
  review: string | null,
  onField: (msg: string | undefined) => void,
  onRefusal: (p: Problem | null) => void
) {
  onRefusal(null)
  // 화면이 본 판 번호를 싣는다(1.8.0 · 라-11 — 다른 창에서 먼저 바꿨으면 409 PRICING_CHANGED)
  const r = await setAccountPricing(
    account.id,
    { ...body, expectedPricingVersion: account.pricingVersion },
    newIdempotencyKey(),
    review
  )
  if (!r.ok) {
    const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
    if (fe) onField(fe.message)
    else onRefusal(r.problem)
    throw new Error(r.problem.code)
  }
  return r.data
}

export function ProductPriceDialog({
  account: a,
  row,
  action,
  review,
  onClose,
}: {
  account: AccountDetail
  row: AccountPriceRow
  action: PriceAction
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  /** 409 PRICING_CHANGED의 「새로고침」 — 창을 닫고 상세를 지금 값으로 */
  const reload = () => {
    onClose()
    router.refresh()
  }
  const [amount, setAmount] = useState<number | null>(row.contractPrice)
  const [field, setField] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const fallback = ruleFallback(row.listPrice, a.discountRate)
  const fallbackSource =
    a.discountRate > 0
      ? accounts.fields.discountRate
      : accounts.fields.listPrice
  const except = a.offer.mode === "all" ? a.offer.except : []
  // 판매 제한 · 해제는 바꾸기 전 영향 수(1.10.0 · 정책 ⑰)
  const toggled: AccountOffer | null =
    action === "block" || action === "open"
      ? {
          mode: "all",
          categories: [],
          except:
            action === "block"
              ? [...except, row.productId]
              : except.filter((x) => x !== row.productId),
        }
      : null
  const impact = useImpact(a.id, toggled, review)

  const confirm = async () => {
    let body: Omit<AccountPricingPatch, "expectedPricingVersion">
    if (action === "set") {
      if (amount === null || !Number.isInteger(amount) || amount < 1) {
        setField(accounts.pricingDialog.product.invalid)
        throw new Error("VALIDATION")
      }
      if (amount === row.contractPrice) {
        setField(accounts.pricingDialog.product.same)
        throw new Error("VALIDATION")
      }
      body = {
        contractPrices: [{ productId: row.productId, packPrice: amount }],
      }
    } else if (action === "clear")
      body = { contractPrices: [{ productId: row.productId, packPrice: null }] }
    else body = { offer: toggled! }
    await submit(a, body, review, setField, setRefusal)
    toast.success(
      action === "set"
        ? accounts.pricingDialog.product.setDone(row.sku, formatWon(amount!))
        : action === "clear"
          ? accounts.pricingDialog.product.clearDone(
              row.sku,
              fallbackSource,
              formatWon(fallback)
            )
          : action === "block"
            ? accounts.pricingDialog.product.blockDone(eul(row.sku))
            : accounts.pricingDialog.product.openDone(eul(row.sku))
    )
    router.refresh()
  }

  const name = `『${row.sku} ${row.name}』`
  const title =
    action === "set"
      ? row.contractPrice == null
        ? accounts.pricingDialog.product.setNewTitle(name)
        : accounts.pricingDialog.product.setEditTitle(name)
      : action === "clear"
        ? accounts.pricingDialog.product.clearTitle(name)
        : action === "block"
          ? accounts.pricingDialog.product.blockTitle(eul(name))
          : accounts.pricingDialog.product.openTitle(eul(name))
  const body =
    action === "set" ? (
      <div className="flex flex-col gap-3">
        <p className="text-muted">
          {accounts.pricingDialog.product.setInfo(
            formatWon(row.listPrice),
            formatWon(row.price.packPrice),
            PRICE_SOURCE_LABEL[row.source]
          )}
        </p>
        <Ko>
          <AmountInput
            id="contract-price"
            label={accounts.pricingDialog.product.amountLabel}
            value={amount}
            onChange={(v) => {
              setAmount(v)
              setField(undefined)
            }}
            help={accounts.pricingDialog.product.amountHelp(
              `${row.pack.per}${row.pack.unit}`
            )}
            error={field}
            autoFocus
          />
        </Ko>
        {refusal ? (
          <PricingRefusal p={refusal} onReload={reload} />
        ) : (
          <div className="flex flex-col gap-1">
            {amount !== null && amount >= 1 && (
              <p>
                {accounts.pricingDialog.product.setPreview(
                  formatWon(row.price.packPrice)
                )}{" "}
                <strong className="font-semibold">{formatWon(amount)}</strong>
              </p>
            )}
            <p className="font-medium">{KEEP}</p>
          </div>
        )}
      </div>
    ) : (
      <div className="flex flex-col gap-2">
        {refusal ? (
          <PricingRefusal p={refusal} onReload={reload} />
        ) : action === "clear" ? (
          <p>
            {accounts.pricingDialog.product.clearBefore(
              formatWon(row.price.packPrice)
            )}{" "}
            <strong className="font-semibold">{formatWon(fallback)}</strong>
            {accounts.pricingDialog.product.clearAfter(fallbackSource)}
          </p>
        ) : action === "block" ? (
          <p>
            {accounts.pricingDialog.product.blockBody}
            {row.contractPrice != null &&
              accounts.pricingDialog.product.blockKeepsPrice}
          </p>
        ) : (
          <p>
            {accounts.pricingDialog.product.openBody(
              formatWon(row.price.packPrice),
              PRICE_SOURCE_LABEL[row.source]
            )}
          </p>
        )}
        {!refusal && toggled && <ImpactNote r={impact} />}
        {field && (
          <p role="alert" className="text-danger">
            {field}
          </p>
        )}
        <p className="font-medium">{KEEP}</p>
      </div>
    )

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={title}
      body={body}
      action={
        action === "set"
          ? accounts.pricingDialog.product.save
          : action === "clear"
            ? accounts.pricingDialog.product.clear
            : action === "block"
              ? accounts.prices.actions.block
              : accounts.prices.actions.open
      }
      tone={action === "set" || action === "open" ? "primary" : "danger"}
      onConfirm={confirm}
    />
  )
}

export function OfferDialog({
  account: a,
  categories,
  review,
  onClose,
}: {
  account: AccountDetail
  categories: AdminCategory[]
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  /** 409 PRICING_CHANGED의 「새로고침」 — 창을 닫고 상세를 지금 값으로 */
  const reload = () => {
    onClose()
    router.refresh()
  }
  const [mode, setMode] = useState<AccountOffer["mode"]>(a.offer.mode)
  const [cats, setCats] = useState<string[]>(
    a.offer.mode === "categories" ? a.offer.categories : []
  )
  const [field, setField] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  // 바꾼 뒤의 판매 가능 상품 — 분류를 하나도 고르지 않았거나 지금과 같으면 영향 수를 읽지 않는다
  const picked: AccountOffer =
    mode === "all"
      ? {
          mode: "all",
          categories: [],
          except: a.offer.mode === "all" ? a.offer.except : [],
        }
      : { mode: "categories", except: [], categories: cats }
  const changed =
    !(mode === "categories" && !cats.length) && !sameOffer(picked, a.offer)
  const impact = useImpact(a.id, changed ? picked : null, review)
  // 바꾼 뒤 판매 상품 수(1.11.0 · 자) — 서버가 센 수(impact.offeredCount — 공개 대상 「고른 거래처만」까지). 화면 셈(분류 상품 수 합)은
  // 다른 거래처에게만 공개한 상품을 넣어 많게 보였다. 바뀌지 않으면 지금 수 · 분류를 하나도 고르지 않았으면 0
  const nextCount: string = !changed
    ? accounts.count(mode === "categories" && !cats.length ? 0 : a.offeredCount)
    : impact === null
      ? accounts.pricingDialog.offer.countPending
      : impact.ok
        ? accounts.count(impact.data.offeredCount)
        : accounts.pricingDialog.offer.countUnknown

  const confirm = async () => {
    if (mode === "categories" && !cats.length) {
      setField(accounts.pricingDialog.offer.noCategory)
      throw new Error("VALIDATION")
    }
    const next: AccountOffer =
      mode === "all"
        ? {
            mode: "all",
            categories: [],
            except: a.offer.mode === "all" ? a.offer.except : [],
          }
        : { mode: "categories", except: [], categories: cats }
    if (sameOffer(next, a.offer)) {
      setField(accounts.pricingDialog.offer.noChange)
      throw new Error("VALIDATION")
    }
    const saved = await submit(a, { offer: next }, review, setField, setRefusal)
    toast.success(accounts.pricingDialog.offer.done(saved.offeredCount))
    router.refresh()
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={accounts.pricingDialog.offer.title(a.companyName)}
      body={
        <div className="flex flex-col gap-3">
          <ChoiceInput
            id="offer-mode"
            label={accounts.pricingDialog.offer.label}
            value={mode}
            onChange={(v) => {
              setMode(v as AccountOffer["mode"])
              setField(undefined)
            }}
            options={[
              {
                id: "all",
                label: accounts.pricingDialog.offer.all,
                help: accounts.pricingDialog.offer.allHelp,
              },
              {
                id: "categories",
                label: accounts.pricingDialog.offer.categories,
                help: accounts.pricingDialog.offer.categoriesHelp,
              },
            ]}
          />
          {mode === "categories" && (
            <ChecksInput
              id="offer-categories"
              label={accounts.pricingDialog.offer.category}
              value={cats}
              onChange={(v) => {
                setCats(v)
                setField(undefined)
              }}
              options={categories.map((c) => ({
                id: c.id,
                label: accounts.pricingDialog.offer.categoryOption(
                  c.name,
                  c.productCount
                ),
              }))}
              columns={2}
              error={field}
            />
          )}
          {refusal ? (
            <PricingRefusal p={refusal} onReload={reload} />
          ) : (
            <div className="flex flex-col gap-1">
              {mode === "all" && field && (
                <p role="alert" className="text-danger">
                  {field}
                </p>
              )}
              <p>
                {accounts.pricingDialog.offer.countBefore(a.offeredCount)}{" "}
                <strong className="font-semibold">{nextCount}</strong>
                {accounts.pricingDialog.offer.countTail}
              </p>
              {changed && <ImpactNote r={impact} />}
              <p className="font-medium">{KEEP}</p>
            </div>
          )}
        </div>
      }
      action={accounts.detail.pricing.action}
      tone="primary"
      onConfirm={confirm}
    />
  )
}
