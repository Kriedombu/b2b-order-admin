# b2b-order-admin

포장재 도매 회사(가상 회사 「대런패키징」)의 담당자가 **거래처 승인 · 가격 · 견적 · 주문 · 입금을 처리하는 관리 화면**입니다. 대시보드가 오늘 처리할 일을 모아 보이고, 항목을 누르면 그 조건의 목록으로 갑니다.

**데모** https://b2b-demo-admin.vercel.app — 로그인 화면의 「체험 계정으로 로그인」으로 바로 들어갑니다. 매시 정각에 처음 모습으로 돌아갑니다.

|                                                                                                                       |                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| ![대시보드](docs/screenshots/dashboard.png) 대시보드 — 처리할 일 아홉 종의 건수와 오늘 · 이번 달 매출                 | ![거래처 · 가격](docs/screenshots/accounts.png) 거래처 · 가격 — 거래처마다 상태 · 등급 · 할인율 · 상품별 공급가 · 판매 상품     |
| ![주문 · 배송](docs/screenshots/orders.png) 주문 · 배송 — 결제 수단 · 결제 상태 · 주문 상태를 함께 보이는 목록과 필터 | ![결제 · 입금](docs/screenshots/payments.png) 결제 · 입금 — 무통장 입금 대기로 거른 목록, 결제 기한과 줄마다 「입금 확인」 단추 |

## 이 레포가 보여 주는 것

- **상태가 많은 업무의 화면** — 주문 아홉 상태 · 견적 여섯 상태 · 결제 여섯 상태를 다루고, 지금 상태에서 할 수 있는 동작만 단추로 보입니다(담당자 동작 12가지). 잘못 넘긴 상태를 되돌리는 길도 둘 있습니다.
- **역할별 권한** — 최고 관리자와 운영자 두 역할이고, 권한 일곱 가지를 한 곳(`lib/platform.ts`)에서 정해 메뉴 · 화면 · 목 API가 같은 판정을 씁니다.
- **의존성 없이 만든 것** — 엑셀은 CSV로 직접 읽고 쓰며(상품 · 공급가 · 주문 일괄 등록, 미리 보기 뒤 반영), 통계 차트는 인라인 SVG입니다. 까닭은 [ADR 3](docs/adr/0003-csv-only-excel-without-dependencies.md) · [4](docs/adr/0004-inline-svg-charts-without-library.md)에 있습니다.

화면(`page.tsx`) 33개 · Route Handler 68개(목 API 67 · 목 그림 1) · 컴포넌트 파일 101개 · API 계약 1.14.0 사본

```mermaid
flowchart LR
  dealer([거래처]) --> web[b2b-order-web<br/>사용자 웹 · Next.js]
  staff([담당자]) --> admin[b2b-order-admin<br/>어드민 웹 · Next.js]
  web -- "같은 출처 /api → proxy" --> api[b2b-order-backend<br/>Hono API]
  admin -- "같은 출처 /api → proxy" --> api
  api --> db[(PostgreSQL)]
  contract{{contract/openapi.yaml<br/>계약 원본 1.14.0 · 연산 156}}
  api --- contract
  contract -. "바이트 사본 · 검사" .-> web
  contract -. "바이트 사본 · 검사" .-> admin
  style admin stroke-width:4px
```

