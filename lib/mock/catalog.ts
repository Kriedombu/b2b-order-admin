// 목 상품 · 분류(M05) — 계약 adminListProducts · adminGetProduct · adminCreateProduct · updateProduct · adminListCategories · adminCreateCategory · adminUpdateCategory · adminDeleteCategory
//  - updateProduct는 시험 약속 testStaffSetPrice(listPrice) · testStaffSetStock(stock · discontinued · moq · step)과 같은 칸을 바꾼다(어드민 화면 정리 §4).
//    MOQ는 주문 단위의 배수(A6). 기본가를 바꿔도 이미 들어온 주문(얼린 줄) · 보낸 견적서는 그대로(R22). 품번은 바꿀 수 없다
//  - 상품 · 거래처는 지우지 않는다(MA12) — 판매 중지로. 분류는 상품이 없을 때만 지운다(409 CATEGORY_IN_USE) · 그 분류만 고른 거래처가 있으면 409 CATEGORY_ONLY_OFFER · 지우면 거래처 판매 분류에서도 빠진다
//  - 사용자 웹 목은 분류 · 상품을 목 데이터에서 읽는다 — 어드민에서 바꾼 것은 W1에서 사용자 웹에 보이지 않는다(W4b 백엔드부터)
//  - 검토 상태: 목록 error · none · empty · long · many / 상세 error · long
import type {
  AdminCategory,
  AdminProduct,
  AdminProductDetail,
  AdminProductPage,
  FieldError,
  InUseRejected,
  Problem,
  ProductQuery,
} from "@/lib/api/types"
import {
  AUDIENCE_MAX,
  CATEGORY_ICONS,
  CATEGORY_NAME_MAX,
  isProductSort,
  isSaleFilter,
  isStockLevel,
  SKU_PATTERN,
  stockLevelOf,
  josa,
} from "@/lib/b2b"
import { formatWon } from "@/lib/format"

import { record } from "./audit"
import {
  fieldProblem,
  matches,
  productTexts,
  PRODUCT_SEARCH_FIELDS,
} from "./search"
import {
  badRequest,
  failure,
  invalid,
  pageOf,
  paging,
  type BizState,
} from "./biz"
import { offered } from "./dealers"
import { toImage } from "./images"
import { once, ok, problem, type MockResponse } from "./http"
import { enter } from "./session"
import { state, type StoredProduct } from "./store"

const LONG_NAME =
  "아주긴이름의친환경재생지크라프트택배박스특대형이중골판지보강형시험용상품"

const catName = (id: string) =>
  state().categories.find((c) => c.id === id)?.name ?? id

function toProduct(p: StoredProduct): AdminProduct {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.categoryId,
    categoryName: catName(p.categoryId),
    spec: p.spec,
    material: p.material,
    description: p.description,
    pack: { ...p.pack },
    moq: p.moq,
    step: p.step,
    listPrice: p.listPrice,
    stockQty: p.stockQty,
    lowStock: p.lowStock,
    stockLevel: stockLevelOf(p.stockQty, p.lowStock),
    isNew: p.isNew,
    isPick: p.isPick,
    returnable: p.returnable,
    discontinued: p.discontinued,
    // 공개 대상(1.10.0 · 요청서 2) — 기본 「전체」(결정 ③)
    audience: p.audience,
  }
}

function detailOf(p: StoredProduct): AdminProductDetail {
  const dealers = state().accounts.filter(
    (a) => a.status === "approved" && offered(a, p)
  )
  const contract = dealers.filter((a) => a.contractPrices[p.id] != null).length
  return {
    ...toProduct(p),
    offeredAccountCount: dealers.length,
    contractAccountCount: contract,
    listPriceAffects: dealers.length - contract,
    images: p.images.map(toImage),
    cover: p.cover,
    // 공개 대상 거래처(1.10.0 · 요청서 2) — 「전체」면 빈 목록 · 상호순
    audienceAccounts: state()
      .accounts.filter((a) => p.audienceAccounts.includes(a.id))
      .map((a) => ({ id: a.id, companyName: a.company.name }))
      .sort((x, y) => x.companyName.localeCompare(y.companyName, "ko")),
  }
}

