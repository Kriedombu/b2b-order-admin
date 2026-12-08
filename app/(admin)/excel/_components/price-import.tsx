"use client"

// 공급가 올리기(1.10.0 · 요청서 1-①) — 양식 받기(전체 · 거래처 하나) → CSV 고르기 → 미리 보기(줄마다 거래처 · 품번 · 지금 → 바뀐 공급가 · 오류) → 반영 확인 창 → 알림.
// 엔진 화면 몫은 components/kit/csv-import.tsx. 파일은 바이트 그대로(엑셀 「CSV(쉼표로 분리)」 CP949도 서버가 읽는다)
import { useState } from "react"
import { Download } from "lucide-react"

import { DownloadLink } from "@/components/kit/button-link"
import { CsvImport } from "@/components/kit/csv-import"
import { DataTable, type Column } from "@/components/kit/data-table"
import { SearchSelectInput } from "@/components/kit/form-fields"
import { StatusBadge } from "@/components/kit/status-badge"
import { applyPriceImport, previewPriceImport } from "@/lib/api/client"
import type { PriceImportPreview } from "@/lib/api/types"
import {
  IMPORT_KIND_TONES,
  PRICE_CHANGES_MAX,
  PRICE_CSV_HEADERS,
  PRICE_IMPORT_KIND,
  PRICE_TOO_BIG,
  PRICE_UPLOAD_MAX_BYTES,
} from "@/lib/b2b"
import { excel } from "@/lib/copy/excel"
import { formatNumber, formatWon } from "@/lib/format"

/** 양식 거래처 「전체」 */
const ALL = "all"
type Row = PriceImportPreview["rows"][number] & { id: string }
const won = (v: number | null) =>
  v === null ? excel.prices.noPrice : formatWon(v)
const COLUMNS: Column<Row>[] = [
  {
    id: "line",
    label: excel.columns.line,
    numeric: true,
    className: "w-14",
    cell: (r) => r.line,
  },
  {
    id: "account",
    label: excel.columns.account,
    rowHeader: true,
    cell: (r) => (
      <span className="flex flex-col">
        <span className="[overflow-wrap:anywhere]">
          {r.companyName ?? excel.none}
        </span>
        <span className="text-xs text-muted tabular-nums">{r.bizNo}</span>
      </span>
    ),
  },
  {
    id: "sku",
    label: excel.columns.sku,
    cell: (r) => (
      <span className="flex flex-col">
        <span className="whitespace-nowrap tabular-nums">
          {r.sku || excel.none}
        </span>
        {r.productName && (
          <span className="text-xs [overflow-wrap:anywhere] text-muted">
            {r.productName}
          </span>
        )}
      </span>
    ),
  },
  {
    id: "kind",
    label: excel.columns.result,
    cell: (r) => (
      <StatusBadge status={PRICE_IMPORT_KIND[r.kind]} map={IMPORT_KIND_TONES} />
    ),
  },
  {
    id: "detail",
    label: excel.prices.columns.detail,
    cell: (r) =>
      r.errors.length ? (
        <ul className="flex flex-col gap-0.5 text-sm text-danger">
          {r.errors.map((e) => (
            <li key={e} className="[overflow-wrap:anywhere]">
              {e}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-sm tabular-nums">
          {r.kind === "same" ? (
            won(r.to)
          ) : (
            <>
              <span className="text-muted">{won(r.from)}</span> →{" "}
              {r.to === null ? excel.prices.removed : won(r.to)}
            </>
          )}
        </span>
      ),
  },
]

export function PriceImport({
  accounts,
  review,
}: {
  accounts: { id: string; label: string; bizNo: string }[]
  review: string | null
}) {
  const [account, setAccount] = useState(ALL)
  const href =
    account === ALL
      ? "/api/admin/excel/prices"
      : `/api/admin/excel/prices?accountId=${encodeURIComponent(account)}`
  return (
    <CsvImport
      id="price-import"
      title={excel.prices.title}
      description={excel.prices.description}
      steps={[
        <>{excel.prices.steps.template(PRICE_CSV_HEADERS.join(" · "))}</>,
        <>{excel.prices.steps.edit}</>,
        <>{excel.chooseStep}</>,
      ]}
      actions={
        <>
          <div className="w-60">
            <SearchSelectInput
              id="price-template-account"
              label={excel.prices.templateAccount.label}
              optional
              value={account}
              onChange={setAccount}
              options={[
                { id: ALL, label: excel.prices.templateAccount.all },
                ...accounts.map((a) => ({
                  id: a.id,
                  label: a.label,
                  help: a.bizNo,
                })),
              ]}
              placeholder={excel.prices.templateAccount.placeholder}
              emptyText={excel.prices.templateAccount.empty}
              // 지운 칸 = 「전체」(6차 #31 판단 — 양식 거래처를 고르지 않으면 전체 양식)
              emptyValue={ALL}
            />
          </div>
          <DownloadLink href={href}>
            <Download aria-hidden />
            {excel.prices.templateDownload}
          </DownloadLink>
        </>
      }
      previewTitle={excel.prices.previewTitle}
      help={excel.prices.help(
        PRICE_UPLOAD_MAX_BYTES / 1_048_576,
        formatNumber(PRICE_CHANGES_MAX)
      )}
      maxBytes={PRICE_UPLOAD_MAX_BYTES}
      tooBig={PRICE_TOO_BIG}
      preview={(file) => previewPriceImport(file, file.name, review)}
      summary={(p) =>
        excel.prices.summary(
          formatNumber(p.counts.change),
          formatNumber(p.counts.same),
          formatNumber(p.counts.error),
          formatNumber(p.accounts)
        )
      }
      blocked={(p) =>
        p.counts.error > 0
          ? {
              text: excel.prices.blocked(formatNumber(p.counts.error)),
              error: true,
            }
          : p.counts.change === 0
            ? {
                text: excel.prices.nothing(formatNumber(p.counts.same)),
                error: false,
              }
            : null
      }
      table={(p) =>
        // 표는 바뀜 · 오류 줄만(그대로인 줄은 요약의 「변경 없음」 수만 — 백엔드와 같다)
        p.rows.length === 0 ? null : (
          <DataTable
            label={excel.prices.previewTitle}
            columns={COLUMNS}
            rows={[...p.rows]
              .sort(
                (a, b) =>
                  Number(b.kind === "error") - Number(a.kind === "error") ||
                  a.line - b.line
              )
              .map((r) => ({ ...r, id: String(r.line) }))}
            loading={false}
          />
        )
      }
      confirm={(p) => ({
        title: excel.prices.confirm.title,
        body: excel.prices.confirm.body(
          formatNumber(p.accounts),
          formatNumber(p.counts.change)
        ),
      })}
      apply={applyPriceImport}
      done={(r) =>
        excel.prices.done(formatNumber(r.accounts), formatNumber(r.changed))
      }
    />
  )
}
