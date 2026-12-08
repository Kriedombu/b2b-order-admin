// 업무 목 상태 — 어드민 업무 연산(가입 승인 · 거래처 가격 · 견적서 · 입금 확인 · 주문 상태 …)이 바꾸는 자료. 플랫폼(세션 · 관리자 계정 · 감사 기록)은 따로(lib/mock/session.ts · admins.ts · audit.ts)
// 시작 자료는 사용자 웹 목 데이터의 사본(lib/mock/fixtures/data.json — 원본 ../b2b-order-web/lib/mock/fixtures/data.json · 1.10.0 — 정지 · 탈퇴 계정 · 공개 대상 · 견적 답 · 거절 · 차수 · 백엔드 시드와 같은 바이트).
//   id까지 같아야 한다(목의 데이터이자 백엔드 시드 — 세 레포의 약속). 원본이 바뀌면 다시 복사한다 — 바이트가 같은지 pnpm check:fixtures-copy
// 사용자 웹 목과는 다른 프로세스라 W1에서는 서로의 변경이 보이지 않는다(어드민에서 승인해도 사용자 웹 목은 그대로) — 이어지는 것은 W4b 백엔드부터
// 시각 · 번호를 만드는 규칙은 사용자 웹 lib/mock/store.ts와 같다(같은 자료가 같은 주문번호 · 기한으로 보이게): 목 데이터의 시각은 「처음으로 돌린 때부터 며칠」(음수 = 과거)
// 라우트 핸들러와 서버 화면은 번들이 달라도 한 프로세스다 — 같은 상태를 보도록 globalThis에 둔다. 목 리셋(POST /api/admin/review/reset)이면 처음으로
// 사용자 웹 목에만 있는 것(장바구니 · 견적함 · 보낸 메일 · 시계)은 가져오지 않는다 — 어드민 화면이 읽지 않는다
// 가입 신청 덧칸(signups) · 세금계산서 정보(taxInfos) · 배너 노출 · 답변 고친 때도 같은 목 데이터에서(사용자 웹이 합침 — CC-13 · CC-28 · CC-31 · UW-04)
import { guardBackendMode } from "@/lib/mock/guard"
import fixture from "@/lib/mock/fixtures/data.json"
import { totalsOf } from "@/lib/b2b"
import type {
  AccountStatus,
  Address,
  Agreement,
  BankAccount,
  Category,
  Claim,
  Company,
  Manager,
  OrderLine,
  OrderHistoryEvent,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Permissions,
  Settings,
  TaxInfo,
  Totals,
} from "@/lib/api/types"

export type StoredGrade = { id: string; name: string; permissions: Permissions }

export type StoredAccount = {
  id: string
  email: string
  status: AccountStatus
  rejectReason: string | null
  grade: string | null
  company: Company
  manager: Manager
  /** 거래처 할인율(A5 둘째) — 0이면 없음 */
  discountRate: number
  /** 판매 가능 상품(A4) */
  offer: { all: true; except: string[] } | { categories: string[] }
  /** 거래처 상품별 공급가(A5 첫째) — 상품 id → 묶음 가격 */
  contractPrices: Record<string, number>
  /** 검토 막대에 보이는 짧은 설명(계약 밖) */
  short: string
  story: string
  /** 가격 조건 판 번호(계약 1.8.0 AccountDetail.pricingVersion · 라-11) — setAccountPricing이 바꿀 때마다 1 올린다. 목 데이터 사본에는 없어 시작 때 1 */
  pricingVersion: number
  /** 정지 사유 · 시각(1.10.0 · 8-① — status suspended일 때만 · 목 데이터의 정지 계정(acc-gaon)은 suspension.at 며칠 전) */
  suspension?: { reason: string; at: string } | null
}

/** 저장한 취소 · 반품 요청 — 환불 계좌는 전체 번호(응답은 가린다 · 계약 1.8.0 RefundAccount · B09) */
export type StoredClaim = Omit<Claim, "refundAccount"> & {
  refundAccount: BankAccount | null
}

/** 가입 신청의 덧칸(목 데이터 signups) — 계정 id마다 */
export type SignupMeta = {
  appliedAt: string
  bizCert: { name: string; size: number; contentType: string }
  /** 다시 신청한 건의 지난 반려 사유(A2) */
  previousRejectReason: string | null
}

