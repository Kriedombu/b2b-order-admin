// 개발 서버에서만 나는 브라우저 오류 중 화면 결함이 아닌 것 — 브라우저 게이트(레이아웃 · 접근성 · 흐름 · 캡처)가 이것 하나만 뺀다
//   「Failed to execute 'measure' on 'Performance': '​Page' cannot have a negative time stamp」 — React DOM 개발 빌드의 성능 트랙
//   (node_modules/next/dist/compiled/react-dom/cjs/react-dom-client.development.js 「Error boundary caught an error」 · performance.measure(「​」 + 이름))이
//   오류 경계에 잡힌 notFound()를 적다가 시작 시각이 음수면 던진다. 일반 빌드에는 그 코드가 없다. 없는 항목 화면(셸 안 404)에서 간헐로 났다(W6 후속 A · B — 다시 돌리면 0)
// 거르는 것은 이 글귀 하나뿐이다 — 다른 오류는 그대로 센다
export const isDevNoise = (message) =>
  /Failed to execute 'measure' on 'Performance': .*cannot have a negative time stamp/.test(
    String(message)
  )
