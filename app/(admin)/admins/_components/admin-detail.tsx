"use client"

// 관리자 상세(브라우저 쪽) — 머리(← 목록 · 이름 · 상태 배지 · 이메일 · 번호 | 역할 바꾸기 · 비활성화/다시 활성화) → 두 열(계정 · 역할이 할 수 있는 일 | 최근 한 일).
//  - 역할 바꾸기: 메뉴에서 고르면 확인 창(무엇이 달라지는지) → PATCH /api/admin/staff/{id} { role } → 알림
//  - 비활성화: 확인 창(로그인이 바로 끊긴다) → PATCH { status: disabled } · 다시 활성화: 확인 창(주 색) → PATCH { status: active }
//  - 초대 메일 다시 보내기(1.3.0): 초대됨 계정만 · 확인 창(앞서 보낸 링크는 못 씀) → POST /api/admin/staff/{id}/invite → 알림
//  - 자기 계정이면 행동을 두지 않고 이유를 보인다(서버도 409 SELF_LOCKOUT으로 막는다 — 오류 예방은 화면이 먼저)
//  - 검토 도구(검토 모드에서만 — 쪽이 inviteLink를 넘김): 초대됨 계정에 「보낸 초대 링크 열기」(사람이 메일을 열지 않고 초대 수락을 해 보게)
//  - 실패(409 · 500 · 연결)는 창 안에 이유 + 다음 할 일(창은 열린 채) · 거절을 본 뒤 닫으면 화면을 새로 그린다(router.refresh)
import { useState } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { useRouter } from "next/navigation"
import { Alert, Button, Card, Dropdown } from "@heroui/react"
import { ChevronDown } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import { afterMenusClose, ConfirmDanger } from "@/components/kit/confirm"
import { DetailList } from "@/components/kit/detail-section"
import { PageHead } from "@/components/kit/page-head"
import { ActivityCard, AsidePanel } from "@/components/kit/side-panel"
import { toast } from "@/components/kit/toaster"
import { AdminStatusBadge, roleText } from "@/components/platform/admin-status"
import { newIdempotencyKey, resendInvite, updateAdmin } from "@/lib/api/client"
import { demoAware } from "@/lib/api/messages"
import type {
  AdminDetail,
  AdminPatch,
  AdminRole,
  AuditEntry,
  Problem,
} from "@/lib/api/types"
import { admins } from "@/lib/copy/admins"
import { formatDate, formatDateTime } from "@/lib/format"
import {
  AUDIT_ACTION_LABEL,
  INVITE_HOURS,
  ROLE_LABEL,
  ROLES,
} from "@/lib/platform"

const C = admins.detail

/** 최근 한 일 한 줄 — 「항목 고치기 — 상태를 「완료」로 바꿈 (A-1058)」. 행동 이름과 같은 내용(「로그인」)은 되풀이하지 않는다 */
const whatOf = (e: AuditEntry) => {
  const label = AUDIT_ACTION_LABEL[e.action]
  const body = e.summary === label ? label : `${label} — ${e.summary}`
  return e.target ? `${body} (${e.target.label})` : body
}

/** 역할이 할 수 있는 일 — 확인 창 · 「권한」 카드가 같은 글을 쓴다 */
const ROLE_NOTE: Record<AdminRole, string> = {
  super_admin: C.roleNote.superAdmin,
  operator: C.roleNote.operator,
}

type Pending =
  | { kind: "role"; role: AdminRole }
  | { kind: "disable" }
  | { kind: "enable" }
  | { kind: "resend" }