export type StoredProduct = {
  id: string
  sku: string
  name: string
  categoryId: string
  spec: string
  material: string
  description: string
  pack: { per: number; unit: string }
  moq: number
  step: number
  /** 기본가 — 묶음 하나 · 부가세 별도 */
  listPrice: number
  /** 재고 수(묶음) — 거래처 화면에는 있음 · 적음 · 없음만(A21) */
  stockQty: number
  /** 이 수 이하면 「적음」 */
  lowStock: number
  isNew: boolean
  isPick: boolean
  returnable: boolean
  discontinued: boolean
  /** 사진 키(관리자가 정한 순서 — 계약 1.4.0). 견본 파일은 public/mock-images/p/<키>/(사용자 웹 원본의 사본) */
  images: string[]
  /** 대표 사진 키(계약 1.5.0 — 순서와 따로 · images 안의 키) — 사진이 없으면 null */
  cover: string | null
  /** 공개 대상(계약 1.10.0 · 요청서 2) — all 전체(기본 · 결정 ③) · selected 고른 거래처만 */
  audience: "all" | "selected"
  /** 공개 대상 거래처 id(selected일 때 1-200곳 · all이면 빈 목록) */
  audienceAccounts: string[]
}

export type StoredOrder = {
  id: string
  number: string
  accountId: string
  status: OrderStatus
  placedAt: string
  /** 얼린 줄(A37) */
  lines: OrderLine[]
  totals: Totals
  shipping: Address
  memo: string | null
  /** 단가 근거 — admin은 관리자 일괄 등록(1.10.0 · 요청서 3) */
  priceSource: "cart" | "quote" | "admin"
  /** 주문을 만든 관리자 이름(일괄 등록 · 1.10.0) — 거래처가 낸 주문은 없음 */
  createdBy?: string | null
  quoteId: string | null
  payment: {
    method: PaymentMethod
    status: PaymentStatus
    paidAt: string | null
    failReason: string | null
    /** 결제 기한(A40) — 입금 대기 동안만 의미가 있다 */
    deadline: string
    /** 환불을 끝낸 때(MA14 — 순매출은 처리한 날에 뺀다 · 어드민만 · 목 데이터의 환불 완료는 날을 모른다) */
    refundedAt: string | null
    /** 환불을 처리한 관리자 이름(1.10.0 · R18 — 무통장 「환불 완료」 · 카드 취소를 누른 사람) */
    refundedBy: string | null
  }
  shipment: {
    carrier: string
    trackingNo: string
    trackingUrl: string
    shippedAt: string
  } | null
  claim: StoredClaim | null
  /** 이력 — event 없으면 상태 바뀜(1.10.0 마-11 · 송장 고침 · 요청 거절 · 환불은 상태 밖의 일 — status는 그 일 뒤 주문 상태) */
  history: { status: OrderStatus; at: string; event?: OrderHistoryEvent }[]
  agreements: Agreement[]
  /** 담당자 메모(MA26 — 거래처에게는 안 보인다 · 어드민만 · 계약 변경 CC-09) */
  staffMemo: string | null
}

export type StoredQuote = {
  id: string
  number: string
  accountId: string
  /** expired는 저장하지 않는다 — 조회 때 validUntil로 계산 · rejected 담당자가 거절(1.10.0 · 9-①) · withdrawn 거래처가 거둠(9-③ — 사용자 웹 연산 · 목 데이터 qt-08) */
  status: "requested" | "offered" | "converted" | "rejected" | "withdrawn"
  /** 거절 사유(1.10.0 · rejected일 때) */
  rejectReason: string | null
  /** 마지막으로 보낸 담당자 답(1.10.0 · 9-② — 판마다 덮는다) */
  reply: string | null
  requestedAt: string
  memo: string | null
  validUntil: string | null
  orderId: string | null
  /** 거래처가 이 견적을 다시 요청해 만든 견적이면 원래 견적(1.11.0 · 가 — 목 데이터는 없음 · 시험 도구 requoteForReview가 만든다) */
  previousQuoteId: string | null
  lines: {
    productId: string
    quantity: number
    quotedPackPrice: number | null
    /** 요청 때 품목 사본(1.12.0 · 가 — 백엔드 quote_lines sku · name · spec · pack). 목 데이터 견적은 처음 상태를 만들 때의 상품 값(백엔드 0024가 기존 줄을 지금 값으로 채운 것과 같다) */
    snap: {
      sku: string
      name: string
      spec: string
      pack: { per: number; unit: string }
    }
  }[]
  /** 보낸 이력(오래된 판부터 저장 — 어드민만 · W2 사용자 판정). 목 데이터에서 이미 보낸 견적은 사람을 몰라 null · 보낸 때 · 판 수는 목 데이터 offered · revision · previousTotal(offersOf — 백엔드 시드와 같다) */
  offers: {
    sentAt: string | null
    sentBy: string | null
    validUntil: string
    /** 그 판과 함께 보낸 답(1.11.0 · 나 — 보낼 때 넣는다). 목 데이터의 판은 없음(undefined — 읽을 때 마지막 판만 견적의 답) */
    reply?: string | null
    lines: { productId: string; quotedPackPrice: number }[]
  }[]
}

