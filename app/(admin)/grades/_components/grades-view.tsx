"use client"

// 등급 · 권한(브라우저 쪽) — 표(등급 · 견적 요청 · 카드 결제 · 무통장 입금 · 거래처 수 · 행동) + 머리 「등급 더하기」.
//  - 더하기 · 고치기: 창 하나(이름 · 이용 권한 셋) + 바뀌는 것 · 「이 등급 거래처 n곳에 바로 · 이미 낸 주문 · 보낸 견적서는 그대로」(MR10)
//  - 지우기: 거래처가 있으면 행동을 두지 않는다(서버도 409 GRADE_IN_USE) · 없으면 확인 창
//  - 결제 수단(카드 · 무통장)이 하나는 있어야 한다(없으면 그 등급 거래처가 주문할 수 없다) — 칸 오류
//  - 권한은 색만으로 보이지 않는다(「있음」 · 「없음」 글 + 아이콘)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { Check, Minus, Plus } from "lucide-react"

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
import { ChecksInput, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import {
  createGrade,
  deleteGrade,
  newIdempotencyKey,
  updateGrade,
} from "@/lib/api/client"
import type { Grade, Permissions, Problem } from "@/lib/api/types"
import {
  DEFAULT_GRADE,
  GRADE_NAME_MAX,
  GRADES_DESCRIPTION,
  eul,
} from "@/lib/b2b"
import { grades } from "@/lib/copy/grades"

const PERMS: { id: keyof Permissions; label: string; help: string }[] = [
  { id: "quote", ...grades.perms.quote },
  { id: "card", ...grades.perms.card },
  { id: "transfer", ...grades.perms.transfer },
]
const permText = (p: Permissions) =>
  PERMS.filter((x) => p[x.id])
    .map((x) => x.label)
    .join(" · ") || grades.perms.no

function Mark({ on }: { on: boolean }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-success-soft-foreground">
      <Check aria-hidden className="size-4" />
      {grades.perms.yes}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
      <Minus aria-hidden className="size-4" />
      {grades.perms.no}
    </span>
  )
}

type Act =
  | { kind: "new" }
  | { kind: "edit" | "delete"; grade: Grade; opener: HTMLElement | null }

export function GradesView({
  grades: rows,
  loading = false,
}: {
  grades: Grade[]
  loading?: boolean
}) {
  const [act, setAct] = useState<Act | null>(null)
  const close = () => {
    // 머리 단추로 연 창은 react-aria가 그 단추로 초점을 돌려준다 — 행 메뉴로 연 창만(메뉴 항목이 사라져 돌려줄 곳이 없다)
    const fromMenu = act && act.kind !== "new" ? act : null
    setAct(null)
    if (fromMenu) refocusAfterDialog(fromMenu.opener)
  }

  const columns: Column<Grade>[] = [
    {
      id: "name",
      label: grades.columns.name,
      rowHeader: true,
      cell: (g) => (
        <span className="font-medium [overflow-wrap:anywhere]">{g.name}</span>
      ),
    },
    ...PERMS.map((p) => ({
      id: p.id,
      label: p.label,
      cell: (g: Grade) => <Mark on={g.permissions[p.id]} />,
    })),
    {
      id: "accountCount",
      label: grades.columns.accounts,
      numeric: true,
      cell: (g) => grades.accountCount(g.accountCount),
    },
    {
      id: "actions",
      label: grades.columns.actions,
      cell: (g) => {
        const items: RowMenuItem[] = [{ id: "edit", label: grades.menu.edit }]
        // 거래처가 있는 등급 · 기본 등급(가입 승인에서 고르지 않으면 붙는 등급)은 지우지 못한다 — 서버도 409
        if (g.accountCount === 0 && g.id !== DEFAULT_GRADE)
          items.push({ id: "delete", label: grades.menu.delete, danger: true })
        return (
          <RowMenu
            label={grades.menu.label(g.name)}
            items={items}
            onAction={(id, opener) =>
              afterMenusClose(() =>
                setAct({ kind: id as "edit" | "delete", grade: g, opener })
              )
            }
          />
        )
      },
    },
  ]

  return (
    <>
      <PageHead
        title={grades.page.title}
        description={GRADES_DESCRIPTION}
        actions={
          <Button className={BTN_H} onPress={() => setAct({ kind: "new" })}>
            <Plus aria-hidden />
            {grades.page.add}
          </Button>
        }
      />
      <Card role="region" aria-label={grades.page.listLabel} className="gap-4">
        <p className="text-sm text-muted">{grades.page.note}</p>
        <div className="min-w-0">
          <DataTable
            label={grades.page.listLabel}
            columns={columns}
            rows={rows}
            loading={loading}
          />
        </div>
      </Card>
      {act?.kind === "delete" ? (
        <DeleteDialog grade={act.grade} onClose={close} />
      ) : act ? (
        <GradeDialog
          key={act.kind === "edit" ? act.grade.id : "new"}
          grade={act.kind === "edit" ? act.grade : null}
          onClose={close}
        />
      ) : null}
    </>
  )
}