export function AdminDetailView({
  admin: initial,
  self,
  review,
  inviteLink,
}: {
  admin: AdminDetail
  /** 로그인한 사람 자신의 계정 */
  self: boolean
  review: string | null
  /** 검토 도구 — 마지막으로 보낸 초대 링크(검토 모드 · 초대됨 계정에만) */
  inviteLink?: string | null
}) {
  const router = useRouter()
  const [admin, setAdmin] = useState(initial)
  const [pending, setPending] = useState<Pending | null>(null)
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const disabled = admin.status === "disabled"

  const ask = (p: Pending) => {
    setRefusal(null)
    setPending(p)
  }
  const run = async () => {
    if (!pending) return
    if (pending.kind === "resend") {
      const r = await resendInvite(admin.id, newIdempotencyKey(), review)
      if (r.ok) {
        setAdmin(r.data)
        toast.success(C.toast.resent(admin.name))
        router.refresh()
        return
      }
      setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    const body: AdminPatch =
      pending.kind === "role"
        ? { role: pending.role }
        : { status: pending.kind === "disable" ? "disabled" : "active" }
    const r = await updateAdmin(admin.id, body, newIdempotencyKey(), review)
    if (r.ok) {
      setAdmin(r.data)
      toast.success(
        pending.kind === "role"
          ? C.toast.role(ROLE_LABEL[r.data.role])
          : pending.kind === "disable"
            ? C.toast.disabled
            : C.toast.enabled
      )
      router.refresh()
      return
    }
    // 데모 체험 관리자(1.14.0 DEMO_LOCKED)는 화면 문구로
    setRefusal(demoAware(r.problem))
    throw new Error(r.problem.code)
  }

  const reason = refusal && (
    <p role="alert" className="text-danger">
      <strong className="font-semibold">{refusal.title}</strong> —{" "}
      {refusal.detail}
    </p>
  )
  const dialog =
    pending?.kind === "role"
      ? {
          title: C.dialog.roleTitle(admin.name, ROLE_LABEL[pending.role]),
          body: reason ?? <>{C.dialog.roleBody(ROLE_NOTE[pending.role])}</>,
          action: C.dialog.roleAction,
          tone: "primary" as const,
        }
      : pending?.kind === "resend"
        ? {
            title: C.dialog.resendTitle(admin.name),
            body: reason ?? C.dialog.resendBody(admin.email, INVITE_HOURS),
            action: C.dialog.resendAction,
            tone: "primary" as const,
          }
        : pending?.kind === "disable"
          ? {
              title: C.dialog.disableTitle(admin.name),
              body: reason ?? C.dialog.disableBody,
              action: C.dialog.disableAction,
              tone: "danger" as const,
            }
          : {
              title: C.dialog.enableTitle(admin.name),
              body:
                reason ??
                (admin.lastLoginAt
                  ? C.dialog.enableBody
                  : C.dialog.enableBodyInvited),
              action: C.dialog.enableAction,
              tone: "primary" as const,
            }

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: "/admins", label: admins.back }}
        title={admin.name}
        badge={<AdminStatusBadge status={admin.status} />}
        meta={
          // 긴 이메일이 좁은 폭에서 머리를 넘지 않게(아무 데서나 줄바꿈)
          <span className="[overflow-wrap:anywhere]">{admin.email}</span>
        }
        actions={
          self ? undefined : (
            <>
              <Dropdown>
                <Dropdown.Trigger
                  isDisabled={disabled}
                  className={`${BTN_H} inline-flex items-center gap-1 rounded-(--radius) border border-border bg-background px-3 text-sm font-medium text-foreground outline-none hover:bg-default focus-visible:shadow-[0_0_0_2px_var(--focus)] disabled:opacity-50`}
                >
                  {C.actions.role}
                  <ChevronDown aria-hidden className="size-4 text-muted" />
                </Dropdown.Trigger>
                <Dropdown.Popover placement="bottom end" className="min-w-44">
                  <Dropdown.Menu
                    aria-label={C.actions.roleMenu}
                    selectionMode="single"
                    selectedKeys={[admin.role]}
                    onAction={(k) => {
                      const role = String(k) as AdminRole
                      if (role !== admin.role)
                        afterMenusClose(() => ask({ kind: "role", role }))
                    }}
                  >
                    {ROLES.map((r) => (
                      <Dropdown.Item key={r} id={r} textValue={ROLE_LABEL[r]}>
                        {ROLE_LABEL[r]}
                        <Dropdown.ItemIndicator />
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>
              {admin.status === "invited" && (
                <Button
                  variant="outline"
                  className={BTN_H}
                  onPress={() => ask({ kind: "resend" })}
                >
                  {C.actions.resend}
                </Button>
              )}
              {disabled ? (
                <Button
                  variant="outline"
                  className={BTN_H}
                  onPress={() => ask({ kind: "enable" })}
                >
                  {C.actions.enable}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  className={`${BTN_H} rounded-(--radius) px-3 text-sm font-medium text-danger hover:bg-danger-soft`}
                  onPress={() => ask({ kind: "disable" })}
                >
                  {C.actions.disable}
                </Button>
              )}
            </>
          )
        }
      />

      {self && (
        <Alert status="accent" className="max-w-3xl">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{C.self.title}</Alert.Title>
            <Alert.Description>
              {C.self.before}{" "}
              <Link className="underline" href="/me">
                {C.self.link}
                <NavPending />
              </Link>
              {C.self.after}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {inviteLink && (
        <p className="max-w-3xl rounded-[10px] border border-dashed border-border px-4 py-2 text-sm text-muted">
          {C.reviewTool.lead}{" "}
          <a
            href={inviteLink}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-accent underline underline-offset-4"
          >
            {C.reviewTool.link}
          </a>{" "}
          {C.reviewTool.after}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card role="region" aria-labelledby="admin-account">
            <Card.Header>
              <Card.Title id="admin-account">{C.account.title}</Card.Title>
              <Card.Description>{C.account.description}</Card.Description>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={[
                  { label: C.account.name, value: admin.name },
                  {
                    label: C.account.email,
                    value: (
                      <span className="[overflow-wrap:anywhere]">
                        {admin.email}
                      </span>
                    ),
                  },
                  { label: C.account.role, value: roleText(admin.role) },
                  {
                    label: C.account.status,
                    value: <AdminStatusBadge status={admin.status} />,
                  },
                  {
                    label: C.account.lastLoginAt,
                    value: admin.lastLoginAt ? (
                      <span className="tabular-nums">
                        {formatDateTime(admin.lastLoginAt)}
                      </span>
                    ) : (
                      <span className="text-muted">{C.account.never}</span>
                    ),
                  },
                  {
                    label: C.account.createdAt,
                    value: (
                      <span className="tabular-nums">
                        {formatDate(admin.createdAt)}
                      </span>
                    ),
                  },
                ]}
              />
            </Card.Content>
          </Card>
          <Card role="region" aria-labelledby="admin-role">
            <Card.Header>
              <Card.Title id="admin-role">{C.roles.title}</Card.Title>
              <Card.Description>{C.roles.description}</Card.Description>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={ROLES.map((r) => ({
                  label: ROLE_LABEL[r],
                  value: (
                    <span
                      className={
                        r === admin.role ? "font-medium" : "text-muted"
                      }
                    >
                      {ROLE_NOTE[r]}
                      {r === admin.role && C.roles.current}
                    </span>
                  ),
                }))}
              />
            </Card.Content>
          </Card>
        </div>
        <AsidePanel label={C.recent.label}>
          <ActivityCard
            title={C.recent.title}
            items={admin.recent.map((e) => ({
              who: e.actor.name,
              what: whatOf(e),
              when: e.at,
            }))}
          />
          <Link
            href={`/audit?actor=${encodeURIComponent(admin.email)}`}
            className="self-start text-sm font-medium text-accent underline-offset-4 outline-none hover:underline focus-visible:shadow-[0_0_0_2px_var(--focus)]"
          >
            {C.recent.all}
            <NavPending />
          </Link>
        </AsidePanel>
      </div>

      {pending && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => {
            if (!o) {
              // 거절(409 — 다른 곳에서 이미 바뀜 등)을 본 뒤 닫으면 지금 상태로 새로 그린다(주문 창과 같게 · W6 재검토 AR-05)
              if (refusal) router.refresh()
              setPending(null)
              setRefusal(null)
            }
          }}
          title={dialog.title}
          body={dialog.body}
          action={dialog.action}
          tone={dialog.tone}
          onConfirm={run}
        />
      )}
    </div>
  )
}
