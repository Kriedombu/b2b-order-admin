"use client"

// 툴바 — S4b 툴바 2(shadcn-admin): 검색 칸 + 점선 거르기 단추(Popover 안 ListBox · 값 하나) + 정렬 Dropdown. 높이 32 · 모서리 8.
// 도메인을 모른다 — 값과 바뀔 때 부를 함수를 받는다(주소 쿼리에 묶는 것은 list-nav.ts가 돕는다).
//   <Toolbar label="항목 거르기">
//     <ToolbarSearch label="항목 찾기" value={q} onSubmit={…} onClear={…} />
//     <FilterPick label="상태" value={status} options={…} onChange={…} />
//     <SortMenu value={sort} options={…} onChange={…} className="sm:ms-auto" />
//   </Toolbar>
import { useState, type ReactNode } from "react"
import { Button, Dropdown, ListBox, Popover, SearchField } from "@heroui/react"
import { ArrowUpDown, ChevronDown, CirclePlus } from "lucide-react"

import { cn } from "@/lib/utils"
import { useSearchText } from "@/lib/use-search-text"
import { common } from "@/lib/copy/common"

export type Option = { id: string; label: string }
/** 「으로/로」 — 끝 글자에 받침이 있으면(ㄹ 받침은 빼고) 「으로」: 행동으로 · 담당으로 · 상태로 · 역할로 */
export function ro(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00
  if (c < 0 || c > 11171) return common.josa.ro(word)
  const jong = c % 28
  return jong === 0 || jong === 8
    ? common.josa.ro(word)
    : common.josa.euro(word)
}

const toOptions = (o: readonly (string | Option)[]): Option[] =>
  o.map((x) => (typeof x === "string" ? { id: x, label: x } : x))

// 높이 32 · 모서리 8 · 1px 선 — 정렬 단추 선은 #e2e8f0(1.2:1) 대신 --field-border(3:1 · S4b 보정)
const CONTROL =
  "inline-flex h-8 items-center gap-2 rounded-(--field-radius) border bg-background px-3 text-sm font-medium text-foreground outline-none hover:bg-default focus-visible:shadow-[0_0_0_2px_var(--focus)] data-[focus-visible=true]:shadow-[0_0_0_2px_var(--focus)]"

export function Toolbar({
  label,
  children,
}: {
  /** 검색 구역 이름(화면 읽기) — 「항목 거르기」 */
  label: string
  children: ReactNode
}) {
  return (
    <div
      role="search"
      aria-label={label}
      className="flex flex-wrap items-center gap-2"
    >
      {children}
    </div>
  )
}

/** 검색 칸 고르기(1.11.0 · 라) — 드롭다운 · 값 하나(기본은 첫 보기 「전체」) */
export type SearchFields = {
  /** 접근 이름 — 「검색 칸」 */
  label: string
  options: Option[]
  value: string
  /** q — 지금 칸에 보이는 검색어(앞뒤 빈칸 뗌). 비었으면 칸만 바꾸고 주소 · 불러오기 없음(6차 #29 — components/kit/instant-search.ts useSearchField) */
  onChange: (id: string, q: string) => void
}

/** 검색 칸 — Enter(제출)로 적용 · 지우기 단추는 바로 적용. 바깥 값(주소)이 바뀌면(칩 ✕ · 모두 풀기 · 뒤로) 입력 칸도 따라간다 — 단 칸에 초점이 있으면 덮지 않는다.
 *  fields — 앞에 검색 칸 드롭다운(1.11.0 · 라) · instant — 입력이 멈추고 0.3초 뒤 칸에 보이는 글로 한 번 부른다(components/kit/instant-search.ts).
 *  칸 동작(제어 값 · 디바운스 · 같은 값 한 번 · 조합 중에도 · 조합 끝 · 초점 있으면 덮지 않기 · 하이드레이션 전 글 받기)은 lib/use-search-text.ts —
 *  사용자 웹 원본의 바이트 사본(7차 #1 · #7 · check:fixtures-copy). 웹 SearchForm과 갈리는 곳: 제출 · 지우기는 어드민의 목록 이동(onSubmit · onClear — 기록을 쌓음) */