export type StoredBanner = {
  id: string
  title: string
  sub: string | null
  href: string
  /** 거래처 홈에 노출(MA16 — 어드민만 · 사용자 웹 목 데이터에는 없어 처음은 모두 노출) */
  visible: boolean
}

export type StoredNotice = {
  id: string
  title: string
  body: string
  publishedAt: string
  pinned: boolean
}

export type StoredFaq = {
  id: string
  category: string
  question: string
  answer: string
}

export type StoredInquiry = {
  id: string
  accountId: string
  subject: string
  body: string
  productId: string | null
  orderId: string | null
  createdAt: string
  answer: string | null
  answeredAt: string | null
  /** 보낸 답변을 고친 때(MQ12 — 어드민만) */
  answerEditedAt: string | null
}

// ── 시간(A40 — 한국 시간 · 달력 날) ─────────────────────────
const DAY = 86_400_000
const KST = 9 * 3_600_000 // 한국은 일광 절약 시간이 없다(고정 +09:00)

/** 시각(ms)이 든 한국 날짜에 days를 더한 날의 24:00(= 다음 날 00:00 KST) */
export function endOfKstDay(ms: number, days: number): number {
  const local = new Date(ms + KST)
  const midnight = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + days + 1
  )
  return midnight - KST
}

/** 한국 날짜 yymmdd(주문 · 견적 번호) */
export function kstYymmdd(ms: number): string {
  return new Date(ms + KST).toISOString().slice(2, 10).replaceAll("-", "")
}

/** 택배사 → 조회 페이지(A15 — 연동 없이 링크만). 사용자 웹 목과 같은 표(각 택배사 첫 화면 주소 — 송장 조회 화면의 정확한 주소는 확인하지 않았다 · 추정) */
export const CARRIERS: Record<string, string> = {
  CJ대한통운: "https://www.cjlogistics.com",
  한진택배: "https://www.hanjin.com",
  롯데택배: "https://www.lotteglogis.com",
  우체국택배: "https://service.epost.go.kr",
}

type FixtureQuote = (typeof fixture.quotes)[number]

/** 견적서 판들(1.10.0) — 마지막 판 = 목 견적 줄 단가 · 보낸 때 = 목 offered(며칠). 차수(revision)가 2 이상이면 앞 판을 만든다:
 *  앞 판 합계(previousTotal)가 되게 첫 줄 단가만 바꾼 판. 백엔드 src/seed.ts offersOf와 같은 규칙(같은 시드가 같은 이력으로 보이게) */
function offersOf(
  q: FixtureQuote,
  vatRate: number,
  t0: number
): StoredQuote["offers"] {
  if (q.validUntil == null || q.lines.some((l) => l.quotedPackPrice == null))
    return []
  const last = {
    sentAt:
      q.offered == null ? null : new Date(t0 + q.offered * DAY).toISOString(),
    sentBy: null,
    validUntil: new Date(endOfKstDay(t0 + q.validUntil * DAY, 0)).toISOString(),
    lines: q.lines.map((l) => ({
      productId: l.productId,
      quotedPackPrice: l.quotedPackPrice as number,
    })),
  }
  const revision = Math.max(1, q.revision ?? 1)
  if (revision === 1 || q.previousTotal == null)
    return Array.from({ length: revision }, () => structuredClone(last))
  // 앞 판 공급가 합계 — 부가세를 더해 previousTotal이 되는 값
  const prevTotal = q.previousTotal
  const guess = Math.floor(prevTotal / (1 + vatRate))
  const subtotal = [0, 1, -1, 2, -2, 3, -3]
    .map((d) => guess + d)
    .find(
      (sub) =>
        totalsOf([{ packPrice: sub, quantity: 1 }], vatRate).total === prevTotal
    )
  const first = q.lines[0]!
  const now = q.lines.reduce(
    (a, l) => a + (l.quotedPackPrice as number) * l.quantity,
    0
  )
  const diff = subtotal == null ? NaN : subtotal - now
  if (!Number.isInteger(diff / first.quantity))
    throw new Error(
      `목 견적 ${q.id} — 앞 판 합계 ${prevTotal}를 첫 줄 단가로 맞출 수 없다(목 데이터를 확인)`
    )
  const prev = {
    ...last,
    sentAt: null,
    lines: last.lines.map((l, i) =>
      i === 0
        ? { ...l, quotedPackPrice: l.quotedPackPrice + diff / first.quantity }
        : { ...l }
    ),
  }
  return [
    ...Array.from({ length: revision - 1 }, () => structuredClone(prev)),
    last,
  ]
}

