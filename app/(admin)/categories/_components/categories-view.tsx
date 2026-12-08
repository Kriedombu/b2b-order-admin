"use client"

// 분류(브라우저 쪽) — 표(자리 · 분류 · 아이콘 · 상품 수 · 행동) + 머리 「분류 더하기」.
//  - 더하기 · 고치기: 창 하나(이름 · 아이콘 — 거래처 화면이 그리는 아이콘만)
//  - 자리 옮기기: 행 메뉴 「위로」 · 「아래로」 — 바로 저장(되돌리기는 반대 방향 한 번 · 결과가 표에 바로 보임)
//  - 지우기: 상품이 있으면 행동을 두지 않는다(서버도 409 CATEGORY_IN_USE) · 없으면 확인 창
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { Plus } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import {
  afterMenusClose,
  ConfirmDanger,
  refocusAfterDialog,
} from "@/components/kit/confirm"
import {
  DataTable,
  RowMenu,
  type Column,
  type RowMenuItem,
} from "@/components/kit/data-table"
import { SelectInput, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import {
  createCategory,
  deleteCategory,
  newIdempotencyKey,
  updateCategory,
} from "@/lib/api/client"
import type { AdminCategory, Problem } from "@/lib/api/types"
import {
  CATEGORIES_DESCRIPTION,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX,
  eul,
} from "@/lib/b2b"
import { categories } from "@/lib/copy/categories"

const iconLabel = (id: string) =>
  CATEGORY_ICONS.find((x) => x.id === id)?.label ?? id

type Row = AdminCategory & { position: number }
type Act =
  | { kind: "new" }
  | { kind: "edit" | "delete"; category: Row; opener: HTMLElement | null }

export function CategoriesView({
  categories: list,
  loading = false,
}: {
  categories: AdminCategory[]
  loading?: boolean
}) {
  const router = useRouter()
  const [act, setAct] = useState<Act | null>(null)
  const rows: Row[] = list.map((c, i) => ({ ...c, position: i + 1 }))
  const close = () => {
    // 머리 단추로 연 창은 react-aria가 그 단추로 초점을 돌려준다 — 행 메뉴로 연 창만(메뉴 항목이 사라져 돌려줄 곳이 없다)
    const fromMenu = act && act.kind !== "new" ? act : null
    setAct(null)
    if (fromMenu) refocusAfterDialog(fromMenu.opener)
  }
  const move = async (c: Row, to: number, opener: HTMLElement | null) => {
    const r = await updateCategory(c.id, { position: to }, newIdempotencyKey())
    if (!r.ok) {
      toast.error(`${r.problem.title} — ${r.problem.detail ?? ""}`)
      return
    }
    toast.success(categories.moved(eul(`『${c.name}』`), to))
    router.refresh()
    requestAnimationFrame(() => opener?.focus())
  }

  const columns: Column<Row>[] = [
    {
      id: "position",
      label: categories.columns.position,
      numeric: true,
      className: "w-16",
      cell: (c) => c.position,
    },
    {
      id: "name",
      label: categories.columns.name,
      rowHeader: true,
      cell: (c) => (
        <span className="font-medium [overflow-wrap:anywhere]">{c.name}</span>
      ),
    },
    {
      id: "icon",
      label: categories.columns.icon,
      cell: (c) => iconLabel(c.icon),
    },
    {
      id: "productCount",
      label: categories.columns.products,
      numeric: true,
      cell: (c) => categories.count(c.productCount),
    },
    {
      id: "actions",
      label: categories.columns.actions,
      cell: (c) => {
        const items: RowMenuItem[] = [
          { id: "edit", label: categories.menu.edit },
        ]
        if (c.position > 1) items.push({ id: "up", label: categories.menu.up })
        if (c.position < rows.length)
          items.push({ id: "down", label: categories.menu.down })
        if (c.productCount === 0)
          items.push({
            id: "delete",
            label: categories.menu.delete,
            danger: true,
          })
        return (
          <RowMenu
            label={categories.menu.label(c.name)}
            items={items}
            onAction={(id, opener) =>
              afterMenusClose(() => {
                if (id === "up") void move(c, c.position - 1, opener)
                else if (id === "down") void move(c, c.position + 1, opener)
                else
                  setAct({
                    kind: id as "edit" | "delete",
                    category: c,
                    opener,
                  })
              })
            }
          />
        )
      },
    },
  ]

  return (
    <>
      <PageHead
        title={categories.title}
        description={CATEGORIES_DESCRIPTION}
        actions={
          <Button className={BTN_H} onPress={() => setAct({ kind: "new" })}>
            <Plus aria-hidden />
            {categories.add}
          </Button>
        }
      />
      <Card role="region" aria-label={categories.region} className="gap-4">
        <p className="text-sm text-muted">{categories.note}</p>
        <div className="min-w-0">
          <DataTable
            label={categories.region}
            columns={columns}
            rows={rows}
            loading={loading}
          />
        </div>
      </Card>
      {act?.kind === "delete" ? (
        <DeleteDialog category={act.category} onClose={close} />
      ) : act ? (
        <CategoryDialog
          key={act.kind === "edit" ? act.category.id : "new"}
          category={act.kind === "edit" ? act.category : null}
          onClose={close}
        />
      ) : null}
    </>
  )
}

function CategoryDialog({
  category,
  onClose,
}: {
  category: Row | null
  onClose: () => void
}) {
  const router = useRouter()
  const [name, setName] = useState(category?.name ?? "")
  const [icon, setIcon] = useState(category?.icon ?? "")
  const [errors, setErrors] = useState<{ name?: string; icon?: string }>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)

  const save = async () => {
    setRefusal(null)
    const e: typeof errors = {}
    if (!name.trim()) e.name = categories.dialog.nameRequired
    if (!icon) e.icon = categories.dialog.iconRequired
    if (e.name || e.icon) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const body = { name: name.trim(), icon }
    if (category && body.name === category.name && icon === category.icon) {
      setErrors({ name: categories.dialog.noChange })
      throw new Error("VALIDATION")
    }
    const r = category
      ? await updateCategory(category.id, body, newIdempotencyKey())
      : await createCategory(body, newIdempotencyKey())
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors({
          name: fe.find((x) => x.field === "name")?.message,
          icon: fe.find((x) => x.field === "icon")?.message,
        })
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(
      category
        ? categories.dialog.updated(eul(`『${body.name}』`))
        : categories.dialog.created(eul(`『${body.name}』`))
    )
    router.refresh()
  }

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={
        category
          ? categories.dialog.editTitle(eul(`『${category.name}』`))
          : categories.dialog.newTitle
      }
      body={
        <div className="flex flex-col gap-3">
          <TextInput
            id="category-name"
            label={categories.dialog.nameLabel}
            value={name}
            onChange={(v) => {
              setName(v.slice(0, CATEGORY_NAME_MAX))
              setErrors({})
            }}
            help={categories.dialog.nameHelp(CATEGORY_NAME_MAX)}
            error={errors.name}
            placeholder={categories.dialog.namePlaceholder}
            autoFocus
          />
          <SelectInput
            id="category-icon"
            label={categories.columns.icon}
            value={icon}
            onChange={(v) => {
              setIcon(v)
              setErrors({})
            }}
            options={CATEGORY_ICONS}
            placeholder={categories.dialog.iconPlaceholder}
            help={categories.dialog.iconHelp}
            error={errors.icon}
          />
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : category ? (
            <p>{categories.dialog.editNote(category.productCount)}</p>
          ) : (
            <p className="text-muted">{categories.dialog.newNote}</p>
          )}
        </div>
      }
      action={category ? categories.dialog.save : categories.dialog.add}
      tone="primary"
      onConfirm={save}
    />
  )
}

function DeleteDialog({
  category,
  onClose,
}: {
  category: Row
  onClose: () => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={categories.remove.title(eul(`『${category.name}』`))}
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : (
          categories.remove.body
        )
      }
      action={categories.menu.delete}
      onConfirm={async () => {
        const r = await deleteCategory(category.id, newIdempotencyKey())
        if (!r.ok) {
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(categories.remove.done(eul(`『${category.name}』`)))
        router.refresh()
      }}
    />
  )
}
