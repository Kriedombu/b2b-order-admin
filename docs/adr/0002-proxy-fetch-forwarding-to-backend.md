# ADR 0002: 백엔드 연결을 rewrite에서 `proxy.ts`의 fetch 넘김으로 바꾼다

- 상태: Accepted
- 날짜: 2026-11-17

## 맥락

어드민은 같은 출처의 `/api/admin/*`만 부르고, 백엔드 모드에서는 Next Proxy(`proxy.ts`)가 공유 비밀 머리글을 실어 백엔드(`b2b-order-backend`)로 넘긴다. 넘기는 방법은 `NextResponse.rewrite`였다. 그런데 rewrite가 외부 주소로 넘기면 응답에 `x-middleware-rewrite`가 붙고, 그 값이 백엔드 주소 그대로이며 끌 설정이 없다. 데모를 Vercel로 옮기면서 이를 둘 수 없었다.

## 결정

`toBackend`가 `fetch`로 백엔드를 불러 응답을 그대로 돌려준다(사용자 웹 `b2b-order-web`과 같은 꼴).

- 요청: 경로 · 쿼리 · 방법 · 머리글을 넘긴다. 홉 머리글(RFC 9110 7.6.1)은 빼고, `x-forwarded-host`를 붙이고, 공유 비밀은 서버 값으로 덮는다. 본문은 스트림 그대로(`duplex: "half"`) 보낸다.
- 시간 · 실패: 30초가 지나면 끊는다. 닿지 못하면 주소 · 오류 글 없이 502 `application/problem+json`으로 답한다.
- 응답: 상태 · 머리글(Set-Cookie 여러 줄 · problem+json) · 본문을 그대로 돌려준다. 다만 홉 머리글과 `content-encoding` · `content-length`는 뺀다. fetch(undici)가 압축을 풀어 둔 본문이라, 남기면 브라우저가 풀린 본문을 다시 풀다 실패한다.
- 범위: `/api/admin/*` 허용 목록만 넘긴다. 퍼센트 인코딩이 든 경로와 일반 빌드의 검토 API는 404다.

## 결과

- 좋은 점: 백엔드 주소가 응답에 남지 않는다. 쿠키 · 멱등 키 · 큰 본문은 옛 rewrite와 같게 간다.
- 치른 값: 홉 목록 · 압축 머리글 · 시간 끊기를 직접 맡는다. 압축 머리글 결함은 로컬 `next start`가 두 머리글을 걸러 주어 가려졌고, Vercel 배포에서 처음 드러났다.
- 지키는 장치: `pnpm check:proxy`(`gate` 안)가 일반 빌드와 가짜 백엔드로 백엔드 주소 머리글 0 · 상태 · Set-Cookie 둘 · 방법 넷 · 공유 비밀 서버 값 · 본문 2MB × 2 · 4MB · 11MB 바이트 그대로 · 백엔드 꺼짐 502를 잰다. 압축 줄은 `proxy()`를 함수째로 불러 gzip · br 답을 본다. 옛 rewrite로 빌드하면 `x-middleware-rewrite`에 백엔드 주소가 보여 빨강이다.

## 근거 코드

- `proxy.ts` — `toBackend`(홉 머리글 `HOP` · 30초 · 압축 머리글 빼기 · 502 problem+json)와 허용 목록
- `lib/api/backend.ts` — 백엔드 주소(`BACKEND_URL`)와 공유 비밀 머리글(`withSecret`)
- `next.config.ts` — `experimental.proxyClientMaxBodySize: "20mb"`(Proxy가 본문을 자르지 않게)
- `scripts/check-proxy.mjs` — 가짜 백엔드로 넘김을 재는 게이트
- `scripts/lib/alias-hooks.mjs` — 게이트가 앱 파일(`proxy.ts`)을 node에서 함수째로 불러오게 하는 해석 고리
