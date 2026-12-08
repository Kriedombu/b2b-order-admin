// 관리자 상태 · 역할 표시 — 상태 배지(활성 초록 · 초대됨 파랑 · 비활성 회색 + 아이콘)와 역할 글. 서버 · 브라우저 둘 다 쓴다
import { CircleCheck, CircleSlash, MailPlus } from "lucide-react"

import { StatusBadge, type StatusTone } from "@/components/kit/status-badge"
import type { AdminRole, AdminStatus } from "@/lib/api/types"
import { ADMIN_STATUS_LABEL, ROLE_LABEL } from "@/lib/platform"

const TONES: Record<string, StatusTone> = {
  [ADMIN_STATUS_LABEL.active]: { color: "success", icon: CircleCheck },
  [ADMIN_STATUS_LABEL.invited]: { color: "accent", icon: MailPlus },
  [ADMIN_STATUS_LABEL.disabled]: { color: "default", icon: CircleSlash },
}

export function AdminStatusBadge({
  status,
  className,
}: {
  status: AdminStatus
  className?: string
}) {
  return (
    <StatusBadge
      status={ADMIN_STATUS_LABEL[status]}
      map={TONES}
      className={className}
    />
  )
}

export const roleText = (r: AdminRole) => ROLE_LABEL[r]
