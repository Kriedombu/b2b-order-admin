"use client"

// 표 — S4b 표 1(HeroUI Table primary). 도메인을 모른다 — 열(columns)과 행(rows)을 받는다.
//  - 정렬: 정렬 가능 열은 머리를 누르면 onSortChange(주소 ?sort= 로 서버가 정렬하는 것이 기본 — list-nav.ts). aria-sort는 react-aria가 단다.
//    아직 정렬하지 않은 정렬 가능 열에도 옅은 ↕(누를 수 있는 열이 보이게 — S4b 판정 뒤 고친 판) · 정렬한 열은 ↑/↓
//  - 숫자 열(numeric): 오른쪽 정렬 + tabular-nums · 긴 글은 CellLink · Truncate(한 줄 말줄임 + title)
//  - 행 메뉴(⋯): rowMenu가 있으면 끝 열에 — RowMenu(Dropdown)를 넣는다. 「삭제」 같은 확인은 confirm.tsx ②(바깥 제어 + afterMenusClose)
//  - 빈 상태: 머리는 남기고 몸통에 empty(EmptyBlock) · 로딩: 머리 그대로 · 몸통은 Skeleton 행
//  - 좁은 폭: 카드 안에서 가로 스크롤 + 가장자리 바램(ScrollShadow) — 쪽은 넘치지 않는다(minWidth)
// 표현은 시안 2: 회색 틀 없음 · 머리 띠 [FA] #f9fafd · 머리 글자 13/600 #344050 · 행 경계 1px #edf2f9 · 행 hover 띠(추정)
import { useRef, type KeyboardEvent, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { ButtonLink } from "@/components/kit/button-link"
import { NavPending } from "@/components/kit/nav-pending"
import { withFrom } from "@/lib/list-back"
import {
  Button,
  Dropdown,
  EmptyState,
  ScrollShadow,
  Skeleton,
  Table,
} from "@heroui/react"
import type { SortDescriptor } from "react-aria-components"
import { ChevronsUpDown, Ellipsis, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { common } from "@/lib/copy/common"

export type TableSort = {
  column: string
  direction: "ascending" | "descending"
}

export type Column<T> = {
  id: string
  /** 머리 글. 빈 글이면 숨은 글로(행 메뉴 열처럼) */
  label: string
  /** 칸 내용 */
  cell: (row: T) => ReactNode
  sortable?: boolean
  /** 숫자 — 오른쪽 정렬 + 고른 폭 숫자 */
  numeric?: boolean
  /** 행 머리(화면 읽기가 행 이름으로 읽는 칸) — 보통 이름 열 하나 */
  rowHeader?: boolean
  /** 머리 칸 className(폭 등) */
  className?: string
  /** 폰 폭(640 미만)에서 표 오른쪽 끝에 붙들기 — 처리 단추 열(W8 ⑨ 운영-10 · 옆으로 밀지 않아도 보이게) */
  pin?: "end"
}

/** 폰 폭에서 오른쪽 끝에 붙드는 칸 — 바탕을 깔아 밑 칸 글이 비치지 않게 · 왼쪽 그림자로 경계 */
const PIN_END =
  "max-sm:sticky max-sm:end-0 max-sm:z-[1] max-sm:shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.2)]"

const COLUMN = "bg-band text-[13px] font-semibold text-th-foreground"
const CELL =
  "rounded-none border-b border-separator group-hover/row:bg-band motion-safe:transition-colors"
const SK_W = [72, 56, 64, 48, 80, 60, 52, 68, 44, 76]

function Frame({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <Table
      variant="primary"
      aria-busy={busy || undefined}
      className="rounded-none bg-transparent p-0"
    >
      {/* HeroUI ScrollShadow가 가로 스크롤 그릇 — 넘치는 쪽 가장자리가 바래 더 있음을 알린다 */}
      <ScrollShadow
        orientation="horizontal"
        size={24}
        className="w-full min-w-0"
      >
        {/* 줄에 초점이 있을 때 Enter · Space → 그 줄의 첫 링크(W8 R34 — react-aria 표는 줄에 초점을 두지만 줄 동작이 없어 키가 먹지 않았다).
            마우스는 그대로(링크 글을 누른다) — 줄 전체 누르기는 글 고르기를 막아 쓰지 않는다. 링크 없는 줄은 그대로 */}
        <div className="contents" onKeyDownCapture={rowKey}>
          {children}
        </div>
      </ScrollShadow>
    </Table>
  )
}

function rowKey(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "Enter" && e.key !== " ") return
  const row = e.target as HTMLElement
  if (row.getAttribute?.("role") !== "row") return
  const a = row.querySelector<HTMLAnchorElement>("a[href]")
  if (!a) return
  e.preventDefault()
  e.stopPropagation()
  a.click()
}

function Header<T>({
  columns,
  sortable,
  menu,
}: {
  columns: Column<T>[]
  sortable: boolean
  menu: boolean
}) {
  return (
    <Table.Header>
      {columns.map((c) => {
        const end = c.numeric
        // 숫자 열 머리도 줄바꿈 금지 — 좁은 열에서 「단위」 · 「재고」가 「단 / 위」로 꺾이던 것(실측 · 숫자 칸 nowrap과 짝)
        const cls = cn(
          COLUMN,
          end && "text-end whitespace-nowrap",
          c.pin && PIN_END,
          c.className
        )
        if (sortable && c.sortable)
          return (
            <Table.Column
              key={c.id}
              id={c.id}
              allowsSorting
              isRowHeader={c.rowHeader}
              className={cls}
            >
              {({ sortDirection }) => (
                <Table.SortableColumnHeader
                  sortDirection={sortDirection}
                  className={end ? "justify-end gap-1" : "justify-start gap-1"}
                >
                  {c.label}
                  {!sortDirection && (
                    <ChevronsUpDown
                      aria-hidden
                      className="size-3.5 text-muted"
                    />
                  )}
                </Table.SortableColumnHeader>
              )}
            </Table.Column>
          )
        return (
          <Table.Column
            key={c.id}
            id={c.id}
            isRowHeader={c.rowHeader}
            className={cls}
          >
            {c.label || <span className="sr-only">{c.id}</span>}
          </Table.Column>
        )
      })}
      {menu ? (
        <Table.Column id="__menu" className={cn(COLUMN, "w-12")}>
          <span className="sr-only">{common.table.more}</span>
        </Table.Column>
      ) : null}
    </Table.Header>
  )
}

export function DataTable<T extends { id: string }>({
  label,
  columns,
  rows,
  sort,
  onSortChange,
  rowMenu,
  empty,
  loading,
  minWidth = 760,
  skeletonRows = 10,
}: {
  /** 표 이름(화면 읽기) — 「항목 목록」 */
  label: string
  columns: Column<T>[]
  rows: T[]
  /** 지금 정렬 — 없으면 정렬 머리를 그리지 않는다 */
  sort?: TableSort
  onSortChange?: (next: TableSort) => void
  /** 행 끝 ⋯ 메뉴 — RowMenu를 돌려준다 */
  rowMenu?: (row: T) => ReactNode
  /** 행이 없을 때 몸통 — EmptyBlock */
  empty?: ReactNode
  loading?: boolean
  /** 표 최소 폭(px) — 이보다 좁으면 카드 안에서 가로 스크롤 */
  minWidth?: number
  skeletonRows?: number
}) {
  const menu = !!rowMenu
  const style = { minWidth }
  if (loading)
    return (
      <Frame busy>
        <Table.Content
          aria-label={common.table.loadingLabel(label)}
          style={style}
        >
          <Header columns={columns} sortable={false} menu={menu} />
          <Table.Body>
            {Array.from({ length: skeletonRows }, (_, i) => (
              <Table.Row key={`sk-${i}`} id={`sk-${i}`}>
                {[
                  ...columns.map((c, ci) => (
                    <Table.Cell key={c.id} className={CELL}>
                      <Skeleton
                        className={cn("h-4", c.numeric && "ms-auto")}
                        style={{
                          width: `${ci === 0 ? SK_W[i % SK_W.length] : c.numeric ? 40 : 56}%`,
                        }}
                      />
                    </Table.Cell>
                  )),
                  ...(menu
                    ? [
                        <Table.Cell key="__menu" className={CELL}>
                          <Skeleton className="size-6" />
                        </Table.Cell>,
                      ]
                    : []),
                ]}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
        <p role="status" className="sr-only">
          {common.table.loadingStatus(label)}
        </p>
      </Frame>
    )

  const descriptor: SortDescriptor | undefined = sort
    ? { column: sort.column, direction: sort.direction }
    : undefined
  return (
    <Frame>
      <Table.Content
        aria-label={label}
        sortDescriptor={descriptor}
        onSortChange={
          onSortChange
            ? (d) =>
                onSortChange({
                  column: String(d.column),
                  direction: d.direction,
                })
            : undefined
        }
        style={style}
      >
        <Header columns={columns} sortable={!!sort} menu={menu} />
        <Table.Body
          items={rows}
          renderEmptyState={empty ? () => empty : undefined}
        >
          {(r) => (
            <Table.Row id={r.id} className="group/row">
              {[
                ...columns.map((c) => (
                  <Table.Cell
                    key={c.id}
                    className={cn(
                      CELL,
                      c.numeric && "text-end whitespace-nowrap tabular-nums",
                      c.pin && cn(PIN_END, "max-sm:bg-surface")
                    )}
                  >
                    {c.cell(r)}
                  </Table.Cell>
                )),
                ...(rowMenu
                  ? [
                      <Table.Cell
                        key="__menu"
                        className={cn(CELL, "py-1.5 text-end")}
                      >
                        {rowMenu(r)}
                      </Table.Cell>,
                    ]
                  : []),
              ]}
            </Table.Row>
          )}
        </Table.Body>
      </Table.Content>
    </Frame>
  )
}

/** 이름 칸 링크 — 한 줄 말줄임 + 올리면 전체(title). 링크색([FA] 주문 번호 링크 꼴 — AA로 고친 --link) · underline: 옅은 밑줄(목록 꼴) */
/** 표 칸의 상세 링크 — 미리 불러오기를 끈다(W7 B10: 운영 빌드에서 목록만 열어도 Next가 상세를 미리 그려 「조회」 감사 기록이 남았다) */
export function CellLink({
  href,
  children,
  title,
  underline = true,
  className,
  label,
}: {
  href: string
  children: string
  title?: string
  underline?: boolean
  className?: string
  /** 접근 이름 — 줄마다 같은 글(「주문 보기」)이면 항목 이름을 넣는다(절대 규칙 3) */
  label?: string
}) {
  // 지금 목록의 거르기 · 쪽 조건을 from으로 싣는다 — 상세의 「목록」이 그 조건으로 돌아온다(W8 개선 운영-03 · lib/list-back.ts)
  const path = usePathname()
  const query = useSearchParams().toString()
  const to = withFrom(href, path, query)
  return (
    <Link
      prefetch={false}
      href={to}
      title={title ?? children}
      aria-label={label}
      className={cn(
        "block max-w-[18rem] truncate font-medium text-link outline-none hover:underline focus-visible:rounded-[2px] focus-visible:shadow-[0_0_0_2px_var(--focus)]",
        underline &&
          "underline decoration-[color-mix(in_oklab,var(--link)_35%,transparent)] underline-offset-[3px] hover:decoration-link",
        className
      )}
    >
      {children}
      <NavPending />
    </Link>
  )
}

/** 한 줄 말줄임 + title — 담당 이름처럼 짧아야 하는 칸 */
export function Truncate({
  children,
  className = "max-w-[8rem]",
}: {
  children: string
  className?: string
}) {
  return (
    <span title={children} className={cn("block truncate", className)}>
      {children}
    </span>
  )
}

export type RowMenuItem = {
  id: string
  label: string
  /** 링크 항목(상세 등) */
  href?: string
  /** 위험 항목(삭제) — 빨강 */
  danger?: boolean
  /** 지금 못 하는 항목 — 끈다(이유는 label이나 화면 글에 — 꺼진 항목은 화살표가 건너뛸 수 있다) */
  disabled?: boolean
}

/** 행 메뉴(⋯) — 링크 항목은 바로 이동, 나머지는 onAction(id, 연 단추). 연 단추는 확인 창이 닫힌 뒤 초점을 돌려줄 자리 */
export function RowMenu({
  label,
  items,
  onAction,
}: {
  /** 「『이름』 행 메뉴」 — 행마다 다른 이름(같은 이름 단추가 여럿이면 화면 읽기가 못 가른다) */
  label: string
  items: RowMenuItem[]
  onAction?: (id: string, opener: HTMLElement | null) => void
}) {
  const btn = useRef<HTMLButtonElement>(null)
  return (
    <Dropdown>
      <Button
        ref={btn}
        isIconOnly
        size="sm"
        variant="ghost"
        aria-label={label}
        className="align-middle"
      >
        <Ellipsis className="size-4" aria-hidden />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu
          aria-label={label}
          onAction={(k) => onAction?.(String(k), btn.current)}
        >
          {items.map((it) => (
            <Dropdown.Item
              key={it.id}
              id={it.id}
              textValue={it.label}
              href={it.href}
              variant={it.danger ? "danger" : undefined}
              isDisabled={it.disabled}
            >
              {it.label}
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}

/** 빈 상태 — S4b 빈 상태 1(HeroUI EmptyState · 표 안 가운데 · 높이 160). API는 사용자 웹 components/screen/states.tsx EmptyBlock과 같다(6차 ④ 12 — 아이콘 선택 · 제목 · 글 · 행동 · 덧붙임)
 *  행동은 링크(라벨 · 주소) — 단추 모양(ButtonLink 윤곽 · 작게). 같은 화면 주소(조건만 다름)면 자리 유지(23번 — scroll false) */
export function EmptyBlock({
  icon: Icon,
  title,
  text,
  action,
  className,
  children,
}: {
  icon?: LucideIcon
  title: string
  text?: string
  action?: { label: string; href: string }
  className?: string
  /** 글 아래 덧붙임 */
  children?: ReactNode
}) {
  const pathname = usePathname()
  const samePage = action ? action.href.split("?")[0] === pathname : false
  return (
    <EmptyState
      className={cn(
        "flex min-h-40 flex-col items-center justify-center gap-2 py-6 text-center",
        className
      )}
    >
      {Icon && <Icon className="size-6" aria-hidden />}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {text && <p className="text-sm">{text}</p>}
      {children}
      {action && (
        <ButtonLink
          href={action.href}
          tone="outline"
          size="sm"
          scroll={samePage ? false : undefined}
        >
          {action.label}
        </ButtonLink>
      )}
    </EmptyState>
  )
}
