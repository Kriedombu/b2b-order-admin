# ADR 0001: 일반 빌드에서 Turbopack 모듈 합침(scope hoisting)을 끈다

- 상태: Accepted
- 날짜: 2026-10-30

## 맥락

배포용 컨테이너를 준비하다가, 로그인한 뒤의 셸 화면이 모두 서버 500(`(0 , b.f) is not a function`)으로 떨어지는 것을 찾았다. 컨테이너가 아닌 로컬 일반 빌드(`next start`)에서도 똑같았다. 서버 최소화를 끄고 소스맵을 붙인 빌드로 좇아 보니, Turbopack 일반 빌드의 모듈 합침(scope hoisting)이 react-stately의 `useOverlayTriggerState`를 합친 묶음에서 빠뜨리고 있었다.

브라우저 게이트는 모두 개발 서버에서 돌았다. 개발 서버는 모듈을 합치지 않고, 일반 빌드에는 견본 계정이 없어 로그인할 길이 없었다. 그래서 어느 게이트도 「빌드에서만 나는 500」을 보지 못했다.

## 결정

`next.config.ts`의 `experimental.turbopackScopeHoisting`을 `false`로 둔다. 셸 화면이 모두 200으로 돌아왔고 화면 동작은 그대로다.

같은 구멍이 다시 열리지 않게 빌드 결과를 직접 여는 게이트를 더한다.

- `pnpm check:build-shell`(`gate` 안): 검토 빌드를 따로 폴더(`.next-build-shell`)에 만들어 `next start`로 띄운다. 화면마다 서버 응답이 기대값인지, 오류 쪽이 아닌지 보고, 그리기 전 화면 모드 · 수화 오류 · 미리 불러오기도 잰다.
- `pnpm check:build-shell:backend`(`gate` 밖): 배포와 같은 일반 빌드를 검토 모드 백엔드의 견본 계정으로 로그인해 셸 안 주소마다 200인지 본다.

## 결과

- 좋은 점: 배포를 막던 결함을 설정 한 줄로 풀었다. 「개발 서버 초록 = 배포 초록」이라는 숨은 가정이 깨졌다는 것을 게이트로 남겼다.
- 치른 값: 일반 빌드 묶음이 합침 최적화를 받지 못한다. Next를 올릴 때마다 이 설정이 아직 필요한지 다시 재야 한다.
- 지키는 장치: `check:build-shell`에 `turbopackScopeHoisting: true`를 주입하면 셸 화면이 모두 500이 되어 빨강이고, 되돌리면 초록이다. 처음에는 Turbopack 캐시가 설정 변경을 가려 주입해도 초록이었다. 그래서 게이트가 빌드 폴더를 비우고 시작하도록 고쳤다.

## 근거 코드

- `next.config.ts` — `experimental.turbopackScopeHoisting: false`와 그 까닭 주석
- `scripts/check-build-shell.mjs` — 빌드 폴더를 비운 뒤 검토 빌드를 `next start`로 열어 셸 화면을 잰다
- `scripts/check-build-shell-backend.mjs` — 일반 빌드 + 백엔드 견본 계정으로 셸 안 주소의 200을 잰다
- `package.json` — `check:build-shell` · `check:build-shell:backend` 스크립트와 `gate` 순서
