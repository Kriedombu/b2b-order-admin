"use client"

// CSV 가져오기 카드(도메인 없음 — 1.10.0 가져오기 엔진의 화면 몫 · 상품 올리기 카드의 꼴) — 파일 고르기 → 미리 보기(줄 오류) → 반영 확인 창 → 알림.
//  - 파일은 바이트 그대로 보낸다(인코딩은 서버가 판별 — UTF-8 먼저 · 깨지면 CP949). 화면은 확장자(.csv) · 크기(기본 1MB — 카드마다 maxBytes · tooBig로 바꾼다 · 6차 고침 12 공급가 4MB)만 먼저 본다
//  - 422(field file)는 파일 이름 옆 글로 · 그 밖 실패는 카드 안 알림. 오류 줄이 하나라도 있으면 「반영」을 막고 이유를 보인다
//  - 반영 실패: 403 IMPORT_FORBIDDEN(남이 만든 미리 보기) · 409(지남 · 오류 줄) · 400(토큰)은 미리 보기를 비우고 다시 올리라고 한다 · 끊김 · 5xx는 미리 보기를 두고 「반영」을 다시 누르게(W8 N05)
//  - 반영이 되면 router.refresh()(다른 화면의 클라이언트 캐시가 반영 앞 값을 다시 쓰지 않게 — W1-5)
// 무엇을 보이는지(요약 · 표 · 확인 창 글)는 쓰는 쪽이 준다
import { useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { FileUp } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { toast } from "@/components/kit/toaster"
import { newIdempotencyKey } from "@/lib/api/client"
import type { ApiResult, Problem } from "@/lib/api/types"
import { common } from "@/lib/copy/common"

/** 화면이 먼저 보는 파일 크기 상한 기본값(서버 엔진과 같다 — 카드가 maxBytes로 바꾼다) */
const MAX_BYTES = 1_048_576
const TOO_BIG = common.csv.tooBig
/** 남이 만든 미리 보기(403 IMPORT_FORBIDDEN) 글 — 백엔드 변경안 9절 */
export const IMPORT_FORBIDDEN_TEXT = common.csv.importForbidden

export function CsvImport<P extends { token: string }, R>({
  id,
  title,
  description,
  steps,
  actions,
  previewTitle,
  help,
  maxBytes = MAX_BYTES,
  tooBig = TOO_BIG,
  preview,
  summary,
  blocked,
  table,
  confirm,
  apply,
  done,
}: {
  /** 요소 id 머리(한 화면에 여러 카드) */
  id: string
  title: string
  description: ReactNode
  /** 순서 안내(양식 받기 → 고치기 → 올리기) */
  steps: ReactNode[]
  /** 파일 고르기 단추 앞에 둘 것(양식 내려받기 링크 등) */
  actions?: ReactNode
  /** 미리 보기 카드 제목 머리(「공급가 미리보기」) — 뒤에 파일 이름 */
  previewTitle: string
  /** 파일 고르기 단추 옆 도움말(형식 · 상한) */
  help: string
  /** 화면이 먼저 보는 파일 크기 상한(바이트 — 서버와 같은 값) · 넘을 때 글 */
  maxBytes?: number
  tooBig?: string
  preview: (file: File) => Promise<ApiResult<P>>
  /** 미리 보기 수 요약(상태 글) */
  summary: (p: P) => string
  /** 반영을 막는 이유(오류 줄 · 바뀌는 것 없음) — 없으면 null */
  blocked: (p: P) => { text: string; error: boolean } | null
  /** 미리 보기 표(줄마다 결과 · 오류) */
  table: (p: P) => ReactNode
  /** 반영 확인 창 */
  confirm: (p: P) => { title: string; body: ReactNode }
  apply: (token: string, key: string) => Promise<ApiResult<R>>
  /** 반영 뒤 알림 글 */
  done: (r: R) => string
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [data, setData] = useState<P | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [pending, setPending] = useState(false)
  const [applying, setApplying] = useState(false)

  const choose = async (file: File | undefined) => {
    setData(null)
    setFileError(null)
    setProblem(null)
    if (!file) return
    setFileName(file.name)
    if (!/\.csv$/i.test(file.name)) {
      setFileError(common.csv.notCsv)
      return
    }
    if (file.size > maxBytes) {
      setFileError(tooBig)
      return
    }
    setPending(true)
    const r = await preview(file)
    setPending(false)
    if (r.ok) {
      setData(r.data)
      return
    }
    const fe = r.problem.status === 422 ? r.problem.errors?.[0] : undefined
    if (fe) setFileError(fe.message)
    else setProblem(r.problem)
  }
  const reset = () => {
    setData(null)
    setFileName(null)
    if (input.current) input.current.value = ""
  }

  const stop = data ? blocked(data) : null
  const ask = data && applying ? confirm(data) : null
  return (
    <div className="flex flex-col gap-6">
      <Card role="region" aria-labelledby={`${id}-h`} className="gap-4">
        <Card.Header>
          <Card.Title id={`${id}-h`}>{title}</Card.Title>
          <Card.Description>{description}</Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-4">
          <ol className="flex list-decimal flex-col gap-1 ps-5 text-sm">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <div className="flex flex-wrap items-end gap-3">
            {actions}
            {/* 브라우저 기본 파일 칸은 영어 문구(Choose File)라 숨기고 한국어 단추로 연다 */}
            <input
              ref={input}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              tabIndex={-1}
              aria-hidden
              data-csv-input={id}
              onChange={(e) => void choose(e.target.files?.[0])}
            />
            <Button
              className={BTN_H}
              onPress={() => input.current?.click()}
              isDisabled={pending || applying}
              aria-describedby={`${id}-file-help`}
              aria-label={common.csv.chooseLabel(title)}
            >
              <FileUp aria-hidden />
              {common.csv.choose}
            </Button>
            <span id={`${id}-file-help`} className="text-sm text-muted">
              {fileName ? common.csv.chosen(fileName) : common.csv.noFile} ·{" "}
              {help}
            </span>
          </div>
          {pending && (
            <p role="status" className="text-sm text-muted">
              {fileName} {common.csv.reading}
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

      {data && (
        <Card role="region" aria-labelledby={`${id}-pv`} className="gap-4">
          <Card.Header className="flex-row flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Card.Title id={`${id}-pv`}>
                {previewTitle} — {fileName}
              </Card.Title>
              <Card.Description>
                <span role="status">{summary(data)}</span>
              </Card.Description>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onPress={reset}>
                {common.action.delete}
              </Button>
              <Button
                size="sm"
                isDisabled={stop !== null}
                onPress={() => setApplying(true)}
              >
                {common.action.apply}
              </Button>
            </div>
          </Card.Header>
          {stop &&
            (stop.error ? (
              <p className="rounded-(--radius) bg-danger-soft px-3 py-2 text-sm font-medium text-danger-soft-foreground">
                {stop.text}
              </p>
            ) : (
              <p className="text-sm text-muted">{stop.text}</p>
            ))}
          <div className="flex min-w-0 flex-col gap-4">{table(data)}</div>
        </Card>
      )}

      {ask && data && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && setApplying(false)}
          title={ask.title}
          body={ask.body}
          action={common.action.apply}
          tone="primary"
          onConfirm={async () => {
            setProblem(null)
            const r = await apply(data.token, newIdempotencyKey())
            if (!r.ok) {
              const forbidden = r.problem.code === "IMPORT_FORBIDDEN"
              setProblem(
                forbidden
                  ? { ...r.problem, detail: IMPORT_FORBIDDEN_TEXT }
                  : r.problem
              )
              // 미리 보기가 더는 쓸 수 없을 때만 비운다 — 끊김 · 5xx · 429는 그대로 두고 「반영」을 다시 누르게
              if ([400, 403, 409].includes(r.problem.status)) reset()
              return
            }
            toast.success(done(r.data))
            reset()
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
