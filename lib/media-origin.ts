// 목 그림 주소의 출발점(목 폴더 밖 — 화면 코드 import 규칙) — 목(lib/mock/images.ts)과 쪽 CSP의 img-src(lib/csp.ts — W8 D24)가 같은 값을 본다.
// MOCK_MEDIA_ORIGIN(서버 환경 변수 — 다른 기기에서 검토할 때) → 없으면 이 서버 포트(next dev · start가 PORT를 채운다)의 localhost
// 값만 — 목 상태 · 세션을 import하지 않는다(proxy.ts가 백엔드 모드에서도 읽는다)
export function mediaOrigin(): string {
  return (
    process.env.MOCK_MEDIA_ORIGIN ??
    `http://localhost:${process.env.PORT ?? 3100}`
  ).replace(/\/+$/, "")
}
