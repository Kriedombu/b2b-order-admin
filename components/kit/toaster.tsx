"use client"

// 알림 — S4b 1(Ant Design Message 꼴 · 위 가운데 알약 · 한 줄이면 높이 40) + 사용자 판정: 성공은 3초 뒤 사라짐 · 모든 알림에 닫기 단추 · 오류는 닫을 때까지 남는다(기준 ④ · WCAG 2.2.1).
// 긴 이유(problem.detail)는 들어가지 않는다 — 긴 이유는 쪽 안 Alert로, 알림에는 짧은 제목만.
// 6차 #11: 알약은 최소 40 · 글 위아래 여백 10(글 칸 py-2.5)으로 — 전: 높이 40 고정이라 줄바꿈한 글(폭 360에서 「Q… 견적서를 재발송했습니다 — 82,500원」 두 줄)이
//   위아래 여백 0 · 375 폭 세 줄이면 알약 밖으로 10 넘침(세 엔진 같은 값 실측 2026-11-15). 줄이 늘면 알약이 같이 자란다(어절 단위 줄바꿈)
// 루트 레이아웃(app/layout.tsx)에 <Toaster /> 하나. 부르는 쪽은 toast.success("저장했습니다") · toast.error("저장하지 못했습니다")
// 6차 ④ 4(웹 components/kit/toaster.tsx · notify.ts 동작):
//  - 성공 알림의 시계는 알림 위쪽 남은 시간 막대 하나(data-slot=toast-timer) — 막대 애니메이션이 끝나면 닫는다. HeroUI 큐 시계는 끈다(timeout 0)
//    까닭(실측 2026-11-14): HeroUI는 초점이 알림 안에 있는 동안 모든 알림 시계를 멈춘다 — 알림을 마우스로 누르면 초점이 남아 6초가 지나도 닫히지 않았다
//  - 멈춤은 CSS(app/globals.css 「알림 남은 시간 막대」): 마우스가 알림 위(hover 되는 기기) · 키보드 초점이 알림 안 · 창이 숨음 — 떼면 남은 시간부터
//  - 마우스 · 터치로 누른 뒤 알림 안에 남은 초점은 푼다(키보드로 들어온 초점은 그대로 — 멈춤이 필요한 사람)
//  - 움직임 줄이기면 막대는 줄지 않고 시간만 흐른다 · 오류 알림은 막대 없이 닫을 때까지
import { useEffect } from "react"
import { Toast, ToastQueue } from "@heroui/react"
import { CircleCheck, CircleX } from "lucide-react"
import { common } from "@/lib/copy/common"

type Kind = "success" | "danger"
/** ms — 남은 시간 막대 길이(성공 3초 · 오류는 없음 = 닫을 때까지) */
type Content = { kind: Kind; title: string; ms?: number }

const queue = new ToastQueue<Content>({ maxVisibleToasts: 2 })
const SUCCESS_MS = 3000

export const toast = {
  success: (title: string) =>
    queue.add({ kind: "success", title, ms: SUCCESS_MS }, { timeout: 0 }),
  error: (title: string) =>
    queue.add({ kind: "danger", title }, { timeout: 0 }),
}

// 닫기 단추 28 — HeroUI 기본(좁은 폭 테두리 · 바탕)을 걷어 알약 안에 놓는다
const CLOSE =
  "pointer-events-auto opacity-100 size-7 rounded-[4px] border-0 bg-transparent text-muted sm:border-0 sm:bg-transparent hover:bg-default hover:text-foreground"

export function Toaster() {
  useEffect(() => {
    // 마우스 · 터치로 누른 뒤 알림 안에 남은 초점을 푼다(웹과 같은 꼴 — 크롬 터치는 pointerup 뒤에 초점이 들어오므로 click 뒤에도)
    const release = () =>
      setTimeout(() => {
        const a = document.activeElement
        if (a instanceof HTMLElement && a.closest(".toast-region")) a.blur()
      }, 0)
    // 키보드(Enter · Space)로 생긴 click은 detail 0 — 그 초점은 그대로 둔다
    const onClick = (e: MouseEvent) => {
      if (e.detail > 0) release()
    }
    const onVisibility = () =>
      document.documentElement.toggleAttribute(
        "data-page-hidden",
        document.visibilityState === "hidden"
      )
    document.addEventListener("pointerup", release)
    document.addEventListener("click", onClick)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      document.removeEventListener("pointerup", release)
      document.removeEventListener("click", onClick)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])
  return (
    <Toast.Provider<Content>
      queue={queue}
      placement="top"
      width={360}
      aria-label={common.toast.region}
      gap={8}
      isExpanded
    >
      {({ toast: t }) => (
        <Toast<Content>
          toast={t}
          placement="top"
          data-slot="toast"
          className="items-center justify-center bg-transparent p-0 shadow-none"
        >
          <div className="relative flex min-h-10 items-center gap-2 rounded-(--radius) bg-overlay ps-3 pe-1.5 shadow-[var(--overlay-shadow)]">
            {t.content.ms ? (
              <span aria-hidden className="toast-timer-track">
                <span
                  data-slot="toast-timer"
                  className="toast-timer"
                  style={
                    { "--toast-ms": `${t.content.ms}ms` } as React.CSSProperties
                  }
                  onAnimationEnd={() => queue.close(t.key)}
                />
              </span>
            ) : null}
            {t.content.kind === "success" ? (
              <CircleCheck
                aria-hidden
                className="size-4 fill-success text-background"
              />
            ) : (
              <CircleX
                aria-hidden
                className="size-4 fill-danger text-background"
              />
            )}
            <Toast.Content className="self-center py-2.5">
              <Toast.Title className="text-sm [overflow-wrap:anywhere] break-keep text-foreground">
                {t.content.title}
              </Toast.Title>
            </Toast.Content>
            <Toast.CloseButton
              aria-label={common.toast.close}
              className={`static ${CLOSE}`}
            />
          </div>
        </Toast>
      )}
    </Toast.Provider>
  )
}
