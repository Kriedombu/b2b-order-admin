"use client"

// 상품 CSV 다운로드 단추(M12 · MA13 — 지금 거르기 그대로) — 7차 #11:
//  - 누르면 알림 「상품 CSV를 다운로드합니다」(맨 링크라 끝난 때는 모른다 — 시작만 알린다 · 브라우저 다운로드 표시와 함께)
//  - 검색 칸을 골라 찾았을 때만(q · field ≠ 전체) 단추 바로 아래 안내 — 내려받기 계약에 검색 칸이 없어 파일은 모든 칸 기준(6차 G① 「안내만」) · 단추의 설명으로도 읽힌다
//  - 파일 이름은 서버가 정한다(1.13.0 · 다 — 「상품-[검색어-]YYYY-MM-DD-HHmmss.csv」)
import { useId } from "react"
import { Download } from "lucide-react"

import { DownloadLink } from "@/components/kit/button-link"
import { toast } from "@/components/kit/toaster"
import { products } from "@/lib/copy/products"

export function ProductsCsvLink({
  href,
  fieldNote,
}: {
  href: string
  /** 검색 칸을 골라 찾았다 — 안내를 보인다 */
  fieldNote: boolean
}) {
  const noteId = useId()
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <DownloadLink
        href={href}
        onStart={() => toast.success(products.list.csvStart)}
        describedBy={fieldNote ? noteId : undefined}
      >
        <Download aria-hidden />
        {products.list.csv}
      </DownloadLink>
      {fieldNote && (
        <span id={noteId} role="note" className="max-w-72 text-xs text-muted">
          {products.list.csvFieldNote}
        </span>
      )}
    </span>
  )
}
