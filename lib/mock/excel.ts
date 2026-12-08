// 목 엑셀(M12 · R37 · 검수 2-7 · MA13 · MA25 · MA27) — CSV만(사용자 확인 2026-10-24). 계약 adminPreviewProductUpload · adminApplyProductUpload ·
// adminExportProducts · adminExportOrders
//  - 상품 올리기: 머리 줄은 양식 그대로(이름 · 순서 — MR07) · 품번으로 맞춤(있으면 고치기 · 없으면 새로) · 빈 칸은 바꾸지 않음 · 새 상품은 필수 칸 모두 ·
//    MOQ는 주문 단위의 배수(A6) · 분류는 이름 · 판매는 「판매」 · 「중지」 · 파일 안 같은 품번 두 번은 뒤 줄이 오류.
//    미리 보기는 바꾸지 않고 token을 준다 → 반영(token) — 오류 줄이 하나라도 있으면 반영하지 않는다(MA27) · 미리 보기 뒤 상품이 바뀌었거나 10분이 지나면 409
//  - 상품 내려받기: 상품 목록의 거르기 그대로 · 올리기와 같은 머리 줄. 주문 내려받기: 개인정보(받는 분 · 연락처 · 주소)라 최고 관리자만 + 비밀번호 다시 확인(MA25 · MA01)
//  - 검토 상태: 미리 보기 error
import { guardBackendMode } from "@/lib/mock/guard"
import { randomBytes } from "node:crypto"

import type {
  OrderExportRequest,
  ProductQuery,
  ProductUploadPreview,
  ProductUploadResult,
  Problem,
  UploadRejected,
} from "@/lib/api/types"
import {
  ORDER_CSV_HEADERS,
  josa,
  orderStatusLabel,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  PRODUCT_CSV_HEADERS,
  SALE_CSV,
  SKU_PATTERN,
  UPLOAD_MAX_BYTES,
  UPLOAD_MAX_ROWS,
} from "@/lib/b2b"
import { asText, fileSafe, parseCsv, toCsv } from "@/lib/csv"
import { formatDateTime } from "@/lib/format"

import { record } from "./audit"
import { importForbidden } from "./import-engine"
import { badRequest, failure, invalid, type BizState } from "./biz"
import { listProducts } from "./catalog"
import { once, ok, okFile, problem, type MockResponse } from "./http"
import { enter, passReauth } from "./session"
import { state, type StoredProduct } from "./store"
import { listOrders } from "./trade"

const TOKEN_MS = 10 * 60_000

/** 미리 보기 결과 — 반영할 때 다시 쓴다(같은 프로세스 · 목 리셋이면 사라진다) */
type Pending = {
  /** 만든 관리자(1.10.0 — 반영은 만든 관리자만 · 아니면 403 IMPORT_FORBIDDEN) */
  owner: string
  at: number
  /** 미리 보기 때 상품 자료 — 반영 때 달라졌으면 409 */
  snapshot: string
  hasErrors: boolean
  creates: StoredProduct[]
  updates: {
    id: string
    next: Partial<StoredProduct>
    changes: { label: string; from: string | null; to: string }[]
  }[]
}
const g = globalThis as unknown as { __adminUploads?: Map<string, Pending> }
const uploads = () => {
  guardBackendMode("uploads")
  return (g.__adminUploads ??= new Map<string, Pending>())
}
// 사진(images — 1.4.0 · 대표 cover — 1.5.0)은 빼고 본다 — 사진만 바꿔도 반영이 409가 되지 않게(백엔드가 products에 칸을 더하지 않은 까닭 · 설계안 §1 ②)
const snapshotOf = () =>
  JSON.stringify(
    state().products.map((p) => ({ ...p, images: undefined, cover: undefined }))
  )

/** 수식 주입 막이(내려받을 때 붙인 ')를 떼고 앞뒤 빈칸을 뺀다 */
const clean = (v: string | undefined) => {
  const t = (v ?? "").trim()
  return /^'[=+\-@\t\r]/.test(t) ? t.slice(1) : t
}

type Col = (typeof PRODUCT_CSV_HEADERS)[number]

