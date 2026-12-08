// 표시 꼴 한 곳 — 날짜 · 시각 · 숫자 · 원 · 만 원. 모든 부품 · 화면이 이것만 쓴다(어드민 시안 S5 「날짜 표기가 두 꼴」 정리 — 사용자 「진행해」 2026-10-21).
//   날짜 2026-10-21 · 시각까지 2026-10-21 09:00(24시간)
// 서버 · 브라우저가 같은 글을 내게 시간대를 Asia/Seoul로 고정한다(수화 불일치 방지)
import { common } from "@/lib/copy/common"

const TZ = "Asia/Seoul"
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

function parts(v: string | number | Date) {
  const d = v instanceof Date ? v : new Date(v)
  const p = Object.fromEntries(
    PARTS.formatToParts(d).map((x) => [x.type, x.value])
  )
  return p as Record<"year" | "month" | "day" | "hour" | "minute", string>
}

/** 날짜 — 「2026-10-21」. 날짜만 있는 글(2026-10-21)은 그대로, 시각이 든 값은 서울 시각의 날짜 */
export function formatDate(v: string | number | Date): string {
  if (typeof v === "string" && DATE_ONLY.test(v)) return v
  const p = parts(v)
  return `${p.year}-${p.month}-${p.day}`
}

/** 시각까지 — 「2026-10-21 09:00」(서울 시각 · 24시간) */
export function formatDateTime(v: string | number | Date): string {
  const p = parts(v)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`
}

/** 숫자 — 천 단위 쉼표 「1,234」 */
export const formatNumber = (n: number) => n.toLocaleString("ko-KR")

/** 원 — 「1,234원」 */
export const formatWon = (n: number) => common.format.won(formatNumber(n))

/** 만 원 단위로 줄임 — 「1,234만」(축 · 요약 글. 뒤에 「 원」은 쓰는 쪽이 붙인다) */
export const formatMan = (won: number) =>
  won === 0 ? "0" : common.format.man(formatNumber(Math.round(won / 10000)))

/** 내려받기 파일 이름의 만든 시각 — 「2026-11-15-102030」(서울 시각 · 백엔드 1.12.0 이름 꼴 「이름-[거래처-]YYYY-MM-DD-HHmmss.csv」과 같은 꼬리 — 6차 #31) */
export function fileStamp(v: string | number | Date = Date.now()): string {
  const d = v instanceof Date ? v : new Date(v)
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  )
  return `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}${p.second}`
}