export function ToolbarSearch({
  label,
  placeholder,
  value,
  onSubmit,
  onClear,
  fields,
  instant,
}: {
  label: string
  placeholder?: string
  value?: string
  onSubmit: (q: string) => void
  onClear: () => void
  fields?: SearchFields
  instant?: (q: string) => void
}) {
  // 웹 SearchForm처럼 펼쳐 받는다(묶음 그대로 쓰면 ref가 든 객체라 react-hooks 「그리는 중 ref 읽기」로 막힌다)
  const {
    text,
    inputRef,
    onChange: onText,
    onCompositionEnd,
    cancel,
  } = useSearchText({
    value,
    field: fields?.value ?? "",
    onInstant: instant ? (q) => instant(q) : undefined,
  })
  // 「검색」 단추 — Enter를 모르는 사람도(W8 운영-07 · 불일치-01). 기다리는 동안은 셸 맨 위 막대(useListNav)
  return (
    <div className="flex w-full items-center gap-1 sm:w-auto">
      {fields && (
        <FieldMenu
          {...fields}
          onChange={(id) => {
            // 칸을 바꾸면 기다리던 입력 질의는 버린다 — 바꾼 칸과 함께 다시 거른다(옛 칸으로 늦게 덮지 않게 · 6차 #29 useSearchField)
            cancel()
            fields.onChange(id, text.trim())
          }}
        />
      )}
      <SearchField
        aria-label={label}
        value={text}
        onChange={onText}
        onSubmit={(v) => {
          cancel(v)
          onSubmit(v.trim())
        }}
        onClear={() => {
          cancel("")
          onClear()
        }}
        className="min-w-0 flex-1 sm:w-[250px] sm:flex-none"
      >
        {/* min-w-0: 웹킷은 flex 안 입력칸이 고유 폭 밑으로 줄지 않아 「검색어 지우기」가 칸 틀 밖으로 밀려 안 보였다(W8 R33) */}
        <SearchField.Group className="h-8 w-full rounded-(--field-radius) shadow-none">
          <SearchField.Input
            ref={inputRef}
            placeholder={placeholder}
            className="min-w-0 ps-3"
            // 조합이 끝날 때 input 사건이 오지 않는 엔진도 있다 — 끝난 글로 한 번 더 예약(같은 값은 한 번)
            onCompositionEnd={onCompositionEnd}
          />
          {/* HeroUI 기본 지우기 단추는 20px — 24px로(WCAG 2.5.8) · 영어 이름 「Close」 → 한국어 */}
          <SearchField.ClearButton
            aria-label={common.toolbar.clearSearch}
            className="size-6"
          />
        </SearchField.Group>
      </SearchField>
      <Button
        variant="outline"
        size="sm"
        className={cn(CONTROL, "shrink-0 border-control-line")}
        onPress={() => {
          cancel()
          onSubmit(text.trim())
        }}
      >
        {common.action.search}
      </Button>
    </div>
  )
}

