# ADR 0004: 차트 라이브러리 없이 인라인 SVG로 그린다

- 상태: Accepted
- 날짜: 2026-10-24

## 맥락

통계 화면(`/stats`)은 일 · 주 · 월 단위로 결제 합계와 주문 수를 보여 준다. 어드민에 필요한 차트는 막대 · 영역 · 도넛 정도로 적다. 차트 라이브러리를 들이면 번들과 의존성 감사 표면이 늘고, 키보드 · 화면 읽기 동작과 색을 라이브러리 기본값에 맞춰야 한다. 이 어드민은 색만으로 뜻을 전하지 않고, 차트도 키보드로 값을 읽을 수 있어야 한다는 접근성 기준을 둔다.

## 결정

차트는 의존성 없는 인라인 SVG 컴포넌트(`SvgBars` · `SvgArea` · `SvgDonut` — 지금 화면이 쓰는 것은 `SvgBars`)로 그린다. 도메인을 모르고 점(이름 · 구간 · 값)과 값 꼴만 받는다.

- 그리기: 폭을 `ResizeObserver`로 재서 픽셀 좌표로 그린다(글자 · 모서리가 늘어나지 않게). 세로축 여백은 가장 긴 축 글에 맞추고, 건수 축은 정수 눈금만 쓴다. 들어오는 움직임은 「움직임 줄이기」 설정이면 끈다.
- 이름과 요약: `<svg role="img">` + `<title>`로 이름을 붙이고, `aria-describedby`가 `ChartFrame`(figure + figcaption)의 글 요약을 가리킨다. 범례는 색과 함께 글 · 값을 적는다.
- 키보드: 그림에 `tabIndex=0`을 준다. ←/→(↑/↓) · Home/End로 툴팁을 옮기고 Esc로 닫는다. 옮길 때마다 숨은 알림 줄(`aria-live="polite"`)이 값을 읽는다.
- 색: 토큰(`--accent` · `--chart-warning` · `--chart-success` 등)에서만 가져온다.
- 무엇을 그릴지: 순매출은 음수가 될 수 있어 차트에 쓰지 않고 표 · 요약에만 둔다. 차트는 결제 합계 · 주문 수 막대 둘이다.

## 결과

- 좋은 점: 런타임 의존성이 0이다. 키보드 · 화면 읽기 동작과 라이트 · 다크 색을 다른 화면과 같은 규칙으로 다룬다.
- 치른 값: 눈금 · 곡선(monotone) · 툴팁 위치를 직접 맡는다. 실제로 캡처에서 세로축 글자가 왼쪽에서 잘리고(「150만」 → 「50만」), 건수 축에 「0.5건」 눈금이 나와 고쳤다. 확대 · 범위 고르기 같은 상호작용은 없다.
- 지키는 장치: `check:flow` 통계 줄이 차트에 초점을 주고 End를 눌러, 알림 줄에 금액(「원」)이 읽히는지 본다. `check:tokens`가 차트 계열 색 다섯을 카드 바탕 위 3:1(WCAG 1.4.11)로 라이트 · 다크 모두 잰다. 다크 `--chart-warning`을 어둡게 주입하면 빨강이다.

## 근거 코드

- `components/kit/charts/svg.tsx` — `SvgBars` · `SvgArea` · `SvgDonut` · `niceTicks` · 키보드 고르기(`useActive`) · 알림 줄
- `components/kit/charts/frame.tsx` — `ChartFrame`(제목 · 글 요약) · `Legend` · `TipBox` · 계열 색 `TONE_FILL`
- `components/kit/charts/hooks.ts` — 폭 재기 · 움직임 줄이기 훅
- `app/(admin)/stats/_components/stats-view.tsx` — 통계 화면의 차트 둘과 표 · 요약
- `scripts/check-flow.mjs` — 통계 줄(차트 키보드로 값 읽기)
- `scripts/check-tokens.mjs` — 차트 계열 색 대비 3:1