/** 한 줄 → 새 상품 · 고칠 칸 · 바뀌는 것 · 오류 */
function readRow(
  cells: Record<Col, string>,
  base: StoredProduct | undefined
): {
  next: Partial<StoredProduct>
  changes: { label: string; from: string | null; to: string }[]
  errors: string[]
} {
  const s = state()
  const errors: string[] = []
  const next: Partial<StoredProduct> = {}
  const need = (c: Col) => {
    if (!base && !cells[c])
      errors.push(`「${c}」 칸이 비었습니다 — 새 상품은 채워야 합니다.`)
    return cells[c]
  }
  const text = (c: Col, key: "name" | "spec" | "material", max: number) => {
    const v = key === "material" ? cells[c] : need(c)
    if (!v) return
    // 바뀌지 않은 값은 다시 재지 않는다(목 데이터 · 예전 규칙으로 들어간 값이 내려받기 → 올리기 왕복을 막지 않게)
    if (base && v === base[key]) return
    if (v.length > max)
      errors.push(`${josa(`「${c}」`, "은/는")} ${max}자까지입니다.`)
    else next[key] = v
  }
  const int = (
    c: Col,
    key: "moq" | "step" | "listPrice" | "stockQty" | "lowStock",
    min: number
  ) => {
    const v = need(c)
    if (!v) return
    const n = Number(v.replaceAll(",", ""))
    if (!Number.isInteger(n) || n < min)
      errors.push(
        `${josa(`「${c}」`, "은/는")} ${min} 이상 정수로 넣어 주십시오(지금 「${v}」).`
      )
    else next[key] = n
  }
  text("품명", "name", 100)
  const cat = need("분류")
  if (cat) {
    const found = s.categories.find((x) => x.name === cat)
    if (!found)
      errors.push(
        `분류 ${josa(`「${cat}」`, "이/가")} 없습니다 — ${s.categories.map((x) => x.name).join(" · ")} 가운데 하나로 넣거나 분류 화면에서 먼저 더하십시오.`
      )
    else next.categoryId = found.id
  }
  text("규격", "spec", 60)
  text("재질", "material", 60)
  const per = need("묶음 낱개 수")
  const unit = need("낱개 이름")
  if (per || unit) {
    const n = Number((per || String(base?.pack.per ?? "")).replaceAll(",", ""))
    const u = unit || base?.pack.unit || ""
    if (!Number.isInteger(n) || n < 1)
      errors.push("「묶음 낱개 수」는 1 이상 정수로 넣어 주십시오.")
    else if (!u || u.length > 10)
      errors.push("「낱개 이름」을 10자까지 넣어 주십시오(개 · 장 · 롤 …).")
    else next.pack = { per: n, unit: u }
  }
  int("MOQ", "moq", 1)
  int("주문 단위", "step", 1)
  int("기본가", "listPrice", 1)
  int("재고", "stockQty", 0)
  int("적음 기준", "lowStock", 0)
  const sale = cells["판매"]
  if (sale) {
    if (sale === SALE_CSV.selling) next.discontinued = false
    else if (sale === SALE_CSV.discontinued) next.discontinued = true
    else
      errors.push(
        `「판매」는 「${SALE_CSV.selling}」 또는 「${SALE_CSV.discontinued}」입니다(지금 「${sale}」).`
      )
  }
  const moq = next.moq ?? base?.moq
  const step = next.step ?? base?.step
  if (moq !== undefined && step !== undefined && moq % step !== 0)
    errors.push(
      `${josa(`MOQ ${moq}`, "은/는")} 주문 단위 ${step}의 배수여야 합니다.`
    )

  // 바뀌는 것(고치기만 — 같은 값은 빼고)
  const changes: { label: string; from: string | null; to: string }[] = []
  if (base) {
    const show = (k: keyof StoredProduct, v: unknown) =>
      k === "categoryId"
        ? (s.categories.find((x) => x.id === v)?.name ?? String(v))
        : k === "pack"
          ? `${(v as StoredProduct["pack"]).per}${(v as StoredProduct["pack"]).unit}`
          : k === "discontinued"
            ? v
              ? SALE_CSV.discontinued
              : SALE_CSV.selling
            : String(v)
    const LABEL: Partial<Record<keyof StoredProduct, string>> = {
      name: "품명",
      categoryId: "분류",
      spec: "규격",
      material: "재질",
      pack: "묶음",
      moq: "MOQ",
      step: "주문 단위",
      listPrice: "기본가",
      stockQty: "재고",
      lowStock: "적음 기준",
      discontinued: "판매",
    }
    for (const k of Object.keys(next) as (keyof StoredProduct)[]) {
      if (JSON.stringify(next[k]) === JSON.stringify(base[k])) {
        delete next[k]
        continue
      }
      changes.push({
        label: LABEL[k] ?? k,
        from: show(k, base[k]),
        to: show(k, next[k]),
      })
    }
  }
  return { next, changes, errors }
}

