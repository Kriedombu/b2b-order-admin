"use client"

// 주문 목록 머리의 「CSV 내려받기」 — 누르면 비밀번호 다시 확인 창(export-dialog.tsx). 최고 관리자에게만 그린다(쪽이 역할을 보고 정함)
import { useState } from "react"
import { Button } from "@heroui/react"
import { Download } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import type { OrderExportRequest } from "@/lib/api/types"
import { orders } from "@/lib/copy/orders"

import { OrderExportDialog } from "./export-dialog"

export function OrderExportButton({
  filters,
  summary,
}: {
  filters: Omit<OrderExportRequest, "password">
  summary: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" className={BTN_H} onPress={() => setOpen(true)}>
        <Download aria-hidden />
        {orders.export.button}
      </Button>
      {open && (
        <OrderExportDialog
          filters={filters}
          summary={summary}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
