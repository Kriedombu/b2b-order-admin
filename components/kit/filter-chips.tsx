"use client"

// 걸린 조건 칩 — S4b 칩 1(HeroUI TagGroup + Tag.RemoveButton). 칩 ✕는 그 조건만 빼고 「모두 풀기」는 조건을 다 뺀다.
// 오른쪽 결과 수는 aria-live(조건을 풀 때마다 화면 읽기에 알림) — 조건이 없으면 「전체 n건」, 있으면 「결과 n건」
import { Button, Label, Tag, TagGroup } from "@heroui/react"

import { formatNumber } from "@/lib/format"
import { common } from "@/lib/copy/common"

export type Cond = { key: string; label: string }

export function FilterChips({
  conds,
  total,
  loading,
  unit = common.unit.count,
  onRemove,
  onClearAll,
}: {
  conds: Cond[]
  total: number
  loading?: boolean
  unit?: string
  /** 칩 ✕ — 뺄 조건 key들 */
  onRemove: (keys: string[]) => void
  onClearAll: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {conds.length > 0 && (
        <>
          <TagGroup
            aria-label={common.filter.applied}
            onRemove={(keys) => onRemove([...keys].map(String))}
            className="flex-row flex-wrap items-center gap-2"
          >
            <Label className="text-sm text-muted">
              {common.filter.applied}
            </Label>
            <TagGroup.List items={conds}>
              {(c) => (
                <Tag id={c.key} textValue={c.label}>
                  {c.label}
                  <Tag.RemoveButton
                    aria-label={common.filter.removeOne(c.label)}
                  />
                </Tag>
              )}
            </TagGroup.List>
          </TagGroup>
          <Button size="sm" variant="ghost" onPress={onClearAll}>
            {common.filter.reset}
          </Button>
        </>
      )}
      <p
        role="status"
        aria-live="polite"
        className="ms-auto text-sm whitespace-nowrap text-muted tabular-nums"
      >
        {loading ? (
          common.loading.ellipsis
        ) : (
          <>
            {conds.length ? common.filter.result : common.all}{" "}
            <strong className="font-semibold text-foreground">
              {formatNumber(total)}
            </strong>
            {unit}
          </>
        )}
      </p>
    </div>
  )
}
