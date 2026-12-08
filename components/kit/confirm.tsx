"use client"

// 확인 창 — S4b 1(Ant Design Modal 꼴 · 흰 판 400 · 모서리 8). 제목은 질문 · 본문은 결과 설명 · 확인 단추는 동사(「삭제」) · 기본 선택 없음.
// Esc · 취소로 닫히고 닫히면 초점이 연 단추로 돌아온다. HeroUI 3.2.6 AlertDialog는 Esc 닫기가 꺼져 있어 켠다.
// 두 가지로 연다:
//   ① trigger(단추)를 넣으면 그 단추가 연다
//   ② isOpen · onOpenChange로 바깥이 연다 — 메뉴 항목 · 링크 · 폼 흐름(떠날지 묻기)처럼 트리거 단추가 없을 때.
//      메뉴 항목에서 열 때는 afterMenusClose(() => setOpen(true))로 메뉴가 다 닫힌 뒤에 연다(메뉴와 창이 겹쳐 초점이 꼬이지 않게).
//      바깥 제어로 열면 초점을 돌려줄 단추를 react-aria가 모르므로, 닫힌 뒤 연 자리(opener)에 초점을 직접 준다
//   처리 단추의 isPending은 react-aria가 알림 영역(live announcer)에 role=img + aria-labelledby(그 단추 id)로 알린다(7초 남음).
//      창이 닫혀 단추가 없어지면 이름 없는 role=img가 남아 axe role-img-alt — 창 내용이 사라질 때(언마운트) 알림 영역의 assertive 줄을 비운다(ClearAnnouncer · 1.10.0 후속 A4)
import { BusyMark } from "@/components/kit/busy-mark"
import { useEffect, useState, type ReactNode } from "react"
import { AlertDialog, Button } from "@heroui/react"
// react-aria-components Button(HeroUI 3.2.6 → react-aria 3.52.1)이 쓰는 같은 알림 영역 모듈(공개 하위 경로 react-aria/* — 판을 올리면 typecheck가 잡는다)
import { clearAnnouncer } from "react-aria/private/live-announcer/LiveAnnouncer"
import { common } from "@/lib/copy/common"

/** 창 내용이 사라질 때 react-aria 알림 영역의 assertive 줄을 비운다 — 닫힌 창의 단추를 가리키던 「진행 중」 알림(이름 없는 role=img)이 남지 않게 */
function ClearAnnouncer() {
  useEffect(() => () => clearAnnouncer("assertive"), [])
  return null
}

export function ConfirmDanger({
  trigger,
  isOpen,
  onOpenChange,
  title,
  body,
  action,
  cancel = common.action.close,
  tone = "danger",
  onConfirm,
  busyNote,
  onAbort,
  abortLabel = common.action.abort,
}: {
  trigger?: ReactNode
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  body: ReactNode
  /** 확인 단추 — 동사(「삭제」 · 「나가기」) */
  action: string
  /** 닫는 단추 글(기본 「닫기」 — 「취소」는 옆의 주문 「취소 완료」 단추와 헷갈렸다(W8 개선 왕복-03) · 「계속 작성」) */
  cancel?: string
  /** 확인 단추 색 — 되돌릴 수 없는 일은 danger(기본), 아니면 primary */
  tone?: "danger" | "primary"
  /** 확인을 눌렀을 때. 끝나면 창이 닫힌다(던지면 열린 채 — 이유는 쓰는 쪽이 body로 보인다) */
  onConfirm: () => Promise<void> | void
  /** 확인 일을 하는 동안 본문 아래 진행 글(role=status — W8 운영-19 「주문 CSV를 만드는 중입니다」) */
  busyNote?: ReactNode
  /** 있으면 일하는 동안 닫는 단추가 「abortLabel」로 바뀌어 눌린다 — 쓰는 쪽이 요청을 끊고 onConfirm이 끝나면 창이 닫힌다(W8 운영-19) */
  onAbort?: () => void
  abortLabel?: string
}) {
  const [busy, setBusy] = useState(false)
  // 제어 props는 줄 때만 — isOpen={undefined}를 넘기면 제어 모드로 읽힐 수 있다
  return (
    <AlertDialog {...(isOpen !== undefined ? { isOpen, onOpenChange } : {})}>
      {trigger}
      <AlertDialog.Backdrop
        isDismissable={false}
        isKeyboardDismissDisabled={false}
      >
        <AlertDialog.Container placement="center">
          <AlertDialog.Dialog className="w-[400px] max-w-full rounded-(--radius) px-6 py-5">
            {({ close }) => (
              <>
                <ClearAnnouncer />
                <AlertDialog.CloseTrigger
                  aria-label={common.action.closeDialog}
                  className="end-3 top-3 size-8 rounded-[4px] bg-transparent hover:bg-default"
                />
                <AlertDialog.Header>
                  <AlertDialog.Heading className="pe-8 text-base font-semibold">
                    {title}
                  </AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body className="text-sm leading-6 text-foreground">
                  {body}
                  {busyNote && (
                    <p role="status" className="mt-3 text-muted">
                      {busy ? busyNote : ""}
                    </p>
                  )}
                </AlertDialog.Body>
                <AlertDialog.Footer className="gap-2">
                  {busy && onAbort ? (
                    <Button size="sm" variant="outline" onPress={onAbort}>
                      {abortLabel}
                    </Button>
                  ) : (
                    <Button
                      slot="close"
                      size="sm"
                      variant="outline"
                      isDisabled={busy}
                    >
                      {cancel}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={tone}
                    isPending={busy}
                    onPress={async () => {
                      if (busy) return
                      setBusy(true)
                      try {
                        await onConfirm()
                        close()
                      } catch {
                        // 열린 채 둔다 — 쓰는 쪽이 이유를 창 본문(body)에 보인다(삭제 거절 409 등).
                        // 던진 것을 삼켜 처리되지 않은 promise 오류가 콘솔에 남지 않게
                      } finally {
                        setBusy(false)
                      }
                    }}
                  >
                    <BusyMark on={busy} />
                    {action}
                  </Button>
                </AlertDialog.Footer>
              </>
            )}
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

/** 열린 메뉴(role=menu)가 다 닫힌 뒤에 fn — 몇 프레임 기다린다(20프레임 넘으면 그냥 연다). 돌려준 함수로 취소 */
export function afterMenusClose(fn: () => void): () => void {
  let tries = 0
  let raf = requestAnimationFrame(function tick() {
    if (!document.querySelector('[role="menu"]') || tries++ > 20) fn()
    else raf = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(raf)
}

/** 확인 창이 다 닫힌 뒤 연 자리(opener)로 초점 — 창이 닫히며 react-aria가 초점을 되돌리는 동작에 밀리지 않게, 열린 창(알림 제외)이 없어질 때까지
 *  기다렸다가 주고 다음 프레임에 한 번 더 본다. opener가 사라졌으면 본문(#main)으로(견본 목록의 실측과 같은 까닭) */
export function refocusAfterDialog(opener: HTMLElement | null): void {
  let tries = 0
  const target = () =>
    opener?.isConnected ? opener : document.getElementById("main")
  requestAnimationFrame(function tick() {
    const open = document.querySelector(
      '[role="alertdialog"]:not(.toast-region *)'
    )
    if (open && tries++ < 60) {
      requestAnimationFrame(tick)
      return
    }
    target()?.focus()
    requestAnimationFrame(() => {
      const el = target()
      if (el && document.activeElement !== el && tries++ < 64) el.focus()
    })
  })
}