type State = {
  settings: Settings
  grades: StoredGrade[]
  categories: Omit<Category, "count">[]
  accounts: StoredAccount[]
  signupMeta: Map<string, SignupMeta>
  /** 세금계산서 발행용 정보(거래처가 적는다 — A17) · 계정 id마다 */
  taxInfo: Map<string, TaxInfo>
  products: StoredProduct[]
  banners: StoredBanner[]
  orders: StoredOrder[]
  quotes: StoredQuote[]
  notices: StoredNotice[]
  faqs: StoredFaq[]
  inquiries: StoredInquiry[]
  /** 올린 사진의 바이트(1.4.0 — 키마다 두 크기). 견본 키의 파일은 public/mock-images(정적) · 목 그림 주소 app/mock-media */
  imageFiles: Map<string, { small: Uint8Array; large: Uint8Array }>
  /** 뺀 사진의 삭제 큐(백엔드 image_delete_queue 꼴 — 목은 적기만 · 지우는 정리 작업은 백엔드가 시험 시계로 잰다) */
  imageDeleteQueue: { key: string; dueAt: string; reason: "detached" }[]
  /** 교체한 사업자등록증(1.11.0 · 아 — 계정 id마다 · 가입 때 파일보다 앞선다 · 옛 파일은 지우지 않는 백엔드와 달리 목은 마지막 것만) */
  bizCertReplaced: Map<
    string,
    { fileId: string; name: string; contentType: string; bytes: Uint8Array }
  >
}