/** POST /admin/excel/products/preview — 200 · 400 · 422(file) */
export function previewProductUpload(
  cookie: string | undefined,
  body: unknown,
  st?: BizState
): MockResponse<ProductUploadPreview, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const b = (body ?? {}) as { csv?: unknown }
  if (typeof b.csv !== "string")
    return badRequest("파일 내용(csv)을 글로 보내 주십시오.")
  const file = (message: string) => invalid([{ field: "file", message }])
  if (b.csv.length > UPLOAD_MAX_BYTES)
    return file("파일이 1MB를 넘습니다. 나눠서 올려 주십시오.")
  let rows: string[][]
  try {
    rows = parseCsv(b.csv)
  } catch (err) {
    return file(
      `CSV를 읽지 못했습니다 — ${(err as Error).message}. 내려받은 양식에 맞춰 다시 저장해 주십시오.`
    )
  }
  if (!rows.length)
    return file("빈 파일입니다. 양식의 머리 줄과 상품 줄을 넣어 주십시오.")
  const head = rows[0].map((x) => x.trim())
  if (
    head.length !== PRODUCT_CSV_HEADERS.length ||
    head.some((h, i) => h !== PRODUCT_CSV_HEADERS[i])
  )
    return file(
      `머리 줄이 양식과 다릅니다 — 「${PRODUCT_CSV_HEADERS.join(",")}」 그대로(이름 · 순서) 두십시오. 상품 내려받기로 양식을 받을 수 있습니다.`
    )
  const lines = rows.slice(1)
  if (!lines.length)
    return file("상품 줄이 없습니다. 머리 줄 아래에 상품을 넣어 주십시오.")
  if (lines.length > UPLOAD_MAX_ROWS)
    return file(
      `상품 줄이 ${UPLOAD_MAX_ROWS}줄을 넘습니다. 나눠서 올려 주십시오.`
    )

  const s = state()
  const seen = new Set<string>()
  const out: ProductUploadPreview["rows"] = []
  const creates: StoredProduct[] = []
  const updates: Pending["updates"] = []
  lines.forEach((r, i) => {
    const line = i + 2
    const cells = Object.fromEntries(
      PRODUCT_CSV_HEADERS.map((h, j) => [h, clean(r[j])])
    ) as Record<Col, string>
    const sku = cells["품번"].toUpperCase()
    const errors: string[] = []
    if (r.length !== PRODUCT_CSV_HEADERS.length)
      errors.push(
        `칸이 ${r.length}개입니다 — 양식은 ${PRODUCT_CSV_HEADERS.length}칸입니다(쉼표가 든 글은 큰따옴표로 감싸 주십시오).`
      )
    if (!SKU_PATTERN.test(sku))
      errors.push("품번은 대문자 둘 · 하이픈 · 숫자 넷입니다(예: BX-0101).")
    else if (seen.has(sku))
      errors.push(
        `${josa(`품번 ${sku}`, "이/가")} 파일 안에 두 번 있습니다 — 한 줄로 합쳐 주십시오.`
      )
    seen.add(sku)
    const base = s.products.find((p) => p.sku === sku)
    const read = errors.length
      ? { next: {}, changes: [], errors: [] }
      : readRow(cells, base)
    errors.push(...read.errors)
    const kind = errors.length
      ? "error"
      : !base
        ? "new"
        : read.changes.length
          ? "update"
          : "same"
    out.push({
      line,
      sku: sku || "(없음)",
      kind,
      changes: read.changes,
      errors,
    })
    if (kind === "new")
      creates.push({
        id: sku.toLowerCase(),
        sku,
        material: "",
        description: "",
        isNew: false,
        isPick: false,
        returnable: true,
        discontinued: false,
        images: [],
        cover: null,
        // 새 상품의 공개 대상은 전체(1.10.0 계약 adminPreviewProductUpload)
        audience: "all",
        audienceAccounts: [],
        ...read.next,
      } as StoredProduct)
    if (kind === "update")
      updates.push({ id: base!.id, next: read.next, changes: read.changes })
  })
  const counts = {
    new: out.filter((x) => x.kind === "new").length,
    update: out.filter((x) => x.kind === "update").length,
    same: out.filter((x) => x.kind === "same").length,
    error: out.filter((x) => x.kind === "error").length,
  }
  const token = randomBytes(12).toString("base64url")
  uploads().set(token, {
    owner: e.me.id,
    at: Date.now(),
    snapshot: snapshotOf(),
    hasErrors: counts.error > 0,
    creates,
    updates,
  })
  return ok({ token, rows: out, counts })
}

