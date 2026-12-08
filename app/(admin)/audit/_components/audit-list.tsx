"use client"

// 감사 기록 목록(브라우저 쪽) — 카드 안 툴바(행위자 · 행동 · 기간) → 걸린 조건 칩 + 결과 수 → 표 → 쪽 넘김. 정렬은 늘 최근 것부터(고르지 않는다).
// 조건은 전부 주소 쿼리 = API 쿼리(useListNav). 기간은 고르기(오늘 · 최근 7일 · 최근 30일) → from · to(lib/period.ts).
// 대상이 관리자면 그 상세로 가는 링크(다른 대상은 이름 · 번호만 — 업무 대상 링크는 필요할 때 더한다)
import { useState } from "react"
import Link from "next/link"
import { Button } from "@heroui/react"
import { Download, History, SearchX } from "lucide-react"

import {
  CellLink,
  DataTable,
  EmptyBlock,
  Truncate,
  type Column,
} from "@/components/kit/data-table"
import { FilterChips, type Cond } from "@/components/kit/filter-chips"
import { useListNav } from "@/components/kit/list-nav"
import { ListPagination } from "@/components/kit/pagination"
import { FilterPick, Toolbar } from "@/components/kit/toolbar"
import type { AuditAction, AuditEntry, AuditPage } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"
import { AUDIT_ACTION_LABEL, AUDIT_ACTION_OPTIONS } from "@/lib/platform"
import { PERIODS, periodRange } from "@/lib/period"

import { AuditExportDialog } from "./export-dialog"
import { audit } from "@/lib/copy/audit"
import { common } from "@/lib/copy/common"

export type EmptyKind = "first" | "none" | "page"

const COLUMNS: Column<AuditEntry>[] = [
  {
    id: "at",
    label: audit.field.at,
    rowHeader: true,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatDateTime(r.at)}
      </span>
    ),
  },
  {
    id: "actor",
    label: audit.field.actor,
    cell: (r) => (
      <span className="flex min-w-0 flex-col">
        <Truncate>{r.actor.name}</Truncate>
        <span className="truncate text-xs text-muted" title={r.actor.email}>
          {r.actor.email}
        </span>
      </span>
    ),
  },
  {
    id: "action",
    label: audit.field.action,
    cell: (r) => (
      <span className="whitespace-nowrap">{AUDIT_ACTION_LABEL[r.action]}</span>
    ),
  },
  {
    id: "target",
    label: audit.field.target,
    cell: (r) =>
      !r.target ? (
        <span className="text-muted">—</span>
      ) : (
        // 이름은 칸 왼쪽 · 「이 대상만 보기」는 칸 오른쪽 끝(줄마다 같은 자리 — 6차 고침 25)
        <span className="flex w-full min-w-0 items-center justify-between gap-2">
          {r.target.type === "admin" ? (
            <CellLink href={`/admins/${r.target.id}`}>
              {r.target.label}
            </CellLink>
          ) : (
            // 사람이 읽는 이름만 — 내부 id는 보이지 않는다(W8 개선 D17)
            <Truncate>{r.target.label}</Truncate>
          )}
          <TargetOnly target={r.target} />
        </span>
      ),
  },
  {
    id: "summary",
    label: audit.field.summary,
    // 행동 이름과 같은 글(「로그인」)은 되풀이하지 않는다
    cell: (r) =>
      r.summary === AUDIT_ACTION_LABEL[r.action] ? (
        <span className="text-muted">—</span>
      ) : (
        <Truncate className="max-w-[16rem]">{r.summary}</Truncate>
      ),
  },
]

