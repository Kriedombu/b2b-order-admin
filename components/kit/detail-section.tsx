"use client"

// 상세 구역(제자리 고치기) — S4b 상세 구역 1 + S4a 상세 안 1: 구역 카드 머리 「고치기」 → 그 구역만 제자리 입력칸 + [취소][저장].
//  - 한 번에 한 구역: 다른 구역이 고치는 중이면 「고치기」가 잠긴다(locked)
//  - 초점: 고치기를 누르면 쓰는 쪽이 첫 칸에(autoFocus) · 끝나면(취소 · 저장 성공) 이 구역의 「고치기」 단추로 돌아온다
//  - 실패(거절 409 · 500 · 네트워크)는 구역 안 Alert(이유 + 다음 할 일) — 입력은 그대로. 칸 오류(422)는 칸마다(form-fields.tsx)
// 상태(어느 구역이 고치는 중인지 · 보내는 중)는 쓰는 쪽이 가진다 — 이 부품은 틀과 초점만
import { BusyMark } from "@/components/kit/busy-mark"
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react"
import { Alert, Button, Card } from "@heroui/react"
import { common } from "@/lib/copy/common"

export type Problem = { title: string; detail: string }

export function DetailSection({
  title,
  description,
  editing,
  locked,
  pending,
  problem,
  onEdit,
  onCancel,
  onSubmit,
  view,
  form,
  saveLabel = common.action.save,
}: {
  title: string
  description?: string
  /** 이 구역이 고치는 중 */
  editing: boolean
  /** 다른 구역이 고치는 중 — 「고치기」 잠김 */
  locked?: boolean
  /** 보내는 중 — 저장 단추 isPending · 취소 잠김 */
  pending?: boolean
  /** 구역 안 실패 알림 */
  problem?: Problem | null
  onEdit: () => void
  onCancel: () => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  /** 보기(DetailList 등) */
  view: ReactNode
  /** 고치기 칸들(form-fields.tsx) */
  form: ReactNode
  saveLabel?: string
}) {
  const hid = useId()
  const editBtn = useRef<HTMLButtonElement>(null)
  const was = useRef(editing)
  // 고치기가 끝나면 초점을 이 구역의 「고치기」로(DOM 초점만 — 상태를 바꾸지 않는다)
  useEffect(() => {
    if (was.current && !editing) editBtn.current?.focus()
    was.current = editing
  }, [editing])
  return (
    <Card role="region" aria-labelledby={hid}>
      <Card.Header className="flex-row items-start justify-between gap-3">
        <div>
          <Card.Title id={hid}>{title}</Card.Title>
          {description && <Card.Description>{description}</Card.Description>}
        </div>
        {!editing && (
          <Button
            ref={editBtn}
            size="sm"
            variant="secondary"
            isDisabled={locked}
            onPress={onEdit}
            aria-label={common.detail.editLabel(title)}
          >
            {common.action.edit}
          </Button>
        )}
      </Card.Header>
      <Card.Content>
        {editing ? (
          <form
            noValidate
            onSubmit={onSubmit}
            aria-label={common.detail.editLabel(title)}
            className="flex flex-col gap-4"
          >
            {problem && (
              <Alert status="danger" role="alert">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{problem.title}</Alert.Title>
                  <Alert.Description>{problem.detail}</Alert.Description>
                </Alert.Content>
              </Alert>
            )}
            {form}
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onPress={onCancel}
                isDisabled={pending}
              >
                {common.action.cancel}
              </Button>
              <Button
                size="sm"
                variant="primary"
                type="submit"
                isPending={pending}
              >
                <BusyMark on={pending} />
                {saveLabel}
              </Button>
            </div>
          </form>
        ) : (
          view
        )}
      </Card.Content>
    </Card>
  )
}

/** 보기 목록 — 이름 | 값. 이름 열은 그 목록의 가장 긴 이름 폭(최대 10rem — 넘으면 줄바꿈) · 가장 긴 이름 끝 → 값 16px(6차 고침 21 — 전: 이름 7rem 고정이라 짧은 이름은 값까지 100px 넘게 떨어짐). 긴 값은 어절 단위 줄바꿈(넘치면 아무 데서나) */
export function DetailList({
  items,
}: {
  items: { label: string; value: ReactNode }[]
}) {
  return (
    <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
      {items.map((it) => (
        <div key={it.label} className="contents">
          <dt className="text-muted">{it.label}</dt>
          <dd className="min-w-0 [overflow-wrap:anywhere] break-keep">
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
