# 대런패키징 관리 — B2B 주문 어드민 웹

가상 회사 **대런패키징**(Darren Packaging — 포장재 도매)의 거래처 전용 주문 · 견적 쇼핑몰을 운영하는 관리 화면입니다. 담당자가 가입 신청 · 거래처 가격 · 상품 · 견적 · 주문 · 입금 · 문의 · 공지 · 통계 · 엑셀 · 관리자 계정을 다룹니다.

> 포트폴리오용 프로젝트입니다. 회사 · 거래처 · 상품은 모두 지어낸 것입니다.

**데모:** https://b2b-demo-admin.vercel.app · 사용자 웹 https://b2b-demo-web.vercel.app

## 세 레포 구성

서비스는 레포 셋으로 나뉩니다. 레포 사이의 경계는 API 계약 파일(OpenAPI) 하나입니다.

| 레포                | 역할                                         |
| ------------------- | -------------------------------------------- |
| `b2b-order-admin`   | 어드민 웹(이 레포)                           |
| [`b2b-order-web`](https://github.com/Kriedombu/b2b-order-web)     | 거래처가 쓰는 사용자 웹                      |
| [`b2b-order-backend`](https://github.com/Kriedombu/b2b-order-backend) | 백엔드 API · DB · 배포 스크립트 · 계약 원본 |

계약(`contract/openapi.yaml`)과 목 데이터(`lib/mock/fixtures/data.json`)는 형제 레포 원본의 바이트 사본입니다. 계약 변경 기록은 [`CHANGELOG.md`](CHANGELOG.md)에 있습니다.

스택: Next.js 16(App Router) · React 19 · HeroUI v3 · Tailwind CSS 4 · TypeScript. 화면 모드는 시스템 설정 · 라이트 · 다크입니다.

## 화면

| 번호 | 화면                                                      | 주소                                         |
| ---- | --------------------------------------------------------- | -------------------------------------------- |
| M01  | 로그인 · 관리자 계정(초대 · 다시 보내기) · 초대 수락 · 내 계정 | `/login` · `/admins` · `/invite` · `/me`     |
| M02  | 가입 신청(승인 · 반려)                                    | `/signups`                                   |
| M03  | 거래처(회사 정보 · 거래처 가격 · 정지 · 해제)             | `/accounts`                                  |
| M04  | 등급 · 권한                                               | `/grades`                                    |
| M05  | 상품 · 사진 · 분류                                        | `/products` · `/categories`                  |
| M06  | 견적(견적서 작성 · 발송)                                  | `/quotes`                                    |
| M07  | 주문 · 배송                                               | `/orders`                                    |
| M08  | 결제 · 입금 확인                                          | `/payments`                                  |
| M09  | 문의 · 공지사항 · FAQ                                     | `/inquiries` · `/notices` · `/faqs`          |
| M10  | 배너 · 기획전                                             | `/banners`                                   |
| M11  | 통계                                                      | `/stats`                                     |
| M12  | 엑셀(CSV 내려받기 · 가져오기)                             | `/excel`                                     |
| M13  | 운영 설정                                                 | `/config`                                    |
| M14  | 감사 기록(개인정보 조회 · 처리 기록)                      | `/audit`                                     |

첫 화면(`/`)은 처리할 일과 요약 지표를 모은 대시보드입니다. 화면마다의 규칙은 [`docs/화면-정리.md`](docs/화면-정리.md), 경쟁 제품과의 비교는 [`docs/업계-대조.md`](docs/업계-대조.md)에 있습니다.

## 구조

```
app/(admin)/       로그인 뒤 화면(대시보드 · 견적 · 주문 · 결제 · 거래처 · 상품 · 문의 · 공지 · 통계 · 엑셀 · 관리자 · 감사 기록 …)
app/login/ · app/invite/   로그인 · 초대 수락(세션 없이 여는 화면)
app/api/admin/     목(mock) API — 백엔드 없이 화면을 돌릴 때 쓴다
proxy.ts           경로 보호(세션 쿠키가 없으면 로그인으로) · 백엔드 연결(/api/admin/*를 fetch로 백엔드에 넘김)
components/        화면 부품 — kit(공통) · shell(사이드바 · 상단바) · trade(거래) · platform(계정 · 감사) · theme(화면 모드) · demo(데모 띠)
lib/api/           계약에서 생성한 타입 · 서버 조회 · 브라우저 명령 · 연결 스위치
lib/mock/          목 데이터와 업무 규칙
lib/copy/          화면 문구(합니다체 한 곳)
lib/admin.ts       어드민 이름 · 메뉴
lib/platform.ts    역할 · 권한 · 감사 행동 이름
app/globals.css    색 · 모양 토큰(라이트 · 다크)
contract/          API 계약 사본(openapi.yaml — 원본은 백엔드 레포) · 판정 표 잠금(lock.json)
scripts/           검사 스크립트(게이트)
docs/              화면 정리 · 업계 대조 · 데모 배포 · ADR
Dockerfile         배포 이미지
```

## 로컬 실행

Node 24.18 · pnpm 11.24(`corepack enable`이면 `package.json`에 적힌 판을 받습니다)가 필요합니다.

```bash
pnpm install
pnpm dev          # http://localhost:3100
```

기본은 **목 API**로 돕니다. 백엔드도 DB도 필요 없습니다. 개발 서버에서는 화면 아래 검토 막대로 빈 상태 · 로딩 · 오류 같은 상태를 바꿔 볼 수 있고, 다음 견본 계정으로 로그인합니다. 운영 빌드에서는 검토 막대와 견본 계정이 모두 꺼집니다.

| 역할        | 이메일                 | 비밀번호       |
| ----------- | ---------------------- | -------------- |
| 최고 관리자 | `admin@example.com`    | `admin1234`    |
| 운영자      | `operator@example.com` | `operator1234` |

### 백엔드에 붙여 실행

백엔드 레포의 안내대로 백엔드를 띄운 뒤, 서버 환경 변수 `API_BACKEND_URL`을 주면 목 대신 백엔드를 부릅니다.

```bash
API_BACKEND_URL=http://127.0.0.1:<백엔드 포트> INTERNAL_SECRET=<백엔드와 같은 값> pnpm dev
```

형제 폴더에 `b2b-order-backend`가 있으면 `node scripts/with-backend.mjs -- <명령>`이 백엔드의 `HEAD`를 레포 안 `.backend/`에 풀어 띄운 채 명령 하나를 돌리고 끝에 끕니다(PostgreSQL 필요 · `BACKEND_ORIGIN` · `BACKEND_COMMIT` · `BACKEND_DB`로 바꿈).

### 데모 빌드

`NEXT_PUBLIC_DEMO=1`로 빌드하면 화면 맨 위에 데모 띠(매시 정각 초기화 안내 · 남은 분)가 붙고 로그인 화면에 체험 관리자 안내가 나옵니다. 환경 변수와 확인 항목은 [`docs/데모-배포.md`](docs/데모-배포.md)에 있습니다.

## 검사(게이트)

판정은 모두 명령의 종료 코드(0 통과)입니다. 브라우저 단계는 처음 한 번 `pnpm exec playwright install chromium firefox webkit`이 필요합니다.

| 명령                       | 보는 것                                                                  | 브라우저 |
| -------------------------- | ------------------------------------------------------------------------ | -------- |
| `pnpm gate:fast`           | 타입 · 린트 · 서식                                                       |          |
| `pnpm check:residue`       | 안 쓰는 의존성 · 무시 파일 · 자리표시 · 점검 산출물이 git에 섞였는지     |          |
| `pnpm check:terms`         | 화면 문구에 옛 용어가 다시 들어왔는지                                    |          |
| `pnpm check:copy`          | 화면 문구 문체(합니다체)                                                 |          |
| `pnpm check:audit`         | 운영 의존성 보안 감사                                                    |          |
| `pnpm check:contract`      | 계약 ↔ 생성 타입(`lib/api/schema.d.ts`)                                  |          |
| `pnpm check:lock`          | 판정 표 잠금(계약 · 연기 시험 해시 · `CHANGELOG.md` 마지막 기록)         |          |
| `pnpm check:fixtures-copy` | 계약 · 목 데이터 · 견본 그림이 형제 레포 원본과 바이트까지 같은지        |          |
| `pnpm smoke:api`           | 목 API 판정 표(연산마다 응답 · 오류 · 계약 모양)                         |          |
| `pnpm build`               | 일반 빌드                                                                |          |
| `pnpm check:headers`       | 보안 응답 머리글(CSP · HSTS · noindex …)                                 |          |
| `pnpm check:proxy`         | 백엔드 넘김 — 주소 노출 0 · 머리글 · 큰 본문 · 502                       |          |
| `pnpm check:build-shell`   | 빌드 판에서 로그인 뒤 셸이 열리는지                                      | ✓        |
| `pnpm check:early-input`   | 스크립트가 붙기 전 입력이 남는지(웹킷)                                   | ✓        |
| `pnpm check:layout`        | 폭마다 가로 넘침 · 겹침 · 잘림                                           | ✓        |
| `pnpm check:a11y`          | 접근성(axe · 키보드 · 초점) — 라이트 · `:dark`                           | ✓        |
| `pnpm check:flow`          | 기능 흐름(세 엔진)                                                       | ✓        |
| `pnpm check:theme`         | 화면 모드 전환                                                           | ✓        |
| `pnpm check:tokens`        | 색 토큰 대비(라이트 · 다크)                                              | ✓        |
| `pnpm check:demo`          | 데모 빌드 — 데모 띠 · 체험 관리자 · noindex · 회사 이름                  | ✓        |
| `pnpm capture`             | 화면 상태 캡처(`.captures/`)                                             | ✓        |
| `pnpm gate`                | 위 전부를 차례대로 — 수십 분 걸립니다                                    | ✓        |

CI(`.github/workflows/gate.yml`)는 브라우저 없이 도는 검사만 돕니다. API 계약을 바꾸면 백엔드 레포의 원본을 먼저 고치고, 사본을 받은 뒤 `pnpm contract:types` · `pnpm lock:update`를 하고 `CHANGELOG.md`에 한 줄을 더합니다.

## 핵심 결정(ADR)

| ADR                                                                 | 결정                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------ |
| [0001](docs/adr/0001-disable-turbopack-scope-hoisting.md)          | 일반 빌드에서 Turbopack 모듈 합침을 끈다(로그인 셸 500)      |
| [0002](docs/adr/0002-proxy-fetch-forwarding-to-backend.md)         | 백엔드 연결을 rewrite에서 `proxy.ts`의 fetch 넘김으로        |
| [0003](docs/adr/0003-csv-only-excel-without-dependencies.md)       | 엑셀은 CSV만 — 의존성 없이 BOM · RFC 4180                    |
| [0004](docs/adr/0004-inline-svg-charts-without-library.md)         | 차트 라이브러리 없이 인라인 SVG                              |
| [0005](docs/adr/0005-preserve-input-before-hydration.md)           | 스크립트가 붙기 전에 적은 입력을 잃지 않게                   |
| [0006](docs/adr/0006-gate-ringing-record.md)                       | 게이트는 위반 주입으로 울려 본 뒤 믿는다                     |

## 배포

Google Cloud Run에 올립니다. 빌드와 배포는 **백엔드 레포 `deploy/`**의 스크립트가 맡고, 이 레포의 커밋된 소스와 `Dockerfile`로 이미지를 만듭니다. 절차 전체는 백엔드 레포 `deploy/README.md`에 있습니다.

| 값                               | 언제        | 뜻                                                              |
| -------------------------------- | ----------- | --------------------------------------------------------------- |
| `API_BACKEND_URL`                | 실행 때     | 백엔드 주소                                                     |
| `INTERNAL_SECRET`                | 실행 때     | 백엔드를 부를 때 싣는 공유 비밀(시크릿 저장소에서 · 서버에서만) |
| `PORT`                           | 실행 때     | 듣는 포트(기본 8080 — Cloud Run이 줍니다)                       |
| `NEXT_PUBLIC_SENTRY_DSN`         | **빌드 때** | 오류 추적 주소(없으면 끔)                                       |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | **빌드 때** | 오류 추적 환경 이름(`staging` · `production`)                   |
| `DEPLOY_ENV`                     | **빌드 때** | 배포 환경 이름                                                  |

빌드 때 값은 이미지에 박히므로, 바꾸면 다시 빌드해야 합니다. 이미지만 따로 만들어 볼 때는 `docker build .`(Apple silicon에서 Cloud Run용이면 `--platform linux/amd64`)입니다. 데모는 Vercel에 올립니다([`docs/데모-배포.md`](docs/데모-배포.md)).

## 라이선스

[MIT](LICENSE)