/** 대상 칸의 「이 대상만 보기」 — 그 대상(종류:id)의 기록만 거른다(1.10.0 · R29 · 지금 다른 거르기는 그대로 · 6차 고침 25 글 · 자리) */
function TargetOnly({
  target: t,
}: {
  target: NonNullable<AuditEntry["target"]>
}) {
  const nav = useListNav()
  const key = `${t.type}:${t.id}`
  if (nav.params.get("target") === key) return null
  return (
    <Link
      prefetch={false}
      scroll={false}
      href={nav.hrefWith({ target: key })}
      aria-label={audit.targetOnly.label(t.label)}
      className="shrink-0 text-xs whitespace-nowrap text-link underline underline-offset-2 outline-none hover:decoration-link focus-visible:rounded-[2px] focus-visible:shadow-[0_0_0_2px_var(--focus)]"
    >
      {audit.targetOnly.text}
    </Link>
  )
}

export function AuditList({
  data,
  query,
  period,
  actors,
  conds,
  fake,
  emptyKind,
  loading,
}: {
  data: AuditPage
  query: {
    actor?: string
    action?: AuditAction
    target?: string
    from?: string
    to?: string
  }
  /** 주소의 from · to가 고르기 기간이면 그 id */
  period?: string
  /** 행위자 보기 — 이메일 → 이름 */
  actors: { id: string; label: string }[]
  conds: Cond[]
  fake: boolean
  emptyKind?: EmptyKind
  loading: boolean
}) {
  const nav = useListNav()
  const [exporting, setExporting] = useState(false)
  const clear = (keys: string[]) =>
    fake
      ? nav.go({
          state: null,
          actor: null,
          action: null,
          target: null,
          from: null,
          to: null,
        })
      : nav.go(
          Object.fromEntries(
            keys.flatMap((k) => k.split(",")).map((k) => [k, null])
          )
        )

  const empty =
    emptyKind === "first" ? (
      <EmptyBlock icon={History} title={audit.empty.first} />
    ) : emptyKind === "page" ? (
      <EmptyBlock
        icon={SearchX}
        title={audit.empty.page}
        action={{ label: audit.empty.toFirstPage, href: nav.hrefWith({}) }}
      />
    ) : (
      <EmptyBlock
        icon={SearchX}
        title={audit.empty.none}
        action={{
          label: common.filter.reset,
          href: fake
            ? "/audit"
            : nav.hrefWith({
                actor: null,
                action: null,
                target: null,
                from: null,
                to: null,
              }),
        }}
      />
    )

  return (
    <>
      <Toolbar label={audit.toolbar}>
        <FilterPick
          label={audit.field.actor}
          value={query.actor}
          options={actors}
          onChange={(v) => nav.go({ actor: v })}
        />
        <FilterPick
          label={audit.field.action}
          value={query.action}
          options={AUDIT_ACTION_OPTIONS}
          onChange={(v) => nav.go({ action: v })}
        />
        <FilterPick
          label={audit.field.period}
          value={period}
          options={PERIODS}
          onChange={(v) =>
            nav.go(v ? periodRange(v) : { from: null, to: null })
          }
        />
        {/* 지금 거르기 그대로 내려받기(1.10.0 · R29 — 비밀번호 다시 확인) */}
        <Button
          variant="outline"
          size="sm"
          className="sm:ms-auto"
          onPress={() => setExporting(true)}
        >
          <Download aria-hidden className="size-4" />
          {audit.exportButton}
        </Button>
      </Toolbar>
      {exporting && (
        <AuditExportDialog
          filters={{
            actor: query.actor,
            action: query.action,
            target: query.target,
            from: query.from,
            to: query.to,
          }}
          summary={
            conds.length && !fake
              ? conds.map((c) => c.label).join(" · ")
              : audit.allRecords
          }
          onClose={() => setExporting(false)}
        />
      )}
      <FilterChips
        conds={conds}
        total={data.total}
        loading={loading}
        onRemove={clear}
        onClearAll={() => clear(["actor", "action", "target", "from", "to"])}
      />
      <div className="min-w-0">
        <DataTable
          label={audit.title}
          columns={COLUMNS}
          rows={data.items}
          loading={loading}
          empty={empty}
          minWidth={880}
        />
      </div>
      {!loading && data.total > 0 && (
        <ListPagination page={data.page} size={data.size} total={data.total} />
      )}
    </>
  )
}