/** POST /admin/excel/products/apply — 200 · 400 · 403 IMPORT_FORBIDDEN(1.10.0) · 409 UPLOAD_STALE · UPLOAD_HAS_ERRORS */
export function applyProductUpload(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<ProductUploadResult, UploadRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key)
    return problem(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "요청 키가 없습니다",
      "반영은 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
    )
  const b = (body ?? {}) as { token?: unknown }
  if (typeof b.token !== "string")
    return badRequest("미리 보기 token을 보내 주십시오.")
  return once<ProductUploadResult, UploadRejected | Problem>(
    `upload:${e.me.id}`,
    key,
    b,
    () => {
      const p = uploads().get(b.token as string)
      // 반영은 만든 관리자만(1.10.0 — 가져오기 엔진과 같은 규칙 · 백엔드와 같은 차례: 지남보다 먼저)
      if (p && p.owner !== e.me.id) return importForbidden()
      if (!p || Date.now() - p.at > TOKEN_MS || p.snapshot !== snapshotOf())
        return problem(
          409,
          "UPLOAD_STALE",
          "미리 보기가 지났습니다",
          "미리 보기 뒤 상품이 바뀌었거나 10분이 지났습니다. 파일을 다시 올려 미리 보기를 확인한 뒤 반영하십시오."
        ) as MockResponse<never, UploadRejected>
      if (p.hasErrors)
        return problem(
          409,
          "UPLOAD_HAS_ERRORS",
          "오류 줄이 있어 반영하지 않았습니다",
          "오류 줄이 하나라도 있으면 아무 줄도 반영하지 않습니다. 파일을 고쳐 다시 올려 주십시오."
        ) as MockResponse<never, UploadRejected>
      const s = state()
      for (const c of p.creates) s.products.push(structuredClone(c))
      for (const u of p.updates) {
        const prod = s.products.find((x) => x.id === u.id)
        if (!prod) continue
        // 상품마다 바뀐 것을 감사 기록에 — 기본가는 따로(MA03 · MQ08 「가격 변경 이력은 감사 기록으로」)
        const target = {
          type: "product",
          id: prod.id,
          label: `${prod.sku} ${prod.name}`,
        }
        const price = u.changes.find((c) => c.label === "기본가")
        if (price)
          record(
            e.me,
            "product.price",
            target,
            `기본가 ${price.from}원 → ${price.to}원(엑셀 올리기)`
          )
        const rest = u.changes.filter((c) => c.label !== "기본가")
        if (rest.length)
          record(
            e.me,
            "product.update",
            target,
            `${rest.map((c) => `${c.label} ${c.from} → ${c.to}`).join(" · ")}(엑셀 올리기)`
          )
        Object.assign(prod, structuredClone(u.next))
      }
      for (const c of p.creates)
        record(
          e.me,
          "product.create",
          { type: "product", id: c.id, label: `${c.sku} ${c.name}` },
          "상품을 만듦(엑셀 올리기)"
        )
      uploads().delete(b.token as string)
      record(
        e.me,
        "excel.upload",
        { type: "product", id: "upload", label: "상품 올리기" },
        `상품 올리기 반영 — 새로 ${p.creates.length}개 · 고침 ${p.updates.length}개`
      )
      return ok({ created: p.creates.length, updated: p.updates.length })
    }
  )
}

/** 목록 연산을 쪽마다 불러 거르기 그대로 모두 모은다 */
function allPages<T>(
  get: (page: number) => MockResponse<{ items: T[]; total: number }>
): MockResponse<T[]> {
  const out: T[] = []
  for (let page = 1; ; page++) {
    const r = get(page)
    if (!r.ok) return r as MockResponse<never>
    out.push(...r.body.items)
    if (out.length >= r.body.total || !r.body.items.length) return ok(out)
  }
}

