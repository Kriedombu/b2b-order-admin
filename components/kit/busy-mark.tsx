// 처리 단추 안 진행 표시(W8 R36) — HeroUI Button의 isPending은 흐려짐만이라 도는 표시를 더한다.
// 화면 읽기는 단추의 isPending(react-aria — 누를 수 없음 · 진행 중)이 알린다 — 이것은 눈에만(aria-hidden)
// 쓰는 꼴: <Button isPending={busy}><BusyMark on={busy} />저장</Button>
import { Spinner } from "@heroui/react"

export function BusyMark({ on }: { on?: boolean }) {
  return on ? (
    // HeroUI Spinner의 role=status · 영어 이름 「Loading」은 뺀다(단추가 알린다)
    <Spinner
      data-busy-mark
      aria-hidden
      role={undefined}
      aria-label={undefined}
      size="sm"
      color="current"
    />
  ) : null
}
