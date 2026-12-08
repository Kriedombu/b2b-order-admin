"use client"

// 오류 쪽 · 결과 자리의 행동 단추 — 「뒤로」(윤곽) · 「다시 시도」(채움)
import { BusyMark } from "@/components/kit/busy-mark"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@heroui/react"
import { RotateCw } from "lucide-react"

import { BTN_H } from "./button-link"
import { common } from "@/lib/copy/common"

/** 「뒤로」 — 히스토리가 있으면 뒤로, 없으면(새 탭으로 바로 들어온 경우) home으로 */
export function BackButton({ home = "/" }: { home?: string }) {
  const router = useRouter()
  return (
    <Button
      variant="outline"
      className={BTN_H}
      onPress={() => (history.length > 1 ? router.back() : router.push(home))}
    >
      {common.action.back}
    </Button>
  )
}

/** 「다시 시도」 — refresh: 서버 컴포넌트만 다시(router.refresh) · reload: 쪽 전체 새로고침 · onRetry: 직접(오류 경계의 retry).
 *  누르면 isPending(두 번 누름 막기) — refresh는 끝을 알 수 없어 잠시 뒤 풀어 준다 */
export function RetryButton({
  action = "reload",
  onRetry,
}: {
  action?: "reload" | "refresh"
  onRetry?: () => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <Button
      variant="primary"
      className={BTN_H}
      isPending={busy}
      onPress={() => {
        setBusy(true)
        if (onRetry) onRetry()
        else if (action === "refresh") router.refresh()
        else location.reload()
        setTimeout(() => setBusy(false), 1200)
      }}
    >
      {busy ? <BusyMark on /> : <RotateCw aria-hidden />}
      {common.action.retry}
    </Button>
  )
}
