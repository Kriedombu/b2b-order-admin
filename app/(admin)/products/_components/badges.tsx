// 상품 표시 — 재고 수준 · 신상품 · 추천 · 반품 불가 · 판매 중지. 색 + 글자(색만으로 뜻을 전하지 않는다). 서버 · 브라우저 둘 다 쓴다
import { Chip } from "@heroui/react"

import type { AdminProduct, StockLevel } from "@/lib/api/types"
import { STOCK_LABEL } from "@/lib/b2b"
import { products } from "@/lib/copy/products"

const STOCK_COLOR: Record<StockLevel, "success" | "warning" | "danger"> = {
  in: "success",
  low: "warning",
  out: "danger",
}

const chip = "rounded-full font-semibold whitespace-nowrap"

export function StockChip({ level }: { level: StockLevel }) {
  return (
    <Chip size="sm" variant="soft" color={STOCK_COLOR[level]} className={chip}>
      {products.badges.stock(STOCK_LABEL[level])}
    </Chip>
  )
}

export function SaleChip({ discontinued }: { discontinued: boolean }) {
  return (
    <Chip
      size="sm"
      variant="soft"
      color={discontinued ? "default" : "success"}
      className={chip}
    >
      {discontinued ? products.badges.discontinued : products.badges.onSale}
    </Chip>
  )
}

/** 표시 셋 — 켠 것만 */
export function FlagChips({
  p,
}: {
  p: Pick<AdminProduct, "isNew" | "isPick" | "returnable">
}) {
  const flags = [
    p.isNew && products.badges.isNew,
    p.isPick && products.badges.isPick,
    !p.returnable && products.badges.notReturnable,
  ].filter(Boolean) as string[]
  return flags.length ? (
    <span className="inline-flex flex-wrap gap-1">
      {flags.map((f) => (
        <Chip
          key={f}
          size="sm"
          variant="soft"
          color={f === products.badges.notReturnable ? "warning" : "accent"}
          className={chip}
        >
          {f}
        </Chip>
      ))}
    </span>
  ) : (
    <span className="text-muted">—</span>
  )
}