포트폴리오로 만든 프로젝트이고 회사 · 거래처 · 상품은 모두 지어낸 것입니다. 세 레포의 관계 · 설계 사례는 [프로젝트 소개](https://github.com/Kriedombu/b2b-order)에 있습니다. 거래처가 쓰는 화면은 [사용자 웹 데모](https://b2b-demo-web.vercel.app)에서 봅니다.

## 화면

담당자가 가입 신청 · 거래처 가격 · 상품 · 견적 · 주문 · 입금 · 문의 · 공지 · 통계 · 엑셀 · 관리자 계정을 다룹니다.

| 번호 | 화면                                                           | 주소                                     |
| ---- | -------------------------------------------------------------- | ---------------------------------------- |
| M01  | 로그인 · 관리자 계정(초대 · 다시 보내기) · 초대 수락 · 내 계정 | `/login` · `/admins` · `/invite` · `/me` |
| M02  | 가입 신청(승인 · 반려)                                         | `/signups`                               |
| M03  | 거래처(회사 정보 · 거래처 가격 · 정지 · 해제)                  | `/accounts`                              |
| M04  | 등급 · 권한                                                    | `/grades`                                |
| M05  | 상품 · 사진 · 분류                                             | `/products` · `/categories`              |
| M06  | 견적(견적서 작성 · 발송)                                       | `/quotes`                                |
| M07  | 주문 · 배송                                                    | `/orders`                                |
| M08  | 결제 · 입금 확인                                               | `/payments`                              |
| M09  | 문의 · 공지사항 · FAQ                                          | `/inquiries` · `/notices` · `/faqs`      |
| M10  | 배너 · 기획전                                                  | `/banners`                               |
| M11  | 통계                                                           | `/stats`                                 |
| M12  | 엑셀(CSV 내려받기 · 가져오기)                                  | `/excel`                                 |
| M13  | 운영 설정                                                      | `/config`                                |
| M14  | 감사 기록(개인정보 조회 · 처리 기록)                           | `/audit`                                 |

첫 화면(`/`)은 처리할 일과 요약 지표를 모은 대시보드입니다. 화면마다의 규칙은 [`docs/화면-정리.md`](docs/화면-정리.md), 경쟁 제품과의 비교는 [`docs/업계-대조.md`](docs/업계-대조.md)에 있습니다.

## 상태와 권한

상태와 동작의 이름은 API 계약(`contract/openapi.yaml`)의 enum 그대로이고, 화면에 보이는 이름은 `lib/b2b.ts`가 한 곳에서 붙입니다.

### 상태

| 대상 | 수  | 상태(계약 값 — 화면 이름)                                                                                                                                                                                                                                                |
| ---- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 주문 | 9   | `awaiting_payment` 결제 대기(무통장은 「입금 대기」) · `paid` 결제 완료 · `preparing` 출고 준비 · `shipped` 출고 완료 · `cancel_requested` 취소 요청 · `canceled` 취소 · `auto_canceled` 자동 취소(입금 기한 지남) · `return_requested` 반품 요청 · `returned` 반품 완료 |
| 견적 | 6   | `requested` 견적 요청 · `offered` 견적서 발행 · `converted` 주문 전환 · `expired` 기한 만료 · `rejected` 견적 거절(담당자) · `withdrawn` 요청 취소(거래처)                                                                                                               |
| 결제 | 6   | `pending` 결제 대기 · `paid` 결제 완료 · `failed` 결제 실패 · `canceled` 결제 취소 · `refund_pending` 환불 대기 · `refunded` 환불 완료                                                                                                                                   |

결제 상태는 주문 상태와 따로 갑니다. 주문 목록이 두 상태를 나란히 보이는 까닭입니다.

### 담당자 동작

주문 상세는 응답에 실려 온 동작(`AdminOrderAction` 12가지)만 단추로 보입니다. 지금 상태에서 할 수 없는 동작과 그 역할이 할 수 없는 동작은 오지 않습니다.

| 동작(계약 값)      | 단추 이름        | 하는 일                                                                    |
| ------------------ | ---------------- | -------------------------------------------------------------------------- |
| `confirm_transfer` | 입금 확인        | 무통장 주문을 결제 완료로                                                  |
| `confirm_card`     | 카드 결제 확인   | 결제 대기인 카드 주문을 결제 대행사에 조회해 맞춤                          |
| `prepare`          | 출고 준비        | 결제 완료 → 출고 준비                                                      |
| `ship`             | 송장 등록        | 출고 준비 → 출고 완료                                                      |
| `edit_shipment`    | 송장 수정        | 등록한 송장을 고침                                                         |
| `complete_cancel`  | 취소 완료        | 취소 요청 → 취소                                                           |
| `complete_return`  | 반품 완료        | 반품 요청 → 반품 완료                                                      |
| `complete_refund`  | 환불 완료        | 환불 대기인 결제를 환불 완료로                                             |
| `reject_claim`     | 요청 거절        | 취소 요청 · 반품 요청을 거절                                               |
| `revert_prepare`   | 결제 완료로 변경 | 되돌리기 — 출고 준비 → 결제 완료                                           |
| `revert_transfer`  | 입금 대기로 변경 | 되돌리기 — 결제 완료 → 입금 대기(무통장 · 입금 기한 안) · 최고 관리자만    |
| `cancel_order`     | 주문 취소        | 취소 요청 없이 취소(입금 대기 · 결제 완료 · 출고 준비에서) · 최고 관리자만 |

되돌린 줄도 주문 이력에 남습니다.

### 역할과 권한

역할은 고정 둘입니다. 권한은 `lib/platform.ts`의 `Permission` 일곱 가지이고, `can(역할, 권한)` 하나를 메뉴 숨김(`lib/nav.ts`) · 화면 · 목 API의 403(`lib/mock/session.ts` · `lib/mock/trade.ts`)이 같이 씁니다.

| 역할                       | 할 수 있는 일                                  |
| -------------------------- | ---------------------------------------------- |
| 최고 관리자(`super_admin`) | 모든 업무 메뉴 · 내 계정 + 아래 권한 일곱 가지 |
| 운영자(`operator`)         | 업무 메뉴 · 내 계정(아래 권한은 없음)          |

| 권한              | 뜻                                                       | 최고 관리자 | 운영자 |
| ----------------- | -------------------------------------------------------- | ----------- | ------ |
| `admins`          | 관리자 계정 화면(`/admins` — 초대 · 역할 · 비활성화)     | 있음        | 없음   |
| `audit`           | 감사 기록 화면(`/audit`)                                 | 있음        | 없음   |
| `revert_payment`  | 입금 확인 되돌리기                                       | 있음        | 없음   |
| `cancel_order`    | 취소 요청 없이 주문 취소(환불 · 카드 취소가 따라오는 일) | 있음        | 없음   |
| `pii_export`      | 주문 내려받기(받는 분 · 연락처 · 주소가 든 CSV)          | 있음        | 없음   |
| `suspend_account` | 거래처 정지 · 정지 해제                                  | 있음        | 없음   |
| `biz_cert`        | 승인된 거래처의 사업자등록증 다시 보기                   | 있음        | 없음   |

## 스택

Next.js 16(App Router) · React 19 · HeroUI v3 · Tailwind CSS 4 · TypeScript. 화면 모드는 시스템 설정 · 라이트 · 다크입니다.

계약(`contract/openapi.yaml`)과 목 데이터(`lib/mock/fixtures/data.json`)는 형제 레포 원본의 바이트 사본입니다. 계약 변경 기록은 [`CHANGELOG.md`](CHANGELOG.md)에 있습니다.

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

## 검증

검사는 모두 명령의 종료 코드로 판정합니다(0이 아니면 실패). 검사 스크립트는 `scripts/`에 있습니다.

### CI가 푸시마다 돌리는 것

`.github/workflows/gate.yml`이 push · PR · 매주 월요일 09:00(한국 시간)에 `ubuntu-24.04` · Node 24.18.0에서 `pnpm install --frozen-lockfile` 뒤 아래를 차례로 돌립니다. 모두 브라우저 없이 도는 검사입니다.

1. `pnpm gate:fast` — 타입 · 린트 · 서식
2. `pnpm check:residue` — 잔재
3. `pnpm check:terms` — 화면 용어
4. `pnpm check:audit` — 운영 의존성 보안 감사
5. `pnpm check:contract` — 계약 ↔ 생성 타입
6. `pnpm check:lock` — 판정 표 잠금
7. `pnpm smoke:api` — 목 API 판정 표
8. `pnpm build` — 일반 빌드
9. `pnpm check:headers` — 보안 응답 머리글

실행 결과는 이 레포의 Actions 탭에 있습니다.

### 로컬 게이트에서만 도는 것

아래는 CI에 없습니다. `pnpm gate`가 CI의 아홉 단계와 함께 차례로 돌립니다(수십 분 걸립니다). 브라우저 단계는 처음 한 번 `pnpm exec playwright install chromium firefox webkit`이 필요합니다.

- **브라우저 없이** — `check:copy`(문구 문체) · `check:fixtures-copy`(형제 레포 원본과 사본 대조 — 형제 폴더에 두 레포가 있어야 합니다) · `check:server`(검사가 띄운 서버가 남지 않는지) · `check:proxy`(백엔드 넘김)
- **브라우저로** — `check:layout`(가로 넘침 · 겹침 · 잘림) · `check:a11y` · `check:a11y:dark`(axe · WCAG 2.2 AA) · `check:flow`(기능 흐름 · 세 엔진) · `check:theme` · `check:tokens` · `check:demo` · `capture` · `capture:dark` · `check:sentry` · `check:review-off` · `check:early-input`(웹킷) · `check:build-shell`
- **`pnpm gate` 밖(백엔드를 띄워야 하는 것)** — `check:backend-link` · `check:build-shell:backend` · `check:review-off:mispaired`. `node scripts/with-backend.mjs`로 백엔드를 띄운 채 돌립니다.

API 계약을 바꾸면 백엔드 레포의 원본을 먼저 고치고, 사본을 받은 뒤 `pnpm contract:types` · `pnpm lock:update`를 하고 `CHANGELOG.md`에 한 줄을 더합니다.

<details>
<summary>검사 명령 전체</summary>

| 명령                              | 보는 것                                                                       | 브라우저 | CI  |
| --------------------------------- | ----------------------------------------------------------------------------- | -------- | --- |
| `pnpm gate:fast`                  | 타입 · 린트 · 서식                                                            |          | ✓   |
| `pnpm check:residue`              | 안 쓰는 의존성 · 무시 파일 · 자리표시 · 점검 산출물이 git에 섞였는지          |          | ✓   |
| `pnpm check:terms`                | 화면 문구에 옛 용어가 다시 들어왔는지                                         |          | ✓   |
| `pnpm check:copy`                 | 화면 문구 문체(합니다체)                                                      |          |     |
| `pnpm check:audit`                | 운영 의존성 보안 감사                                                         |          | ✓   |
| `pnpm check:contract`             | 계약 ↔ 생성 타입(`lib/api/schema.d.ts`)                                       |          | ✓   |
| `pnpm check:lock`                 | 판정 표 잠금(계약 · 연기 테스트 해시 · `CHANGELOG.md` 마지막 기록)            |          | ✓   |
| `pnpm check:fixtures-copy`        | 계약 · 목 데이터 · 견본 그림이 형제 레포 원본과 바이트까지 같은지             |          |     |
| `pnpm smoke:api`                  | 목 API 판정 표(연산마다 응답 · 오류 · 계약 모양)                              |          | ✓   |
| `pnpm check:server`               | 검사 스크립트가 어떻게 죽어도 띄운 서버가 남지 않는지                         |          |     |
| `pnpm build`                      | 일반 빌드                                                                     |          | ✓   |
| `pnpm check:headers`              | 보안 응답 머리글(CSP · HSTS · noindex …)                                      |          | ✓   |
| `pnpm check:proxy`                | 백엔드 넘김 — 주소 노출 0 · 머리글 · 큰 본문 · 502                            |          |     |
| `pnpm check:build-shell`          | 빌드 판에서 로그인 뒤 셸이 열리는지                                           | ✓        |     |
| `pnpm check:early-input`          | 스크립트가 붙기 전 입력이 남는지(웹킷)                                        | ✓        |     |
| `pnpm check:layout`               | 폭마다 가로 넘침 · 겹침 · 잘림                                                | ✓        |     |
| `pnpm check:a11y`                 | 접근성(axe · 키보드 · 초점) — 라이트                                          | ✓        |     |
| `pnpm check:a11y:dark`            | 접근성 — 다크                                                                 | ✓        |     |
| `pnpm check:flow`                 | 기능 흐름(세 엔진)                                                            | ✓        |     |
| `pnpm check:theme`                | 화면 모드 전환                                                                | ✓        |     |
| `pnpm check:tokens`               | 색 토큰 대비(라이트 · 다크)                                                   | ✓        |     |
| `pnpm check:demo`                 | 데모 빌드 — 데모 띠 · 체험 관리자 · noindex · 회사 이름                       | ✓        |     |
| `pnpm check:sentry`               | 오류 추적 — 가짜 수신기로 이벤트가 가는지 · 개인정보가 실리지 않는지          | ✓        |     |
| `pnpm check:review-off`           | 일반 빌드에서 검토 모드(상태 스위치 · 검토 막대 · 견본 계정)가 꺼졌는지       | ✓        |     |
| `pnpm capture`                    | 화면 상태 캡처(`.captures/`)                                                  | ✓        |     |
| `pnpm capture:dark`               | 화면 상태 캡처 — 다크(`.captures/dark/`)                                      | ✓        |     |
| `pnpm gate`                       | 위 전부를 차례대로 — 수십 분 걸립니다                                         | ✓        |     |
| `pnpm check:backend-link`         | 백엔드 연결 — 쿠키 · 공유 비밀 · 첫 요청 지연(`pnpm gate` 밖)                 |          |     |
| `pnpm check:build-shell:backend`  | 일반 빌드 + 백엔드에서 로그인 뒤 셸이 열리는지(`pnpm gate` 밖)                | ✓        |     |
| `pnpm check:review-off:mispaired` | 검토 모드 백엔드와 잘못 짝지은 경우를 검토 꺼짐 검사가 잡는지(`pnpm gate` 밖) | ✓        |     |

</details>

## 구조

<details>
<summary>폴더 구조</summary>

```
app/(admin)/       로그인 뒤 화면(대시보드 · 견적 · 주문 · 결제 · 거래처 · 상품 · 문의 · 공지 · 통계 · 엑셀 · 관리자 · 감사 기록 …)
app/login/ · app/invite/   로그인 · 초대 수락(세션 없이 여는 화면)
app/api/admin/     목(mock) API — 백엔드 없이 화면을 돌릴 때 씁니다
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
docs/              화면 정리 · 업계 대조 · 데모 배포 · ADR · 스크린샷
Dockerfile         배포 이미지
```

</details>

## 핵심 결정(ADR)

| ADR                                                          | 결정                                                      |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| [0001](docs/adr/0001-disable-turbopack-scope-hoisting.md)    | 일반 빌드에서 Turbopack 모듈 합침을 끕니다(로그인 셸 500) |
| [0002](docs/adr/0002-proxy-fetch-forwarding-to-backend.md)   | 백엔드 연결을 rewrite에서 `proxy.ts`의 fetch 넘김으로     |
| [0003](docs/adr/0003-csv-only-excel-without-dependencies.md) | 엑셀은 CSV만 — 의존성 없이 BOM · RFC 4180                 |
| [0004](docs/adr/0004-inline-svg-charts-without-library.md)   | 차트 라이브러리 없이 인라인 SVG                           |
| [0005](docs/adr/0005-preserve-input-before-hydration.md)     | 스크립트가 붙기 전에 적은 입력을 잃지 않게                |
| [0006](docs/adr/0006-gate-ringing-record.md)                 | 게이트는 위반 주입으로 울려 본 뒤 믿습니다                |

## 배포

Google Cloud Run에 올립니다. 빌드와 배포는 **백엔드 레포 `deploy/`**의 스크립트가 맡고, 이 레포의 커밋된 소스와 `Dockerfile`로 이미지를 만듭니다. 절차 전체는 백엔드 레포 `deploy/README.md`에 있습니다.

| 값                               | 언제        | 뜻                                                                                                  |
| -------------------------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| `API_BACKEND_URL`                | 실행 때     | 백엔드 주소                                                                                         |
| `INTERNAL_SECRET`                | 실행 때     | 백엔드를 부를 때 싣는 공유 비밀(시크릿 저장소에서 · 서버에서만)                                     |
| `PORT`                           | 실행 때     | 듣는 포트(기본 8080 — Cloud Run이 줍니다)                                                           |
| `NEXT_PUBLIC_SENTRY_DSN`         | **빌드 때** | 오류 추적 주소(없으면 끔)                                                                           |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | **빌드 때** | 오류 추적 환경 이름(`staging` · `production`)                                                       |
| `DEPLOY_ENV`                     | **빌드 때** | 배포 환경 이름(`stg` · `prod`) — `Dockerfile`이 빌드 인자로 받지만 어드민 코드는 지금 읽지 않습니다 |

빌드 때 값은 이미지에 박히므로, 바꾸면 다시 빌드해야 합니다. 이미지만 따로 만들어 볼 때는 `docker build .`(Apple silicon에서 Cloud Run용이면 `--platform linux/amd64`)입니다. 데모는 Vercel에 올립니다([`docs/데모-배포.md`](docs/데모-배포.md)).

## 라이선스

[MIT](LICENSE)