/** 검색 칸 드롭다운(1.11.0 · 라) — 정렬 메뉴와 같은 꼴(Dropdown · 값 하나). 단추 글은 지금 칸 이름 + 숨은 글 「— 검색 칸 변경」 */
function FieldMenu({
  label,
  options,
  value,
  onChange,
}: Omit<SearchFields, "onChange"> & { onChange: (id: string) => void }) {
  const current = options.find((o) => o.id === value) ?? options[0]
  return (
    <Dropdown>
      <Dropdown.Trigger
        className={cn(CONTROL, "shrink-0 gap-1 border-field-border px-2.5")}
      >
        {current?.label}
        <span className="sr-only">{common.toolbar.fieldChange(label)}</span>
        <ChevronDown aria-hidden className="size-4" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start">
        <Dropdown.Menu
          aria-label={label}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={new Set([current?.id ?? ""])}
          onSelectionChange={(keys) => {
            if (keys === "all" || !keys.size) return
            const next = String([...keys][0])
            if (next !== value) onChange(next)
          }}
        >
          {options.map((o) => (
            <Dropdown.Item
              key={o.id}
              id={o.id}
              textValue={o.label}
              className="text-sm"
            >
              {o.label}
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}

/** 거르기 하나 — 점선 단추 → Popover 안 ListBox(값 하나). 고르면 닫히고 onChange. 고른 값은 단추 안 작은 칩으로 */
export function FilterPick({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value?: string
  options: readonly (string | Option)[]
  onChange: (next: string | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const opts = toOptions(options)
  const picked = opts.find((o) => o.id === value)
  const pick = (next?: string) => {
    setOpen(false)
    onChange(next)
  }
  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        size="sm"
        className={cn(CONTROL, "border-dashed border-control-line")}
      >
        <CirclePlus aria-hidden className="size-4" />
        {label}
        {picked && (
          <>
            <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
            <span className="rounded-[4px] bg-default px-1 text-xs font-normal">
              {picked.label}
            </span>
          </>
        )}
      </Button>
      {/* 값이 많으면 판 안에서 내린다 — 부품의 max-height는 판에만 걸려 글이 화면 밖으로 넘치고 닿지 못했다(감사 기록 작업 46개) */}
      <Popover.Content
        placement="bottom start"
        className="w-48 overflow-hidden p-0"
      >
        <Popover.Dialog
          aria-label={common.filter.pick(label)}
          className="max-h-[inherit] overflow-y-auto p-1"
        >
          <ListBox
            aria-label={label}
            selectionMode="single"
            // react-aria 기본은 Esc가 고른 것을 지운다 — 창만 닫히게
            escapeKeyBehavior="none"
            selectedKeys={value ? new Set([value]) : new Set()}
            onSelectionChange={(keys) => {
              if (keys === "all") return
              const k = [...keys][0]
              pick(k == null ? undefined : String(k))
            }}
          >
            {opts.map((o) => (
              <ListBox.Item
                key={o.id}
                id={o.id}
                textValue={o.label}
                className="min-h-8 rounded-[4px] text-sm"
              >
                {o.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
          {value && (
            <button
              type="button"
              onClick={() => pick()}
              className="mt-1 flex h-8 w-full items-center justify-center rounded-[4px] border-t border-separator text-sm outline-none hover:bg-default focus-visible:shadow-[inset_0_0_0_2px_var(--focus)]"
            >
              {common.filter.removeOne(label)}
            </button>
          )}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  )
}

/** 정렬 — Dropdown(값 하나 · 빈 선택 없음). 단추 글은 지금 정렬 이름 + 숨은 글 「— 정렬 바꾸기」 */
export function SortMenu({
  value,
  options,
  onChange,
  className,
}: {
  value: string
  options: Option[]
  onChange: (next: string) => void
  className?: string
}) {
  const current = options.find((o) => o.id === value)
  return (
    <Dropdown>
      <Dropdown.Trigger
        className={cn(CONTROL, "border-field-border", className)}
      >
        <ArrowUpDown aria-hidden className="size-4" />
        {current?.label ?? value}
        <span className="sr-only">{common.toolbar.sortChange}</span>
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          aria-label={common.toolbar.sort}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={new Set([value])}
          onSelectionChange={(keys) => {
            if (keys === "all" || !keys.size) return
            const next = String([...keys][0])
            if (next !== value) onChange(next)
          }}
        >
          {options.map((s) => (
            <Dropdown.Item
              key={s.id}
              id={s.id}
              textValue={s.label}
              className="text-sm"
            >
              {s.label}
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}