const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "상품을 찾을 수 없습니다",
    `${id} 상품이 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )

// ── 상품 ─────────────────────────────────────────────────────────────

/** 많음(many) — 상품 140개(쪽 넘김 · 거르기를 재려고). 목록에서만 보이는 견본이라 상세는 404 */
function manyRows(): AdminProduct[] {
  const cats = state().categories
  return Array.from({ length: 140 }, (_, i) => {
    const qty = (i * 37) % 300
    const low = 30
    return {
      id: `zz-${String(i + 1).padStart(4, "0")}`,
      audience: "all" as const,
      sku: `ZZ-${String(i + 1).padStart(4, "0")}`,
      name: `견본 상품 ${i + 1}`,
      categoryId: cats[i % cats.length].id,
      categoryName: cats[i % cats.length].name,
      spec: `${100 + i}mm`,
      material: "견본",
      description: "",
      pack: { per: 10, unit: "개" },
      moq: 1,
      step: 1,
      listPrice: 1000 + i * 250,
      stockQty: qty,
      lowStock: low,
      stockLevel: stockLevelOf(qty, low),
      isNew: i % 9 === 0,
      isPick: i % 11 === 0,
      returnable: i % 13 !== 0,
      discontinued: i % 17 === 0,
    }
  })
}

/** GET /admin/products */
export function listProducts(
  cookie: string | undefined,
  query: ProductQuery,
  st?: BizState
): MockResponse<AdminProductPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, category, stock, sale, sort = "sku" } = query
  // 검색 칸(1.11.0 · 라 — 목록 밖 400 · 백엔드 fieldProblem과 같은 글)
  const badField = fieldProblem(query.field, PRODUCT_SEARCH_FIELDS)
  if (badField) return badRequest(badField)
  const s = state()
  if (category !== undefined && !s.categories.some((c) => c.id === category))
    return badRequest(
      `분류(category)는 ${s.categories.map((c) => c.id).join(" · ")} 가운데 하나입니다.`
    )
  if (stock !== undefined && !isStockLevel(stock))
    return badRequest("재고(stock)는 in · low · out 가운데 하나입니다.")
  if (sale !== undefined && !isSaleFilter(sale))
    return badRequest("판매(sale)는 selling · discontinued 가운데 하나입니다.")
  if (!isProductSort(sort))
    return badRequest(
      "정렬(sort)은 sku · name · listPrice · stockQty(앞에 -면 내림차순) 가운데 하나입니다."
    )
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 50)

  let rows = s.products.map(toProduct)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") rows = manyRows()
  if (st === "long")
    rows = rows.map((r, i) =>
      i % 3 === 0
        ? {
            ...r,
            name: LONG_NAME,
            spec: "1200 × 800 × 650mm · 이중골 AB · 내경 기준",
          }
        : r
    )
  if (q) rows = rows.filter((r) => matches(q, ...productTexts(query.field, r)))
  if (category) rows = rows.filter((r) => r.categoryId === category)
  if (stock) rows = rows.filter((r) => r.stockLevel === stock)
  if (sale)
    rows = rows.filter((r) => r.discontinued === (sale === "discontinued"))
  const key = sort.replace("-", "") as "sku" | "name" | "listPrice" | "stockQty"
  const dir = sort.startsWith("-") ? -1 : 1
  rows.sort((a, b) => {
    const c =
      key === "listPrice" || key === "stockQty"
        ? a[key] - b[key]
        : a[key].localeCompare(b[key], "ko")
    return c * dir || a.sku.localeCompare(b.sku)
  })
  return ok(pageOf(rows, page, size))
}

/** GET /admin/products/{id} */
export function getProduct(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<AdminProductDetail> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const p = state().products.find((x) => x.id === id)
  if (!p) return notFound(id)
  const d = detailOf(p)
  return ok(
    st === "long"
      ? {
          ...d,
          name: LONG_NAME,
          spec: "1200 × 800 × 650mm · 이중골 AB · 내경 기준",
          description:
            "아주 긴 상품 설명이 화면을 깨지 않는지 보는 글입니다. ".repeat(12),
        }
      : d
  )
}

type Fields = Partial<
  Record<
    | "name"
    | "categoryId"
    | "spec"
    | "material"
    | "description"
    | "pack"
    | "moq"
    | "step"
    | "listPrice"
    | "stockQty"
    | "lowStock"
    | "isNew"
    | "isPick"
    | "returnable"
    | "discontinued",
    unknown
  >
>
const FIELDS = [
  "name",
  "categoryId",
  "spec",
  "material",
  "description",
  "pack",
  "moq",
  "step",
  "listPrice",
  "stockQty",
  "lowStock",
  "isNew",
  "isPick",
  "returnable",
  "discontinued",
] as const

const LABEL: Record<(typeof FIELDS)[number], string> = {
  name: "품명",
  categoryId: "분류",
  spec: "규격",
  material: "재질",
  description: "설명",
  pack: "묶음",
  moq: "MOQ",
  step: "주문 단위",
  listPrice: "기본가",
  stockQty: "재고",
  lowStock: "적음 기준",
  isNew: "신상품",
  isPick: "추천",
  returnable: "반품 가능",
  discontinued: "판매 중지",
}

/** 칸 검사 — 만들 때는 필수 칸이 다 있어야 하고, 고칠 때는 보낸 칸만. MOQ · 주문 단위는 바뀐 뒤 값으로 배수를 본다 */
function check(
  d: Fields,
  creating: boolean,
  base?: StoredProduct
): { errors: FieldError[]; next: Partial<StoredProduct> } {
  const errors: FieldError[] = []
  const next: Partial<StoredProduct> = {}
  const has = (k: keyof Fields) => creating || d[k] !== undefined
  const text = (
    k: "name" | "spec" | "material" | "description",
    max: number,
    required: boolean
  ) => {
    if (!has(k) && !(creating && !required)) return
    const v = d[k] === undefined && !required ? "" : d[k]
    const t = typeof v === "string" ? v.trim() : null
    if (t === null || (required && !t))
      errors.push({
        field: k,
        message: `${josa(LABEL[k], "을/를")} 입력하십시오.`,
      })
    else if (t.length > max)
      errors.push({
        field: k,
        message: `${josa(LABEL[k], "은/는")} ${max}자까지입니다. 줄여 주십시오.`,
      })
    else next[k] = t
  }
  const int = (
    k: "moq" | "step" | "listPrice" | "stockQty" | "lowStock",
    min: number,
    unit: string
  ) => {
    if (!has(k)) return
    const v = d[k]
    if (typeof v !== "number" || !Number.isInteger(v) || v < min)
      errors.push({
        field: k,
        message: `${josa(LABEL[k], "은/는")} ${min} 이상 정수(${unit})로 넣어 주십시오.`,
      })
    else next[k] = v
  }
  const bool = (
    k: "isNew" | "isPick" | "returnable" | "discontinued",
    dflt?: boolean
  ) => {
    if (d[k] === undefined) {
      if (creating && dflt !== undefined) next[k] = dflt
      return
    }
    if (typeof d[k] !== "boolean")
      errors.push({
        field: k,
        message: `${josa(LABEL[k], "은/는")} 켜기 · 끄기(true · false)로 보내 주십시오.`,
      })
    else next[k] = d[k] as boolean
  }
  text("name", 100, true)
  text("spec", 60, true)
  text("material", 60, false)
  text("description", 1000, false)
  if (has("categoryId")) {
    if (
      typeof d.categoryId !== "string" ||
      !state().categories.some((c) => c.id === d.categoryId)
    )
      errors.push({
        field: "categoryId",
        message: "분류를 목록에서 선택하십시오.",
      })
    else next.categoryId = d.categoryId
  }
  // 묶음 — 낱개 수 · 낱개 이름을 따로 잰다(칸 오류가 틀린 칸에 붙게 — field pack.per · pack.unit)
  if (has("pack")) {
    const p =
      d.pack && typeof d.pack === "object"
        ? (d.pack as { per?: unknown; unit?: unknown })
        : {}
    const unit = typeof p.unit === "string" ? p.unit.trim() : ""
    const perOk =
      typeof p.per === "number" && Number.isInteger(p.per) && p.per >= 1
    if (!perOk)
      errors.push({
        field: "pack.per",
        message: "묶음 낱개 수는 1 이상 정수로 넣어 주십시오.",
      })
    if (!unit || unit.length > 10)
      errors.push({
        field: "pack.unit",
        message: "낱개 이름(개 · 장 · 롤 …)을 10자까지 넣어 주십시오.",
      })
    if (perOk && unit && unit.length <= 10)
      next.pack = { per: p.per as number, unit }
  }
  int("moq", 1, "묶음 수")
  int("step", 1, "묶음 수")
  int("listPrice", 1, "원")
  int("stockQty", 0, "묶음 수")
  int("lowStock", 0, "묶음 수")
  bool("isNew", false)
  bool("isPick", false)
  bool("returnable", true)
  bool("discontinued", creating ? false : undefined)
  const moq = next.moq ?? base?.moq
  const step = next.step ?? base?.step
  if (
    !errors.some((x) => x.field === "moq" || x.field === "step") &&
    moq !== undefined &&
    step !== undefined &&
    moq % step !== 0
  )
    errors.push({
      field: "moq",
      message: `${josa(`MOQ ${moq}`, "은/는")} 주문 단위 ${step}의 배수여야 합니다(예: ${josa(`단위 ${step}`, "이면/면")} MOQ ${step} · ${step * 2} · ${step * 3} …).`,
    })
  return { errors, next }
}

/** 공개 대상(1.10.0 · 요청서 2 · 결정 ③) 판정 — 보낸 칸이 없으면 null(만들 때는 all) · 틀리면 칸 오류.
 *  selected면 거래처 1-200곳 · 승인 · 정지된 거래처만. audienceAccountIds만 보내면 selected로 본다(백엔드 audienceOf와 같다) */
function audienceOf(
  b: Record<string, unknown>,
  creating: boolean
): { audience: "all" | "selected"; ids: string[] } | null | FieldError {
  const has = b.audience !== undefined || b.audienceAccountIds !== undefined
  if (!has) return creating ? { audience: "all", ids: [] } : null
  const audience = b.audience === undefined ? "selected" : b.audience
  if (audience !== "all" && audience !== "selected")
    return {
      field: "audience",
      message:
        "공개 대상은 all(모두) · selected(고른 거래처만) 가운데 하나입니다.",
    }
  if (audience === "all") return { audience, ids: [] }
  const raw = b.audienceAccountIds
  if (
    !Array.isArray(raw) ||
    raw.length < 1 ||
    raw.length > AUDIENCE_MAX ||
    raw.some((x) => typeof x !== "string")
  )
    return {
      field: "audienceAccountIds",
      message: `공개할 거래처를 1-${AUDIENCE_MAX}곳 선택해 주십시오.`,
    }
  const ids = [...new Set(raw as string[])]
  const live = new Set(
    state()
      .accounts.filter(
        (a) => a.status === "approved" || a.status === "suspended"
      )
      .map((a) => a.id)
  )
  if (ids.some((x) => !live.has(x)))
    return {
      field: "audienceAccountIds",
      message:
        "고른 거래처 가운데 없거나 승인되지 않은 곳이 있습니다. 목록을 새로고침해 다시 선택해 주십시오.",
    }
  return { audience: "selected", ids }
}
const isFieldError = (v: ReturnType<typeof audienceOf>): v is FieldError =>
  v !== null && "field" in v

/** POST /admin/products — 201 · 400 · 409 SKU_TAKEN · 422 */
export function createProduct(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminProductDetail, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!key)
    return problem(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "요청 키가 없습니다",
      "상품 만들기는 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
    )
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("만들 상품을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  return once<AdminProductDetail, Problem>(
    `product:new:${e.me.id}`,
    key,
    b,
    () => {
      const c = check(b as Fields, true)
      const aud = audienceOf(b, true)
      if (isFieldError(aud)) c.errors.push(aud)
      const sku = typeof b.sku === "string" ? b.sku.trim().toUpperCase() : ""
      if (!SKU_PATTERN.test(sku))
        c.errors.unshift({
          field: "sku",
          message:
            "품번은 대문자 둘 · 하이픈 · 숫자 넷으로 넣어 주십시오(예: BX-0101).",
        })
      if (c.errors.length) return invalid(c.errors)
      const s = state()
      if (s.products.some((p) => p.sku === sku))
        return problem(
          409,
          "SKU_TAKEN",
          "이미 있는 품번입니다",
          `${josa(sku, "은/는")} 이미 등록된 품번입니다. 그 상품을 고치거나 다른 품번을 쓰십시오.`
        )
      const p = {
        id: sku.toLowerCase(),
        sku,
        material: "",
        description: "",
        images: [],
        cover: null,
        audience: aud && !isFieldError(aud) ? aud.audience : "all",
        audienceAccounts: aud && !isFieldError(aud) ? aud.ids : [],
        ...c.next,
      } as StoredProduct
      s.products.push(p)
      record(
        e.me,
        "product.create",
        { type: "product", id: p.id, label: `${p.sku} ${p.name}` },
        `상품을 만듦 — 기본가 ${formatWon(p.listPrice)} · MOQ ${p.moq} · 단위 ${p.step} · 재고 ${p.stockQty}`
      )
      return ok(detailOf(p), 201)
    }
  )
}

/** PATCH /admin/products/{id} — 보낸 칸만. 200 · 400 · 404 · 422 */
export function updateProduct(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminProductDetail, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("바꿀 칸을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  if ("sku" in b)
    return badRequest(
      "품번(sku)은 바꿀 수 없습니다 — 주문 줄 · 엑셀이 품번으로 상품을 맞춥니다. 다른 품번이 필요하면 새 상품을 만드십시오."
    )
  const d: Fields = Object.fromEntries(
    FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])
  )
  // 공개 대상(1.10.0) — 보내면 목록 전체를 바꾼다
  const audienceSent =
    b.audience !== undefined || b.audienceAccountIds !== undefined
  if (!Object.keys(d).length && !audienceSent)
    return badRequest("바꿀 칸이 없습니다.")
  return once<AdminProductDetail, Problem>(
    `product:${id}:${e.me.id}`,
    key,
    { ...d, audience: b.audience, audienceAccountIds: b.audienceAccountIds },
    () => {
      const p = state().products.find((x) => x.id === id)
      if (!p) return notFound(id)
      const c = check(d, false, p)
      const aud = audienceOf(b, false)
      if (isFieldError(aud)) c.errors.push(aud)
      if (c.errors.length) return invalid(c.errors)
      const target = { type: "product", id: p.id, label: `${p.sku} ${p.name}` }
      if (c.next.listPrice !== undefined && c.next.listPrice !== p.listPrice) {
        record(
          e.me,
          "product.price",
          target,
          `기본가 ${formatWon(p.listPrice)} → ${formatWon(c.next.listPrice)}`
        )
        p.listPrice = c.next.listPrice
      }
      const said: string[] = []
      for (const k of FIELDS) {
        if (k === "listPrice") continue
        const v = c.next[k as keyof StoredProduct]
        if (v === undefined) continue
        const before = p[k as keyof StoredProduct]
        if (JSON.stringify(before) === JSON.stringify(v)) continue
        const show = (x: unknown) =>
          typeof x === "boolean"
            ? x
              ? "켬"
              : "끔"
            : k === "pack"
              ? `${(x as StoredProduct["pack"]).per}${(x as StoredProduct["pack"]).unit}`
              : k === "categoryId"
                ? catName(x as string)
                : k === "description"
                  ? "(고침)"
                  : String(x)
        said.push(`${LABEL[k]} ${show(before)} → ${show(v)}`)
        Object.assign(p, { [k]: v })
      }
      // 공개 대상(1.10.0 — 좁혀도 이미 담은 줄은 「주문 불가」로 남는다 · A30) — 감사 글은 백엔드와 같다
      if (aud && !isFieldError(aud)) {
        p.audience = aud.audience
        p.audienceAccounts = aud.ids
        said.push(
          aud.audience === "all"
            ? "공개 대상 → 모두"
            : `공개 대상 → 고른 거래처 ${aud.ids.length}곳`
        )
      }
      if (said.length) record(e.me, "product.update", target, said.join(" · "))
      return ok(detailOf(p))
    }
  )
}

// ── 분류 ─────────────────────────────────────────────────────────────

const toCategory = (c: {
  id: string
  name: string
  icon: string
}): AdminCategory => ({
  ...c,
  productCount: state().products.filter((p) => p.categoryId === c.id).length,
})
const catNotFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "분류를 찾을 수 없습니다",
    `${id} 분류가 없습니다. 목록에서 다시 선택하십시오.`
  )

function checkCategory(
  d: { name?: unknown; icon?: unknown; position?: unknown },
  creating: boolean,
  selfId?: string
) {
  const errors: FieldError[] = []
  const next: { name?: string; icon?: string; position?: number } = {}
  if (creating || d.name !== undefined) {
    const t = typeof d.name === "string" ? d.name.trim() : ""
    if (!t) errors.push({ field: "name", message: "분류 이름을 입력하십시오." })
    else if (t.length > CATEGORY_NAME_MAX)
      errors.push({
        field: "name",
        message: `분류 이름은 ${CATEGORY_NAME_MAX}자까지입니다.`,
      })
    else if (state().categories.some((c) => c.name === t && c.id !== selfId))
      errors.push({
        field: "name",
        message: `${josa(`「${t}」`, "은/는")} 이미 있는 분류입니다. 다른 이름을 쓰십시오.`,
      })
    else next.name = t
  }
  if (creating || d.icon !== undefined) {
    if (!CATEGORY_ICONS.some((i) => i.id === d.icon))
      errors.push({ field: "icon", message: "아이콘을 목록에서 선택하십시오." })
    else next.icon = d.icon as string
  }
  if (d.position !== undefined) {
    const n = state().categories.length
    if (
      typeof d.position !== "number" ||
      !Number.isInteger(d.position) ||
      d.position < 1 ||
      d.position > n
    )
      errors.push({
        field: "position",
        message: `자리는 1부터 ${n}까지입니다.`,
      })
    else next.position = d.position
  }
  return { errors, next }
}

/** GET /admin/categories — 정한 순서 */
export function listCategories(
  cookie: string | undefined,
  st?: BizState
): MockResponse<AdminCategory[]> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  return ok(state().categories.map(toCategory))
}

/** POST /admin/categories — 201 · 400 · 422 */
export function createCategory(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<AdminCategory, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key)
    return problem(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "요청 키가 없습니다",
      "분류 더하기는 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
    )
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("분류(name · icon)를 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  const d = { name: b.name, icon: b.icon }
  return once<AdminCategory, Problem>(`category:new:${e.me.id}`, key, d, () => {
    const c = checkCategory(d, true)
    if (c.errors.length) return invalid(c.errors)
    const s = state()
    let n = s.categories.length + 1
    while (s.categories.some((x) => x.id === `cat-${n}`)) n++
    const cat = { id: `cat-${n}`, name: c.next.name!, icon: c.next.icon! }
    s.categories.push(cat)
    record(
      e.me,
      "category.create",
      { type: "category", id: cat.id, label: cat.name },
      "분류를 더함"
    )
    return ok(toCategory(cat), 201)
  })
}

/** PATCH /admin/categories/{id} — 이름 · 아이콘 · 자리. 200 · 400 · 404 · 422 */
export function updateCategory(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<AdminCategory, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(name · icon · position)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const d = { name: b.name, icon: b.icon, position: b.position }
  if (d.name === undefined && d.icon === undefined && d.position === undefined)
    return badRequest("바꿀 칸이 없습니다.")
  return once<AdminCategory, Problem>(
    `category:${id}:${e.me.id}`,
    key,
    d,
    () => {
      const s = state()
      const cat = s.categories.find((x) => x.id === id)
      if (!cat) return catNotFound(id)
      const c = checkCategory(d, false, id)
      if (c.errors.length) return invalid(c.errors)
      const said: string[] = []
      if (c.next.name !== undefined && c.next.name !== cat.name) {
        said.push(`이름 「${cat.name}」 → 「${c.next.name}」`)
        cat.name = c.next.name
      }
      if (c.next.icon !== undefined && c.next.icon !== cat.icon) {
        said.push(`아이콘 ${cat.icon} → ${c.next.icon}`)
        cat.icon = c.next.icon
      }
      if (c.next.position !== undefined) {
        const from = s.categories.indexOf(cat) + 1
        if (from !== c.next.position) {
          s.categories.splice(from - 1, 1)
          s.categories.splice(c.next.position - 1, 0, cat)
          said.push(`자리 ${from} → ${c.next.position}`)
        }
      }
      if (said.length)
        record(
          e.me,
          "category.update",
          { type: "category", id: cat.id, label: cat.name },
          said.join(" · ")
        )
      return ok(toCategory(cat))
    }
  )
}

/** DELETE /admin/categories/{id} — 204 · 404 · 409 CATEGORY_IN_USE · CATEGORY_ONLY_OFFER */
export function deleteCategory(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<null, InUseRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  return once<null, InUseRejected | Problem>(
    `category-del:${id}:${e.me.id}`,
    key,
    null,
    () => {
      const s = state()
      const cat = s.categories.find((x) => x.id === id)
      if (!cat) return catNotFound(id)
      const count = s.products.filter((p) => p.categoryId === id).length
      if (count)
        return problem(
          409,
          "CATEGORY_IN_USE",
          "상품이 있는 분류는 지울 수 없습니다",
          `「${cat.name}」에 상품이 ${count}개 있습니다. 상품의 분류를 먼저 옮긴 뒤 지우십시오(판매를 멈추려면 상품을 판매 중지로).`,
          { count }
        ) as MockResponse<never, InUseRejected>
      // 그 분류 하나만 고른 거래처가 있으면 막는다 — 지우면 판매 가능 상품이 빈 「고른 분류만」이 된다(가격 API가 422로 막는 상태)
      const only = s.accounts.filter(
        (a) =>
          "categories" in a.offer &&
          a.offer.categories.length === 1 &&
          a.offer.categories[0] === id
      ).length
      if (only)
        return problem(
          409,
          "CATEGORY_ONLY_OFFER",
          "이 분류만 고른 거래처가 있습니다",
          `판매 가능 상품을 「${cat.name}」 하나로 정한 거래처가 ${only}곳 있습니다. 그 거래처의 판매 가능 상품을 먼저 바꾼 뒤 지우십시오.`,
          { count: only }
        ) as MockResponse<never, InUseRejected>
      s.categories.splice(s.categories.indexOf(cat), 1)
      for (const a of s.accounts)
        if ("categories" in a.offer)
          a.offer = { categories: a.offer.categories.filter((x) => x !== id) }
      record(
        e.me,
        "category.delete",
        { type: "category", id: cat.id, label: cat.name },
        "분류를 지움"
      )
      return { status: 204, ok: true, body: null }
    }
  )
}
