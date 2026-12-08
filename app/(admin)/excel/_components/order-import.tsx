"use client"

// 주문 일괄 등록(1.10.0 · 요청서 3) — 양식(머리글 행만) → CSV 고르기 → 미리 보기(주문 묶음마다 거래처 · 품목 수 · 합계 · 오류 + 행마다 결과) → 반영 확인 창 → 알림(만든 주문 번호).
// 반영은 전부 또는 아무것도 · 무통장 · 입금 대기(결정 ⑤) · 거래처에 주문 메일(결정 ⑥ — 백엔드). 엔진 화면 몫은 components/kit/csv-import.tsx
import { Download } from "lucide-react"

import { DownloadLink } from "@/components/kit/button-link"
import { CsvImport } from "@/components/kit/csv-import"
import { DataTable, type Column } from "@/components/kit/data-table"
import { StatusBadge } from "@/components/kit/status-badge"
import { applyOrderImport, previewOrderImport } from "@/lib/api/client"
import type { OrderImportPreview } from "@/lib/api/types"
import {
  IMPORT_KIND_TONES,
  ORDER_IMPORT_CSV_HEADERS,
  ORDER_IMPORT_KIND,
} from "@/lib/b2b"
import { excel } from "@/lib/copy/excel"
import { toCsv } from "@/lib/csv"
import { fileStamp, formatNumber, formatWon } from "@/lib/format"

type Group = OrderImportPreview["orders"][number] & { id: string }
type Row = OrderImportPreview["rows"][number] & { id: string }
const Errors = ({ list }: { list: string[] }) => (
  <ul className="flex flex-col gap-0.5 text-sm text-danger">
    {list.map((e) => (
      <li key={e} className="[overflow-wrap:anywhere]">
        {e}
      </li>
    ))}
  </ul>
)
const GROUP_COLUMNS: Column<Group>[] = [
  {
    id: "group",
    label: excel.orders.columns.group,
    rowHeader: true,
    cell: (g) => <span className="[overflow-wrap:anywhere]">{g.group}</span>,
  },
  {
    id: "account",
    label: excel.columns.account,
    cell: (g) =>
      g.companyName ?? <span className="text-muted">{excel.none}</span>,
  },
  {
    id: "lines",
    label: excel.orders.columns.lines,
    numeric: true,
    cell: (g) => excel.orders.lineCount(formatNumber(g.lineCount)),
  },
  {
    id: "total",
    label: excel.orders.columns.total,
    numeric: true,
    cell: (g) =>
      g.total === null ? (
        <span className="text-muted">—</span>
      ) : (
        formatWon(g.total)
      ),
  },
  {
    id: "errors",
    label: excel.orders.columns.groupErrors,
    cell: (g) =>
      g.errors.length ? (
        <Errors list={g.errors} />
      ) : g.total === null ? (
        <span className="text-sm text-muted">
          {excel.orders.groupHasErrors}
        </span>
      ) : (
        <span className="text-sm text-muted">{excel.orders.groupOk}</span>
      ),
  },
]
const ROW_COLUMNS: Column<Row>[] = [
  {
    id: "line",
    label: excel.columns.line,
    numeric: true,
    className: "w-14",
    cell: (r) => r.line,
  },
  {
    id: "group",
    label: excel.orders.columns.group,
    rowHeader: true,
    cell: (r) => (
      <span className="[overflow-wrap:anywhere]">{r.group || excel.none}</span>
    ),
  },
  {
    id: "sku",
    label: excel.orders.columns.skuQty,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">
        {r.sku || excel.none} ·{" "}
        {r.quantity === null ? "—" : formatNumber(r.quantity)}
      </span>
    ),
  },
  {
    id: "kind",
    label: excel.columns.result,
    cell: (r) => (
      <StatusBadge status={ORDER_IMPORT_KIND[r.kind]} map={IMPORT_KIND_TONES} />
    ),
  },
  {
    id: "errors",
    label: excel.columns.errors,
    cell: (r) =>
      r.errors.length ? (
        <Errors list={r.errors} />
      ) : (
        <span className="text-sm text-muted">—</span>
      ),
  },
]

