"use client"

// 렌더 오류 → 500 틀(셸 밖 — 루트 경계라 (admin) 레이아웃까지 바꿔 그린다).
// 「다시 시도」는 Next 16의 retry()(경계 안을 다시 불러 그린다 — 문서 error.md: reset보다 retry를 권한다)
import { useEffect } from "react"

import { ButtonLink } from "@/components/kit/button-link"
import { ErrorFrame } from "@/components/kit/error-frame"
import { RetryButton } from "@/components/kit/nav-buttons"
import { common } from "@/lib/copy/common"

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <ErrorFrame
      code="500"
      actions={
        <>
          <ButtonLink href="/" tone="outline">
            {common.action.home}
          </ButtonLink>
          <RetryButton onRetry={retry} />
        </>
      }
    />
  )
}
