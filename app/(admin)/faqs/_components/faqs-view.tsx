"use client"

// FAQ(브라우저 쪽) — 표(자리 · 분류 · 질문 · 행동) + 머리 「FAQ 더하기」.
//  - 더하기 · 고치기: 창 하나(분류 · 질문 · 답) — 분류는 글(거래처 화면이 같은 분류끼리 묶는다 · 있는 분류를 도움말로)
//  - 자리: 행 메뉴 「위로」 · 「아래로」 — 바로 저장(되돌리기는 반대 방향 한 번) · 지우기는 확인 창
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { CircleHelp, Plus } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import {
  afterMenusClose,
  ConfirmDanger,
  refocusAfterDialog,
} from "@/components/kit/confirm"
import {
  DataTable,
  EmptyBlock,
  RowMenu,
  type Column,
  type RowMenuItem,
} from "@/components/kit/data-table"
import { TextAreaInput, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { toast } from "@/components/kit/toaster"
import {
  createFaq,
  deleteFaq,
  newIdempotencyKey,
  updateFaq,
} from "@/lib/api/client"
import type { Faq, Problem } from "@/lib/api/types"
import { eul, josa, TEXT_LIMITS } from "@/lib/b2b"
import { b2b } from "@/lib/copy/b2b"
import { faqs as C } from "@/lib/copy/faqs"

const DESCRIPTION = C.description
type Row = Faq & { position: number }
type Act =
  | { kind: "new" }
  | { kind: "edit" | "delete"; faq: Row; opener: HTMLElement | null }

export function FaqsView({
  faqs,
  loading = false,
}: {
  faqs: Faq[]
  loading?: boolean
}) {
  const router = useRouter()
  const [act, setAct] = useState<Act | null>(null)
  const rows: Row[] = faqs.map((f, i) => ({ ...f, position: i + 1 }))
  const categories = [...new Set(faqs.map((f) => f.category))]
  const close = () => {
    // 머리 단추로 연 창은 react-aria가 그 단추로 초점을 돌려준다 — 행 메뉴로 연 창만
    const fromMenu = act && act.kind !== "new" ? act : null
    setAct(null)
    if (fromMenu) refocusAfterDialog(fromMenu.opener)
  }
  const move = async (f: Row, to: number, opener: HTMLElement | null) => {
    const r = await updateFaq(f.id, { position: to }, newIdempotencyKey())
    if (!r.ok) {
      toast.error(`${r.problem.title} — ${r.problem.detail ?? ""}`)
      return
    }
    toast.success(C.toast.moved(eul(`『${f.question}』`), to))
    router.refresh()
    requestAnimationFrame(() => opener?.focus())
  }

  const columns: Column<Row>[] = [
    {
      id: "position",
      label: C.columns.position,
      numeric: true,
      className: "w-16",
      cell: (f) => f.position,
    },
    {
      id: "category",
      label: C.columns.category,
      cell: (f) => <span className="whitespace-nowrap">{f.category}</span>,
    },
    {
      id: "question",
      label: C.columns.question,
      rowHeader: true,
      cell: (f) => (
        <span className="font-medium [overflow-wrap:anywhere]">
          {f.question}
        </span>
      ),
    },
    {
      id: "actions",
      label: C.columns.actions,
      cell: (f) => {
        const items: RowMenuItem[] = [{ id: "edit", label: C.menu.edit }]
        if (f.position > 1) items.push({ id: "up", label: C.menu.up })
        if (f.position < rows.length)
          items.push({ id: "down", label: C.menu.down })
        items.push({ id: "delete", label: C.menu.delete, danger: true })
        return (
          <RowMenu
            label={C.menu.label(f.question)}
            items={items}
            onAction={(id, opener) =>
              afterMenusClose(() => {
                if (id === "up") void move(f, f.position - 1, opener)
                else if (id === "down") void move(f, f.position + 1, opener)
                else setAct({ kind: id as "edit" | "delete", faq: f, opener })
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
        title={C.title}
        description={DESCRIPTION}
        actions={
          <Button className={BTN_H} onPress={() => setAct({ kind: "new" })}>
            <Plus aria-hidden />
            {C.add}
          </Button>
        }
      />
      <Card role="region" aria-label={C.region} className="gap-4">
        <div className="min-w-0">
          <DataTable
            label={C.table}
            columns={columns}
            rows={rows}
            loading={loading}
            empty={<EmptyBlock icon={CircleHelp} {...C.empty} />}
          />
        </div>
      </Card>
      {act?.kind === "delete" ? (
        <DeleteDialog faq={act.faq} onClose={close} />
      ) : act ? (
        <FaqDialog
          key={act.kind === "edit" ? act.faq.id : "new"}
          faq={act.kind === "edit" ? act.faq : null}
          categories={categories}
          onClose={close}
        />
      ) : null}
    </>
  )
}

function FaqDialog({
  faq,
  categories,
  onClose,
}: {
  faq: Row | null
  categories: string[]
  onClose: () => void
}) {
  const router = useRouter()
  const [category, setCategory] = useState(faq?.category ?? "")
  const [question, setQuestion] = useState(faq?.question ?? "")
  const [answer, setAnswer] = useState(faq?.answer ?? "")
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)

  const save = async () => {
    setRefusal(null)
    const e: Record<string, string> = {}
    const check = (
      k: string,
      label: string,
      v: string,
      [min, max]: readonly [number, number]
    ) => {
      const t = v.trim()
      if (t.length < min)
        e[k] =
          min <= 1
            ? C.dialog.errors.required(eul(label))
            : C.dialog.errors.min(josa(label, b2b.josa.eun), min)
      else if (t.length > max) e[k] = C.dialog.errors.max(max)
    }
    check(
      "category",
      C.dialog.fields.category,
      category,
      TEXT_LIMITS.faqCategory
    )
    check(
      "question",
      C.dialog.fields.question,
      question,
      TEXT_LIMITS.faqQuestion
    )
    check("answer", C.dialog.fields.answer, answer, TEXT_LIMITS.faqAnswer)
    const body = {
      category: category.trim(),
      question: question.trim(),
      answer: answer.trim(),
    }
    if (
      !Object.keys(e).length &&
      faq &&
      body.category === faq.category &&
      body.question === faq.question &&
      body.answer === faq.answer
    )
      e.question = C.dialog.errors.unchanged
    if (Object.keys(e).length) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const r = faq
      ? await updateFaq(faq.id, body, newIdempotencyKey())
      : await createFaq(body, newIdempotencyKey())
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors(Object.fromEntries(fe.map((x) => [x.field, x.message])))
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(faq ? C.toast.updated : C.toast.created)
    router.refresh()
  }
  const clear = (k: string) => setErrors((x) => ({ ...x, [k]: undefined }))

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={faq ? C.dialog.editTitle : C.dialog.newTitle}
      body={
        <div className="flex flex-col gap-3">
          <TextInput
            id="faq-category"
            label={C.dialog.fields.category}
            value={category}
            onChange={(v) => {
              setCategory(v)
              clear("category")
            }}
            help={
              categories.length
                ? C.dialog.categoryHelp(categories.join(" · "))
                : C.dialog.categoryExample
            }
            error={errors.category}
            autoFocus
          />
          <TextInput
            id="faq-question"
            label={C.dialog.fields.question}
            value={question}
            onChange={(v) => {
              setQuestion(v)
              clear("question")
            }}
            error={errors.question}
          />
          <TextAreaInput
            id="faq-answer"
            label={C.dialog.fields.answer}
            value={answer}
            onChange={(v) => {
              setAnswer(v)
              clear("answer")
            }}
            error={errors.answer}
          />
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : (
            <p className="text-muted">
              {faq ? C.dialog.editNote : C.dialog.newNote}
            </p>
          )}
        </div>
      }
      action={faq ? C.dialog.save : C.dialog.add}
      tone="primary"
      onConfirm={save}
    />
  )
}

function DeleteDialog({ faq, onClose }: { faq: Row; onClose: () => void }) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={C.del.title(eul(`『${faq.question}』`))}
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : (
          C.del.body
        )
      }
      action={C.del.action}
      onConfirm={async () => {
        const r = await deleteFaq(faq.id, newIdempotencyKey())
        if (!r.ok) {
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(C.toast.deleted)
        router.refresh()
      }}
    />
  )
}