/** GET /admin/excel/products — CSV(거르기 그대로) */
export function exportProducts(
  cookie: string | undefined,
  query: ProductQuery
): MockResponse<string> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  const r = allPages((page) =>
    listProducts(cookie, { ...query, page, size: 100, sort: "sku" })
  )
  if (!r.ok) return r as MockResponse<never>
  const s = state()
  const rows = r.body.map((p) => {
    const sp = s.products.find((x) => x.id === p.id)!
    return [
      p.sku,
      p.name,
      p.categoryName,
      p.spec,
      p.material,
      p.pack.per,
      p.pack.unit,
      p.moq,
      p.step,
      p.listPrice,
      p.stockQty,
      p.lowStock,
      sp.discontinued ? SALE_CSV.discontinued : SALE_CSV.selling,
    ]
  })
  record(
    e.me,
    "excel.products",
    { type: "product", id: "export", label: "상품 내려받기" },
    `상품 ${rows.length}개를 내려받음`
  )
  // 이름에 검색어(1.13.0 · 다 · 7차 11 — 20자 · 못 쓰는 글자 뺌 · 분류 · 재고 · 판매 거르기는 넣지 않는다 · 백엔드 exportProducts와 같다)
  return okFile(
    toCsv([[...PRODUCT_CSV_HEADERS], ...rows]),
    undefined,
    fileSafe(query.q ?? "", "", 20) || undefined
  )
}

/** POST /admin/excel/orders — CSV(개인정보 — 최고 관리자 · 비밀번호 다시 확인) */
/** 주문 내려받기 상한(백엔드 src/admin/csv.ts EXPORT_ROW_MAX와 같은 값) */
const ORDER_EXPORT_MAX = 10_000

export function exportOrders(
  cookie: string | undefined,
  body: unknown,
  state_?: string
): MockResponse<string> {
  const e = enter(cookie, "pii_export")
  if (e.fail) return e.fail
  const b = (body ?? {}) as Partial<OrderExportRequest>
  // 비밀번호 다시 확인 10분(1.11.0 · 사) — 창 안이면 비밀번호 없이
  const denied = passReauth(cookie, e.me, b.password)
  if (denied) return denied
  const r = allPages((page) =>
    listOrders(cookie, {
      q: b.q,
      accountId: b.accountId,
      status: b.status,
      method: b.method,
      from: b.from,
      to: b.to,
      page,
      size: 100,
    })
  )
  if (!r.ok) return r as MockResponse<never>
  // 한 번에 1만 건까지(1.12.0 · 라 · 6차 #25 — 백엔드 EXPORT_ROW_MAX와 같은 값 · 같은 글). 넘으면 422 from · 감사 기록 없음.
  //   검토 상태 export_cap(판정 표 · 목 전용 — 머리글 x-review-state)이면 상한을 1로 — 목 자료에 1만 건이 없어 거절 꼴을 잰다
  const max = state_ === "export_cap" ? 1 : ORDER_EXPORT_MAX
  if (r.body.length > max)
    return invalid([
      {
        field: "from",
        message: `내려받을 주문이 ${r.body.length.toLocaleString("ko-KR")}건입니다 — 한 번에 1만 건까지입니다. 기간을 좁혀 주십시오.`,
      },
    ])
  const s = state()
  const rows = r.body.map((x) => {
    const o = s.orders.find((y) => y.id === x.id)!
    return [
      o.number,
      formatDateTime(o.placedAt),
      x.companyName,
      // 무통장 입금 대기는 「입금 대기」(판단 가 — 카드는 「결제 대기」)
      orderStatusLabel(o.status, o.payment.method),
      PAYMENT_METHOD_LABEL[o.payment.method],
      PAYMENT_STATUS_LABEL[o.payment.status],
      // 결제일 · 환불 금액 · 환불일(W8 개선 운영-05 — 백엔드 src/admin/excel.ts exportOrders와 같은 열 · 순서) · 환불은 주문 전체 단위(A13)
      o.payment.paidAt ? formatDateTime(o.payment.paidAt) : "",
      o.totals.subtotal,
      o.totals.vat,
      o.totals.total,
      o.payment.refundedAt ? o.totals.total : "",
      o.payment.refundedAt ? formatDateTime(o.payment.refundedAt) : "",
      o.shipping.receiver,
      // 숫자만이면 ="…" 글자 칸(운영-20 — 엑셀이 앞 0을 뗌)
      asText(o.shipping.phone),
      asText(o.shipping.zip),
      o.shipping.address,
      o.shipping.detail ?? "",
      o.shipment?.carrier ?? "",
      o.shipment?.trackingNo ?? "",
    ]
  })
  record(
    e.me,
    "excel.orders",
    { type: "order", id: "export", label: "주문 내려받기" },
    `주문 ${rows.length}건을 내려받음 — 받는 분 · 연락처 · 주소(개인정보)`
  )
  // 기간을 보냈으면 파일 이름에 기간(6차 고침 24 · 백엔드와 같다)
  return okFile(
    toCsv([[...ORDER_CSV_HEADERS], ...rows]),
    b.from && b.to ? `${b.from.slice(0, 10)}_${b.to.slice(0, 10)}` : undefined
  )
}