/** 양식 — 머리글 행만(6차 #33 — 예시 행을 지우지 않고 올리는 실수를 막는다 · 예시는 화면의 작성 예시 표로). 브라우저에서 만든다 · 엑셀이 한글을 읽게 BOM */
const TEMPLATE = `data:text/csv;charset=utf-8,${encodeURIComponent(
  toCsv([[...ORDER_IMPORT_CSV_HEADERS]])
)}`

/** 작성 예시 표(6차 #33) — 머리글 행 그대로 · 좁은 폭은 표 안에서 가로로 스크롤 */
function Example() {
  return (
    <div className="mt-2 overflow-x-auto rounded-(--radius) border border-border">
      <table className="w-max min-w-full text-xs">
        <caption className="px-2 py-1.5 text-start font-medium text-muted">
          {excel.orders.example.caption}
        </caption>
        <thead>
          <tr className="border-y border-border bg-default">
            {ORDER_IMPORT_CSV_HEADERS.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-2 py-1.5 text-start font-medium whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {excel.orders.example.rows.map((r, i) => (
            <tr key={i} className="border-b border-border last:border-b-0">
              {r.map((c, j) => (
                <td
                  key={j}
                  className="px-2 py-1.5 whitespace-nowrap tabular-nums"
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function OrderImport({ review }: { review: string | null }) {
  return (
    <CsvImport
      id="order-import"
      title={excel.orders.title}
      description={excel.orders.description}
      steps={[
        <>
          {excel.orders.steps.template(ORDER_IMPORT_CSV_HEADERS.join(" · "))}
        </>,
        <>
          {excel.orders.steps.edit}
          <Example />
        </>,
        <>{excel.chooseStep}</>,
      ]}
      actions={
        <DownloadLink
          href={TEMPLATE}
          fileName={() => excel.orders.templateFileName(fileStamp())}
        >
          <Download aria-hidden />
          {excel.orders.templateDownload}
        </DownloadLink>
      }
      previewTitle={excel.orders.previewTitle}
      help={excel.orders.help}
      preview={(file) => previewOrderImport(file, file.name, review)}
      summary={(p) =>
        excel.orders.summary(
          formatNumber(p.counts.orders),
          formatNumber(p.counts.lines),
          formatNumber(p.counts.error)
        )
      }
      blocked={(p) => {
        const groupErrors = p.orders.filter((o) => o.errors.length).length
        return p.counts.error > 0 || groupErrors > 0
          ? {
              text: excel.orders.blocked(
                [
                  p.counts.error > 0 &&
                    excel.orders.errorRows(formatNumber(p.counts.error)),
                  groupErrors > 0 &&
                    excel.orders.errorOrders(formatNumber(groupErrors)),
                ]
                  .filter(Boolean)
                  .join(" · ")
              ),
              error: true,
            }
          : p.counts.orders === 0
            ? { text: excel.orders.nothing, error: false }
            : null
      }}
      table={(p) => (
        <>
          <DataTable
            label={excel.orders.columns.group}
            columns={GROUP_COLUMNS}
            rows={[...p.orders]
              .sort(
                (a, b) => Number(b.total === null) - Number(a.total === null)
              )
              .map((g) => ({ ...g, id: g.group }))}
            loading={false}
          />
          <DataTable
            label={excel.orders.rowsLabel}
            columns={ROW_COLUMNS}
            rows={[...p.rows]
              .sort(
                (a, b) =>
                  Number(b.kind === "error") - Number(a.kind === "error") ||
                  a.line - b.line
              )
              .map((r) => ({ ...r, id: String(r.line) }))}
            loading={false}
          />
        </>
      )}
      confirm={(p) => ({
        title: excel.orders.confirm.title,
        body: excel.orders.confirm.body(
          formatNumber(p.counts.orders),
          formatNumber(p.counts.lines)
        ),
      })}
      apply={applyOrderImport}
      done={(r) =>
        r.created
          ? excel.orders.done(
              formatNumber(r.created),
              r.orders[0].number,
              r.created > 1 ? ` ~ ${r.orders[r.created - 1].number}` : ""
            )
          : excel.orders.noneCreated
      }
    />
  )
}