function initial(): State {
  const t0 = Date.now()
  const at = (days: number) => new Date(t0 + days * DAY).toISOString()
  const settings = structuredClone(fixture.settings) as Settings
  const D = settings.transferDeadlineDays
  const orders: StoredOrder[] = fixture.orders.map((o, i) => {
    const placed = t0 + o.at * DAY
    return {
      id: o.id,
      number: `${kstYymmdd(placed)}-${String(i + 1).padStart(4, "0")}`,
      accountId: o.accountId,
      status: o.status as OrderStatus,
      placedAt: at(o.at),
      lines: structuredClone(o.lines),
      totals: structuredClone(o.totals),
      shipping: structuredClone(o.shipping),
      memo: o.memo,
      priceSource: o.priceSource as "cart" | "quote",
      quoteId: o.quoteId,
      payment: {
        method: o.payment.method as PaymentMethod,
        status: o.payment.status as PaymentStatus,
        paidAt: o.payment.paidAt == null ? null : at(o.payment.paidAt),
        failReason: o.payment.failReason,
        deadline: new Date(endOfKstDay(placed, D)).toISOString(),
        refundedAt: null,
        refundedBy: null,
      },
      shipment: o.shipment && {
        carrier: o.shipment.carrier,
        trackingNo: o.shipment.trackingNo,
        trackingUrl: CARRIERS[o.shipment.carrier] ?? "",
        shippedAt: at(o.shipment.at),
      },
      claim: o.claim && {
        kind: o.claim.kind as Claim["kind"],
        reason: o.claim.reason,
        refundAccount: o.claim.refundAccount as BankAccount | null,
        requestedAt: at(o.claim.at),
        // 목 데이터의 요청은 모두 거래처가 낸 것(담당자 취소는 계약 1.8.0 adminCancelOrder가 만든다 — Q09)
        requestedBy: "dealer",
      },
      history: o.history.map(([status, d]) => ({
        status: status as OrderStatus,
        at: at(d as number),
      })),
      agreements: o.agreements as Agreement[],
      staffMemo: null,
    }
  })
  const quotes: StoredQuote[] = fixture.quotes.map((q, i) => ({
    id: q.id,
    number: `Q${kstYymmdd(t0 + q.at * DAY)}-${String(i + 1).padStart(3, "0")}`,
    accountId: q.accountId,
    status: q.status as StoredQuote["status"],
    requestedAt: at(q.at),
    memo: q.memo,
    validUntil:
      q.validUntil == null
        ? null
        : new Date(endOfKstDay(t0 + q.validUntil * DAY, 0)).toISOString(),
    orderId: q.orderId,
    previousQuoteId: null,
    // 담당자 답 · 거절 사유(1.10.0 — 목 데이터 qt-07 · qt-06)
    rejectReason: q.rejectReason ?? null,
    reply: q.reply ?? null,
    lines: q.lines.map((l) => {
      const p = fixture.products.find((x) => x.id === l.productId)!
      return {
        ...structuredClone(l),
        snap: {
          sku: p.sku,
          name: p.name,
          spec: p.spec,
          pack: { per: p.pack.per, unit: p.pack.unit },
        },
      }
    }),
    offers: offersOf(q, settings.vatRate, t0),
  }))
  return {
    settings,
    grades: structuredClone(fixture.grades),
    categories: structuredClone(fixture.categories),
    accounts: (
      structuredClone(fixture.accounts) as unknown as Omit<
        StoredAccount,
        "pricingVersion"
      >[]
    ).map((a) => {
      // 정지(1.10.0 · 8-①) — 목 데이터의 시각은 며칠(음수 = 과거)
      const sus = (a as { suspension?: { reason: string; at: number } | null })
        .suspension
      return {
        ...a,
        // 우편번호(1.10.0 · 정책 ⑪) — 사용자 웹 목 데이터에 없는 옛 계정은 null
        company: { ...a.company, zip: a.company.zip ?? null },
        suspension: sus ? { reason: sus.reason, at: at(sus.at) } : null,
        pricingVersion: 1,
      }
    }),
    signupMeta: new Map(
      Object.entries(fixture.signups).map(([id, m]) => [
        id,
        {
          appliedAt: at(m.appliedAt),
          bizCert: { ...m.bizCert },
          previousRejectReason: m.previousRejectReason,
        },
      ])
    ),
    taxInfo: new Map(
      Object.entries(structuredClone(fixture.taxInfos)) as [string, TaxInfo][]
    ),
    // 공개 대상(1.10.0 · 요청서 2) — 목 데이터에 없으면 「전체」(tp-0330은 고른 거래처만 — 다온)
    products: (
      structuredClone(fixture.products) as (Omit<
        StoredProduct,
        "audience" | "audienceAccounts"
      > & { audience?: string; audienceAccountIds?: string[] })[]
    ).map(({ audience, audienceAccountIds, ...p }) => ({
      ...p,
      audience:
        audience === "selected" ? ("selected" as const) : ("all" as const),
      audienceAccounts:
        audience === "selected" ? [...(audienceAccountIds ?? [])] : [],
    })),
    banners: structuredClone(fixture.banners),
    orders,
    quotes,
    notices: fixture.notices.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      publishedAt: at(n.at),
      pinned: n.pinned,
    })),
    faqs: structuredClone(fixture.faqs),
    inquiries: fixture.inquiries.map((q) => ({
      id: q.id,
      accountId: q.accountId,
      subject: q.subject,
      body: q.body,
      productId: q.productId,
      orderId: q.orderId,
      createdAt: at(q.at),
      answer: q.answer,
      answeredAt: q.answeredAt == null ? null : at(q.answeredAt),
      answerEditedAt: q.answerEditedAt == null ? null : at(q.answerEditedAt),
    })),
    imageFiles: new Map(),
    imageDeleteQueue: [],
    bizCertReplaced: new Map(),
  }
}

const g = globalThis as unknown as { __b2bAdminMockState?: State }

export function state(): State {
  guardBackendMode("state")
  g.__b2bAdminMockState ??= initial()
  return g.__b2bAdminMockState
}

/** 업무 목 리셋 — 목 리셋(POST /api/admin/review/reset)이 플랫폼 리셋(resetPlatform)과 함께 부른다 */
export function resetState() {
  guardBackendMode("resetState")
  g.__b2bAdminMockState = initial()
}
