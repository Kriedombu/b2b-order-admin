"use client"

// 엑셀(브라우저 쪽) — 업로드 탭 셋(상품 · 공급가 · 주문 일괄 등록 — 1.10.0) + 다운로드 카드.
//  - 탭은 주소 ?tab=(prices · orders — 상품은 없음)에 남는다(새로 고쳐도 같은 탭 · 데이터 접근성). 고르지 않은 탭의 카드는 그리지 않는다(파일 칸이 한 화면에 하나)
//  - 공급가 · 주문 일괄 등록은 _components/price-import.tsx · order-import.tsx(가져오기 카드 components/kit/csv-import.tsx)
//  - 상품 올리기: ① 양식 받기(상품 내려받기와 같은 머리 줄) ② CSV 파일 고르기 → 미리 보기(줄마다 새로 · 바뀜(무엇이) · 그대로 · 오류(사유))
//    ③ 오류 줄이 하나라도 있으면 반영하지 않는다(MA27 — 단추를 막고 이유를 보인다) · 없으면 「반영」 확인 창(새로 n · 고침 m) → 반영 → 알림
//    미리 보기 뒤 상품이 바뀌었거나 10분이 지나면 409 — 다시 올리라고 안내하고 미리 보기를 비운다
//    반영이 되면 router.refresh() — 다른 쪽(상품 상세 · 목록)의 클라이언트 캐시가 반영 앞 페이로드를 브라우저 뒤로 · 앞으로에 다시 쓰지 않게(W1-5 · 사진 카드와 같은 꼴)
//  - 내려받기: 상품 전체(거르기는 상품 목록의 「CSV 내려받기」) · 주문 전체(개인정보 — 최고 관리자만 · 비밀번호 다시 확인)
import { useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { Button, Card, Tabs } from "@heroui/react"
import { Download, FileUp } from "lucide-react"

import { BTN_H, DownloadLink } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { DataTable, type Column } from "@/components/kit/data-table"
import { PageHead } from "@/components/kit/page-head"
import { StatusBadge } from "@/components/kit/status-badge"
import { toast } from "@/components/kit/toaster"
import {
  applyProductUpload,
  newIdempotencyKey,
  previewProductUpload,
} from "@/lib/api/client"
import type { ProductUploadPreview, Problem } from "@/lib/api/types"
import { PRODUCT_CSV_HEADERS, UPLOAD_MAX_BYTES } from "@/lib/b2b"
import { excel } from "@/lib/copy/excel"
import { formatNumber } from "@/lib/format"

import { OrderExportDialog } from "../../orders/_components/export-dialog"
import { OrderImport } from "./order-import"
import { PriceImport } from "./price-import"
import type { ExcelTab } from "./tabs"

/** 붙은 뒤인가(useSyncExternalStore — 서버 · 수화 중 false · 붙은 뒤 true) */
const noSubscribe = () => () => {}

type Row = ProductUploadPreview["rows"][number] & { id: string }
const KIND = excel.products.kind
const TONES = {
  [KIND.new]: { color: "accent" as const, icon: FileUp },
  [KIND.update]: { color: "warning" as const, icon: FileUp },
  [KIND.same]: { color: "default" as const, icon: FileUp },
  [KIND.error]: { color: "danger" as const, icon: FileUp },
}
const COLUMNS: Column<Row>[] = [
  {
    id: "line",
    label: excel.columns.line,
    numeric: true,
    className: "w-14",
    cell: (r) => r.line,
  },
  {
    id: "sku",
    label: excel.columns.sku,
    rowHeader: true,
    cell: (r) => (
      <span className="whitespace-nowrap tabular-nums">{r.sku}</span>
    ),
  },
  {
    id: "kind",
    label: excel.columns.result,
    cell: (r) => <StatusBadge status={KIND[r.kind]} map={TONES} />,
  },
  {
    id: "detail",
    label: excel.products.columns.detail,
    cell: (r) =>
      r.errors.length ? (
        <ul className="flex flex-col gap-0.5 text-sm text-danger">
          {r.errors.map((e) => (
            <li key={e} className="[overflow-wrap:anywhere]">
              {e}
            </li>
          ))}
        </ul>
      ) : r.changes.length ? (
        <ul className="flex flex-col gap-0.5 text-sm">
          {r.changes.map((c) => (
            <li key={c.label} className="[overflow-wrap:anywhere]">
              {c.label} <span className="text-muted">{c.from}</span> → {c.to}
            </li>
          ))}
        </ul>
      ) : r.kind === "new" ? (
        <span className="text-sm text-muted">{excel.products.detailNew}</span>
      ) : (
        <span className="text-sm text-muted">{excel.products.detailSame}</span>
      ),
  },
]

export function ExcelView({
  canExportOrders,
  review,
  tab: initialTab,
  accounts,
}: {
  canExportOrders: boolean
  review: string | null
  tab: ExcelTab
  /** 공급가 양식 거래처 고르기의 보기(승인 · 정지 거래처) */
  accounts: { id: string; label: string; bizNo: string }[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<ExcelTab>(initialTab)
  // 탭 표시는 붙은 뒤에만 그린다(6차 ④ — 실측: ?tab=prices로 바로 들어오면 react-aria SharedElement가 첫 탭 자리에서 옮겨 오다 멈춰(translate -322px)
  // 「상품」 글을 가리고 누르지 못하게 했다 · 옛 코드 57c3a46도 같음). 붙은 뒤 처음 그리면 앞 자리가 없어 고른 탭에 바로 선다 — 탭을 바꿀 때 옮겨 가는 움직임은 그대로
  const ready = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  )
  const pickTab = (k: ExcelTab) => {
    setTab(k)
    // 서버를 다시 부르지 않고 주소만(Next App Router는 history.replaceState를 따라간다)
    const u = new URL(window.location.href)
    if (k === "products") u.searchParams.delete("tab")
    else u.searchParams.set("tab", k)
    window.history.replaceState(null, "", u)
  }
  const input = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<ProductUploadPreview | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)
  const [applying, setApplying] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const choose = async (file: File | undefined) => {
    setPreview(null)
    setFileError(null)
    setProblem(null)
    if (!file) return
    setFileName(file.name)
    if (!/\.csv$/i.test(file.name)) {
      setFileError(excel.products.fileErrors.notCsv)
      return
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      setFileError(excel.products.fileErrors.tooBig)
      return
    }
    // UTF-8로 읽히지 않으면 보내지 않고 인코딩을 말한다(W8 운영-09 — 한국어 Windows 엑셀의 「CSV(쉼표로 분리)」는 CP949로 저장해 머리 줄이 깨졌다)
    let text: string
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer()
      )
    } catch {
      setFileError(excel.products.fileErrors.notUtf8)
      return
    }
    setPending(true)
    const r = await previewProductUpload(text, file.name, review)
    setPending(false)
    if (r.ok) {
      setPreview(r.data)
      return
    }
    const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
    if (fe) setFileError(fe.message)
    else setProblem(r.problem)
  }
  const reset = () => {
    setPreview(null)
    setFileName(null)
    if (input.current) input.current.value = ""
  }

  const c = preview?.counts
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={excel.title} description={excel.description} />

      <Tabs
        selectedKey={tab}
        onSelectionChange={(k) => pickTab(String(k) as ExcelTab)}
        className="flex flex-col gap-4"
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label={excel.tabs.label}>
            <Tabs.Tab id="products">
              {excel.tabs.products}
              {ready && <Tabs.Indicator />}
            </Tabs.Tab>
            <Tabs.Tab id="prices">
              {excel.tabs.prices}
              {ready && <Tabs.Indicator />}
            </Tabs.Tab>
            <Tabs.Tab id="orders">
              {excel.orders.title}
              {ready && <Tabs.Indicator />}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="prices">
          <PriceImport accounts={accounts} review={review} />
        </Tabs.Panel>
        <Tabs.Panel id="orders">
          <OrderImport review={review} />
        </Tabs.Panel>
        <Tabs.Panel id="products" className="flex flex-col gap-6">
          <Card role="region" aria-labelledby="up-h" className="gap-4">
            <Card.Header>
              <Card.Title id="up-h">{excel.products.title}</Card.Title>
              <Card.Description>
                {excel.products.cardDescription}
              </Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-4">
              <ol className="flex list-decimal flex-col gap-1 ps-5 text-sm">
                <li>
                  {excel.products.steps.template(
                    PRODUCT_CSV_HEADERS.join(" · ")
                  )}
                </li>
                <li>{excel.products.steps.edit}</li>
                <li>{excel.products.steps.choose}</li>
              </ol>
              <div className="flex flex-wrap items-center gap-3">
                <DownloadLink href="/api/admin/excel/products">
                  <Download aria-hidden />
                  {excel.products.templateDownload}
                </DownloadLink>
                {/* 브라우저 기본 파일 칸은 영어 문구(Choose File)라 숨기고 한국어 단추로 연다 */}
                <input
                  ref={input}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => void choose(e.target.files?.[0])}
                />
                <Button
                  className={BTN_H}
                  onPress={() => input.current?.click()}
                  isDisabled={pending || applying}
                  aria-describedby="up-file-help"
                >
                  <FileUp aria-hidden />
                  {excel.products.chooseFile}
                </Button>
                <span id="up-file-help" className="text-sm text-muted">
                  {fileName
                    ? excel.products.selectedFile(fileName)
                    : excel.products.noFile}
                  {excel.products.fileLimits}
                </span>
              </div>
              {pending && (
                <p role="status" className="text-sm text-muted">
                  {excel.products.reading(fileName ?? "")}
                </p>
              )}
              {fileError && (
                <p role="alert" className="text-sm font-medium text-danger">
                  {fileName}: {fileError}
                </p>
              )}
              {problem && (
                <p role="alert" className="text-sm text-danger">
                  <strong className="font-semibold">{problem.title}</strong> —{" "}
                  {problem.detail}
                </p>
              )}
            </Card.Content>
          </Card>

          {preview && c && (
            <Card role="region" aria-labelledby="pv-h" className="gap-4">
              <Card.Header className="flex-row flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Card.Title id="pv-h">
                    {excel.products.previewTitle(fileName ?? "")}
                  </Card.Title>
                  <Card.Description>
                    <span role="status">
                      {excel.products.counts(
                        formatNumber(c.new),
                        formatNumber(c.update),
                        formatNumber(c.same),
                        formatNumber(c.error)
                      )}
                    </span>
                  </Card.Description>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onPress={reset}>
                    {excel.products.clear}
                  </Button>
                  <Button
                    size="sm"
                    isDisabled={c.error > 0 || c.new + c.update === 0}
                    onPress={() => setApplying(true)}
                  >
                    {excel.apply}
                  </Button>
                </div>
              </Card.Header>
              {c.error > 0 ? (
                <p className="rounded-(--radius) bg-danger-soft px-3 py-2 text-sm font-medium text-danger-soft-foreground">
                  {excel.products.blocked(formatNumber(c.error))}
                </p>
              ) : c.new + c.update === 0 ? (
                <p className="text-sm text-muted">{excel.products.nothing}</p>
              ) : null}
              <div className="min-w-0">
                <DataTable
                  label={excel.products.previewLabel}
                  columns={COLUMNS}
                  rows={[...preview.rows]
                    .sort(
                      (a, b) =>
                        Number(b.kind === "error") -
                          Number(a.kind === "error") || a.line - b.line
                    )
                    .map((r) => ({ ...r, id: String(r.line) }))}
                  loading={false}
                />
              </div>
            </Card>
          )}
        </Tabs.Panel>
      </Tabs>

      <Card role="region" aria-labelledby="down-h">
        <Card.Header>
          <Card.Title id="down-h">{excel.download.title}</Card.Title>
          <Card.Description>{excel.download.description}</Card.Description>
        </Card.Header>
        <Card.Content>
          <div className="flex flex-row flex-wrap items-center gap-3">
            <DownloadLink href="/api/admin/excel/products">
              <Download aria-hidden />
              {excel.download.products}
            </DownloadLink>
            <DownloadLink href="/api/admin/excel/prices">
              <Download aria-hidden />
              {excel.download.prices}
            </DownloadLink>
            {canExportOrders ? (
              <Button
                variant="outline"
                className={BTN_H}
                onPress={() => setExportOpen(true)}
              >
                <Download aria-hidden />
                {excel.download.orders}
              </Button>
            ) : (
              <span className="text-sm text-muted">
                {excel.download.ordersNotAllowed}
              </span>
            )}
          </div>
        </Card.Content>
      </Card>

      {applying && preview && c && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && setApplying(false)}
          title={excel.products.confirm.title}
          body={excel.products.confirm.body(
            formatNumber(c.new),
            formatNumber(c.update)
          )}
          action={excel.apply}
          tone="primary"
          onConfirm={async () => {
            setProblem(null)
            const r = await applyProductUpload(
              preview.token,
              newIdempotencyKey()
            )
            if (!r.ok) {
              setProblem(r.problem)
              // 미리 보기가 더는 맞지 않을 때만 지운다(409 UPLOAD_STALE · UPLOAD_HAS_ERRORS · 400 토큰) — 끊김 · 5xx · 429는 그대로 두고 「반영」을 다시 누르게(W8 N05)
              if (r.problem.status === 409 || r.problem.status === 400) reset()
              return
            }
            toast.success(
              excel.products.done(
                formatNumber(r.data.created),
                formatNumber(r.data.updated)
              )
            )
            reset()
            router.refresh()
          }}
        />
      )}
      {exportOpen && (
        <OrderExportDialog
          filters={{}}
          summary={excel.download.ordersSummary}
          onClose={() => setExportOpen(false)}
        />
      )}
    </div>
  )
}