function GradeDialog({
  grade,
  onClose,
}: {
  grade: Grade | null
  onClose: () => void
}) {
  const router = useRouter()
  const [name, setName] = useState(grade?.name ?? "")
  const [perms, setPerms] = useState<string[]>(
    grade
      ? PERMS.filter((p) => grade.permissions[p.id]).map((p) => p.id)
      : ["transfer"]
  )
  const [errors, setErrors] = useState<{ name?: string; permissions?: string }>(
    {}
  )
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const next: Permissions = {
    quote: perms.includes("quote"),
    card: perms.includes("card"),
    transfer: perms.includes("transfer"),
  }

  const save = async () => {
    setRefusal(null)
    const e: typeof errors = {}
    if (!name.trim()) e.name = grades.dialog.errors.name
    if (!next.card && !next.transfer)
      e.permissions = grades.dialog.errors.payment
    if (e.name || e.permissions) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const body = { name: name.trim(), permissions: next }
    if (
      grade &&
      body.name === grade.name &&
      JSON.stringify(next) === JSON.stringify(grade.permissions)
    ) {
      setErrors({ name: grades.dialog.errors.unchanged })
      throw new Error("VALIDATION")
    }
    const r = grade
      ? await updateGrade(grade.id, body, newIdempotencyKey())
      : await createGrade(body, newIdempotencyKey())
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors({
          name: fe.find((x) => x.field === "name")?.message,
          permissions: fe.find((x) => x.field === "permissions")?.message,
        })
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(
      grade
        ? grades.dialog.edited(eul(`『${body.name}』`))
        : grades.dialog.added(eul(`『${body.name}』`))
    )
    router.refresh()
  }

  const changed =
    grade && JSON.stringify(next) !== JSON.stringify(grade.permissions)
      ? grades.dialog.changed(permText(grade.permissions), permText(next))
      : null

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={
        grade
          ? grades.dialog.editTitle(eul(`『${grade.name}』`))
          : grades.dialog.addTitle
      }
      body={
        <div className="flex flex-col gap-3">
          <TextInput
            id="grade-name"
            label={grades.dialog.nameLabel}
            value={name}
            onChange={(v) => {
              setName(v.slice(0, GRADE_NAME_MAX))
              setErrors({})
            }}
            help={grades.dialog.nameHelp(GRADE_NAME_MAX)}
            error={errors.name}
            placeholder={grades.dialog.namePlaceholder}
            autoFocus
          />
          <ChecksInput
            id="grade-perms"
            label={grades.dialog.permsLabel}
            value={perms}
            onChange={(v) => {
              setPerms(v)
              setErrors({})
            }}
            options={PERMS}
            error={errors.permissions}
          />
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : grade ? (
            <div className="flex flex-col gap-1">
              {changed && <p>{changed}</p>}
              <p>
                {grades.dialog.appliesNow(grade.accountCount)}{" "}
                <span className="font-medium">{grades.dialog.keepsPast}</span>
              </p>
            </div>
          ) : (
            <p className="text-muted">{grades.dialog.addNote}</p>
          )}
        </div>
      }
      action={grade ? grades.dialog.save : grades.dialog.add}
      tone="primary"
      onConfirm={save}
    />
  )
}

function DeleteDialog({
  grade,
  onClose,
}: {
  grade: Grade
  onClose: () => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={grades.delete.title(eul(`『${grade.name}』`))}
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : (
          grades.delete.body
        )
      }
      action={grades.delete.action}
      onConfirm={async () => {
        const r = await deleteGrade(grade.id, newIdempotencyKey())
        if (!r.ok) {
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(grades.delete.done(eul(`『${grade.name}』`)))
        router.refresh()
      }}
    />
  )
}
