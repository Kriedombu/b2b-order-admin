// CSV 읽기 · 쓰기 — 의존성 없이(M12 · 사용자 확인 2026-10-24 「CSV만」). RFC 4180 꼴: 쉼표 구분 · 큰따옴표로 감싼 칸 안의 쉼표 · 줄바꿈 · ""(따옴표 하나).
// 쓰기는 첫머리 BOM(엑셀이 UTF-8로 열게) · 줄 끝 CRLF. 읽기는 BOM · CRLF · LF 모두 받는다. 목(서버)과 화면(브라우저)이 같이 쓴다
import { common } from "@/lib/copy/common"

const BOM = "﻿"

/** 글자 칸 — 숫자만이면 ="…"로 써서 엑셀이 앞 0을 떼지 않게(우편번호 · 숫자만 연락처 — W8 개선 운영-20 · 백엔드 src/admin/csv.ts asText와 같다) */
export type TextCell = { text: string }
export const asText = (text: string): TextCell => ({ text })
type Cell = string | number | boolean | null | undefined | TextCell

/** 한 칸 — 쉼표 · 따옴표 · 줄바꿈 · 앞뒤 빈칸이 있으면 큰따옴표로 감싼다. 수식으로 읽힐 첫 글자(= + - @ 탭 CR)는 앞에 '를 붙인다(CSV 수식 주입 — OWASP) */
function cell(v: Cell): string {
  if (typeof v === "object" && v !== null)
    return /^[0-9]+$/.test(v.text) ? `"=""${v.text}"""` : cell(v.text)
  let t = v === null || v === undefined ? "" : String(v)
  // 숫자 전체 · 「-」 한 글자(공급가 지움 표시 — 1.10.0 · 수식이 아니다)는 그대로 — 백엔드 lib와 같은 판정
  if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t) && t !== "-")
    t = `'${t}`
  return /[",\r\n]|^\s|\s$/.test(t) ? `"${t.replaceAll('"', '""')}"` : t
}

/** 줄들 → CSV 글(BOM + CRLF) */
export function toCsv(rows: Cell[][]): string {
  return BOM + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n"
}

/** CSV 글 → 줄들(칸은 글 그대로 — 앞뒤 빈칸은 따옴표 밖이면 둔다). 빈 끝 줄은 뺀다. 따옴표가 닫히지 않으면 Error */
export function parseCsv(text: string): string[][] {
  const s = text.startsWith(BOM) ? text.slice(1) : text
  const rows: string[][] = []
  let row: string[] = []
  let f = ""
  let quoted = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          f += '"'
          i++
        } else quoted = false
      } else f += c
      continue
    }
    if (c === '"' && f === "") quoted = true
    else if (c === ",") {
      row.push(f)
      f = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++
      row.push(f)
      rows.push(row)
      row = []
      f = ""
    } else f += c
  }
  if (quoted) throw new Error(common.csv.unclosedQuote)
  if (f !== "" || row.length) {
    row.push(f)
    rows.push(row)
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""))
}

/** 파일 바이트 → 글(1.10.0 가져오기 엔진) — BOM · UTF-8을 먼저 보고 깨지면 CP949(엑셀 「CSV(쉼표로 분리)」 저장 그대로 · 런타임의 euc-kr 디코더 = WHATWG 「EUC-KR」은 CP949 확장까지 읽는다) */
export function decodeCsv(bytes: Uint8Array): string {
  const b =
    bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
      ? bytes.subarray(3)
      : bytes
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b)
  } catch {
    return new TextDecoder("euc-kr").decode(b)
  }
}

/** CSV 글 → 줄(칸 + 그 줄이 시작한 파일의 물리 줄 번호 — 머리 줄 = 1 · 빈 줄 · 따옴표 안 줄바꿈을 센다 · 1.10.0 가져오기 엔진). 빈 줄은 뺀다. 따옴표가 닫히지 않으면 Error */
export function parseCsvRecords(
  text: string
): { cells: string[]; line: number }[] {
  const s = text.startsWith(BOM) ? text.slice(1) : text
  const out: { cells: string[]; line: number }[] = []
  let row: string[] = []
  let f = ""
  let quoted = false
  let line = 1
  let start = 1
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          f += '"'
          i++
        } else quoted = false
      } else {
        if (c === "\n" || (c === "\r" && s[i + 1] !== "\n")) line++
        f += c
      }
      continue
    }
    if (c === '"' && f === "") quoted = true
    else if (c === ",") {
      row.push(f)
      f = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++
      row.push(f)
      out.push({ cells: row, line: start })
      line++
      start = line
      row = []
      f = ""
    } else f += c
  }
  if (quoted) throw new Error(common.csv.unclosedQuote)
  if (f !== "" || row.length) {
    row.push(f)
    out.push({ cells: row, line: start })
  }
  return out.filter((r) => !(r.cells.length === 1 && r.cells[0].trim() === ""))
}

/** 파일 이름에 넣을 글(거래처 상호 — 1.12.0 · 다 · 상품 검색어 — 1.13.0 · 다는 20자 · 백엔드 src/admin/csv.ts fileSafe와 같다) — 못 쓰는 글자(\ / : * ? " < > | · 제어 문자)를 빼고 빈칸을 하나로 · 앞뒤 빈칸 · 끝 마침표를 떼고 max자(기본 40)까지. 남는 것이 없으면 fallback */
export function fileSafe(name: string, fallback: string, max = 40): string {
  const cut = [
    ...name
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, max)
    .join("")
    .replace(/[.\s]+$/, "")
  return cut || fallback
}
