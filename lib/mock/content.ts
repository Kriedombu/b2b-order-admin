// 목 고객 지원 · 콘텐츠(M09 · M10) — 계약 adminListInquiries · adminGetInquiry · answerInquiry · adminListNotices · createNotice · adminGetNotice · updateNotice · deleteNotice ·
// adminListFaqs · createFaq · updateFaq · deleteFaq · adminListBanners · createBanner · updateBanner · deleteBanner
//  - 문의 답변은 보낸 뒤에도 고칠 수 있고 고친 때가 남는다(MQ12) · 거래처 알림 없음(A23)
//  - 배너 노출 · 순서는 어드민만의 칸(MA16 — 사용자 웹 Banner 목록은 노출한 것만 이 순서로 · W4b부터)
//  - 사용자 웹 목은 공지 · FAQ · 배너 · 문의를 고정 값으로 읽는다 — 어드민에서 바꾼 것은 W4b(백엔드)부터 거래처 화면에 보인다
//  - 검토 상태: 목록 error · none · empty · long · many / 상세 error · long / 쓰기 error
import type {
  AdminBanner,
  AdminInquiry,
  AdminInquiryPage,
  Faq,
  FieldError,
  InquiryQuery,
  Notice,
  NoticePage,
  NoticeQuery,
  Problem,
} from "@/lib/api/types"
import {
  HOME_BANNER_MAX,
  isInquirySort,
  isInquiryStatus,
  isSiteHref,
  josa,
  TEXT_LIMITS,
} from "@/lib/b2b"

import { record } from "./audit"
import {
  badRequest,
  failure,
  invalid,
  LONG_COMPANY,
  pageOf,
  paging,
  type BizState,
} from "./biz"
import { once, ok, problem, type MockResponse } from "./http"
import { enter } from "./session"
import {
  state,
  type StoredBanner,
  type StoredFaq,
  type StoredInquiry,
  type StoredNotice,
} from "./store"
import { hasText } from "@/lib/mock/search"

const nowIso = () => new Date().toISOString()
const LONG_TITLE =
  "아주 긴 제목이 목록과 머리를 깨지 않는지 보는 글입니다 — 줄바꿈과 말줄임이 제자리에 있어야 합니다"
const LONG_BODY = "아주 긴 본문이 화면을 깨지 않는지 보는 글입니다. ".repeat(20)
const notFound = (what: string, id: string) =>
  problem(
    404,
    "NOT_FOUND",
    `${josa(what, "을/를")} 찾을 수 없습니다`,
    `${id} ${josa(what, "이/가")} 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )
const done = (): MockResponse<null> => ({ status: 204, ok: true, body: null })
const keyRequired = (what: string) =>
  problem(
    400,
    "IDEMPOTENCY_KEY_REQUIRED",
    "요청 키가 없습니다",
    `${what}는 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오.`
  )
/** 새 id — 접두 + 다음 번호(지운 번호를 다시 쓰지 않게 가장 큰 번호 + 1) */
const nextId = (prefix: string, ids: string[]) => {
  const n = Math.max(0, ...ids.map((x) => Number(x.replace(/^\D+/, "")) || 0))
  return `${prefix}${String(n + 1).padStart(2, "0")}`
}

/** 글 칸 검사 — [최소, 최대](앞뒤 빈칸 뺌). 틀리면 칸 오류를 더하고 undefined */
function text(
  errors: FieldError[],
  field: string,
  label: string,
  v: unknown,
  [min, max]: readonly [number, number]
): string | undefined {
  const t = typeof v === "string" ? v.trim() : null
  if (t === null || t.length < min) {
    errors.push({
      field,
      message:
        min <= 1
          ? `${josa(label, "을/를")} 입력하십시오.`
          : `${josa(label, "은/는")} ${min}자 이상 적어 주십시오.`,
    })
    return
  }
  if (t.length > max) {
    errors.push({
      field,
      message: `${josa(label, "은/는")} ${max}자까지입니다. 줄여 주십시오.`,
    })
    return
  }
  return t
}

/** 자리 옮기기 — position은 1부터(그 자리로 옮기고 나머지는 밀린다). 틀리면 칸 오류 */
function moveTo<T>(
  list: T[],
  raw: unknown,
  errors: FieldError[]
): number | undefined {
  if (raw === undefined) return
  const n = list.length
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1 || raw > n) {
    errors.push({ field: "position", message: `자리는 1부터 ${n}까지입니다.` })
    return
  }
  return raw
}
function place<T>(list: T[], item: T, to: number): number {
  const from = list.indexOf(item) + 1
  if (from !== to) {
    list.splice(from - 1, 1)
    list.splice(to - 1, 0, item)
  }
  return from
}

// ── 문의(M09 · R33) ──────────────────────────────────────────────────

function inquiryOf(q: StoredInquiry): AdminInquiry {
  const s = state()
  const a = s.accounts.find((x) => x.id === q.accountId)
  const p = q.productId ? s.products.find((x) => x.id === q.productId) : null
  const o = q.orderId ? s.orders.find((x) => x.id === q.orderId) : null
  return {
    id: q.id,
    subject: q.subject,
    body: q.body,
    productId: q.productId,
    orderId: q.orderId,
    status: q.answer ? "answered" : "waiting",
    answer: q.answer,
    createdAt: q.createdAt,
    answeredAt: q.answeredAt,
    answerEditedAt: q.answerEditedAt,
    accountId: q.accountId,
    companyName: a?.company.name ?? q.accountId,
    product: p ? { id: p.id, sku: p.sku, name: p.name } : null,
    order: o ? { id: o.id, number: o.number } : null,
  }
}

/** GET /admin/inquiries */
export function listInquiries(
  cookie: string | undefined,
  query: InquiryQuery,
  st?: BizState
): MockResponse<AdminInquiryPage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const { q: rawQ, status, sort = "todo" } = query
  if (status !== undefined && !isInquiryStatus(status))
    return badRequest("상태(status)는 waiting · answered 가운데 하나입니다.")
  if (!isInquirySort(sort))
    return badRequest("정렬(sort)은 todo · -createdAt 가운데 하나입니다.")
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (rawQ ?? "").trim().toLowerCase().slice(0, 80)

  let rows = state().inquiries.map(inquiryOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "many") {
    const base = rows
    rows = Array.from({ length: 45 }, (_, i) => ({
      ...base[i % base.length],
      id: `iz-${i + 1}`,
      createdAt: new Date(Date.now() - i * 7_200_000).toISOString(),
    }))
  }
  if (st === "long")
    rows = rows.map((r) => ({
      ...r,
      subject: LONG_TITLE,
      companyName: LONG_COMPANY,
    }))
  if (q) rows = rows.filter((r) => hasText(q, r.subject, r.companyName))
  if (status) rows = rows.filter((r) => r.status === status)
  const at = (r: AdminInquiry) => Date.parse(r.createdAt)
  rows.sort((a, b) =>
    sort === "-createdAt"
      ? at(b) - at(a)
      : // 처리할 것 먼저 — 답변 대기(오래된 것부터) → 답변 완료(최근 것부터)
        Number(a.status === "answered") - Number(b.status === "answered") ||
        (a.status === "waiting" ? at(a) - at(b) : at(b) - at(a))
  )
  return ok(pageOf(rows, page, size))
}

/** GET /admin/inquiries/{id} */
export function getInquiry(
  cookie: string | undefined,
  id: string,
  st?: BizState
): MockResponse<AdminInquiry> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const q = state().inquiries.find((x) => x.id === id)
  if (!q) return notFound("문의", id)
  const d = inquiryOf(q)
  return ok(
    st === "long"
      ? {
          ...d,
          subject: LONG_TITLE,
          body: LONG_BODY,
          companyName: LONG_COMPANY,
        }
      : d
  )
}

/** POST /admin/inquiries/{id}/answer — 답변 쓰기 · 고치기. 200 · 400 · 404 · 422 */
export function answerInquiry(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<AdminInquiry, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("답변(answer)을 JSON 객체로 보내 주십시오.")
  const b = body as { answer?: unknown }
  return once<AdminInquiry, Problem>(
    `inquiry-answer:${id}:${e.me.id}`,
    key,
    b,
    () => {
      const q = state().inquiries.find((x) => x.id === id)
      if (!q) return notFound("문의", id)
      const errors: FieldError[] = []
      const t = text(errors, "answer", "답변", b.answer, TEXT_LIMITS.answer)
      if (t === undefined) return invalid(errors)
      if (t !== q.answer) {
        const first = q.answer === null
        q.answer = t
        if (first) q.answeredAt = nowIso()
        else q.answerEditedAt = nowIso()
        record(
          e.me,
          "inquiry.answer",
          { type: "inquiry", id: q.id, label: q.subject },
          first ? "답변을 씀" : "답변을 고침"
        )
      }
      return ok(inquiryOf(q))
    }
  )
}

// ── 공지(M09 · R35) ──────────────────────────────────────────────────

const noticeOf = (n: StoredNotice): Notice => ({ ...n })
/** 고정한 것 먼저 · 게시일 최근 것부터(사용자 웹 공지 목록과 같은 순서) */
const noticeOrder = (a: StoredNotice, b: StoredNotice) =>
  Number(b.pinned) - Number(a.pinned) ||
  Date.parse(b.publishedAt) - Date.parse(a.publishedAt)

/** GET /admin/notices */
export function listNotices(
  cookie: string | undefined,
  query: NoticeQuery,
  st?: BizState
): MockResponse<NoticePage> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const pg = paging(query)
  if (typeof pg === "string") return badRequest(pg)
  const [page, size] = pg
  const q = (query.q ?? "").trim().toLowerCase().slice(0, 80)
  let rows = [...state().notices].sort(noticeOrder).map(noticeOf)
  if (st === "none" || st === "empty") rows = []
  if (st === "long")
    rows = rows.map((r, i) => (i % 2 === 0 ? { ...r, title: LONG_TITLE } : r))
  if (q) rows = rows.filter((r) => hasText(q, r.title, r.body))
  return ok(pageOf(rows, page, size))
}

/** GET /admin/notices/{id} */
export function getNotice(
  cookie: string | undefined,
  id: string
): MockResponse<Notice> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  const n = state().notices.find((x) => x.id === id)
  return n ? ok(noticeOf(n)) : notFound("공지", id)
}

function checkNotice(
  b: Record<string, unknown>,
  creating: boolean
): { errors: FieldError[]; next: Partial<StoredNotice> } {
  const errors: FieldError[] = []
  const next: Partial<StoredNotice> = {}
  if (creating || b.title !== undefined)
    next.title = text(errors, "title", "제목", b.title, TEXT_LIMITS.noticeTitle)
  if (creating || b.body !== undefined)
    next.body = text(errors, "body", "본문", b.body, TEXT_LIMITS.noticeBody)
  if (creating || b.pinned !== undefined) {
    if (typeof b.pinned !== "boolean")
      errors.push({
        field: "pinned",
        message: "고정은 켜기 · 끄기(true · false)로 보내 주십시오.",
      })
    else next.pinned = b.pinned
  }
  return { errors, next }
}

/** POST /admin/notices — 201 · 400 · 422 */
export function createNotice(
  cookie: string | undefined,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<Notice, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!key) return keyRequired("공지 쓰기")
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "공지(title · body · pinned)를 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  return once<Notice, Problem>(`notice:new:${e.me.id}`, key, b, () => {
    const c = checkNotice(b, true)
    if (c.errors.length) return invalid(c.errors)
    const s = state()
    const n: StoredNotice = {
      id: nextId(
        "nt-",
        s.notices.map((x) => x.id)
      ),
      title: c.next.title!,
      body: c.next.body!,
      pinned: c.next.pinned!,
      publishedAt: nowIso(),
    }
    s.notices.push(n)
    record(
      e.me,
      "notice.create",
      { type: "notice", id: n.id, label: n.title },
      n.pinned ? "공지를 씀 — 맨 위 고정" : "공지를 씀"
    )
    return ok(noticeOf(n), 201)
  })
}

/** PATCH /admin/notices/{id} — 보낸 칸만 · 게시일은 그대로 */
export function updateNotice(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null,
  st?: BizState
): MockResponse<Notice, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(title · body · pinned)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  if (b.title === undefined && b.body === undefined && b.pinned === undefined)
    return badRequest("바꿀 칸이 없습니다.")
  return once<Notice, Problem>(`notice:${id}:${e.me.id}`, key, b, () => {
    const n = state().notices.find((x) => x.id === id)
    if (!n) return notFound("공지", id)
    const c = checkNotice(b, false)
    if (c.errors.length) return invalid(c.errors)
    const said: string[] = []
    if (c.next.title !== undefined && c.next.title !== n.title)
      said.push(`제목 「${n.title}」 → 「${c.next.title}」`)
    if (c.next.body !== undefined && c.next.body !== n.body)
      said.push("본문을 고침")
    if (c.next.pinned !== undefined && c.next.pinned !== n.pinned)
      said.push(c.next.pinned ? "맨 위 고정" : "고정 풂")
    Object.assign(n, c.next)
    if (said.length)
      record(
        e.me,
        "notice.update",
        { type: "notice", id: n.id, label: n.title },
        said.join(" · ")
      )
    return ok(noticeOf(n))
  })
}

/** DELETE /admin/notices/{id} — 204 · 404 */
export function deleteNotice(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<null, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  return once<null, Problem>(`notice-del:${id}:${e.me.id}`, key, null, () => {
    const s = state()
    const n = s.notices.find((x) => x.id === id)
    if (!n) return notFound("공지", id)
    s.notices.splice(s.notices.indexOf(n), 1)
    record(
      e.me,
      "notice.delete",
      { type: "notice", id: n.id, label: n.title },
      "공지를 지움"
    )
    return done()
  })
}

// ── FAQ(M09) ─────────────────────────────────────────────────────────

const faqOf = (f: StoredFaq): Faq => ({ ...f })

/** GET /admin/faqs — 정한 순서 */
export function listFaqs(
  cookie: string | undefined,
  st?: BizState
): MockResponse<Faq[]> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (st === "empty") return ok([])
  const rows = state().faqs.map(faqOf)
  return ok(
    st === "long"
      ? rows.map((r, i) =>
          i === 0 ? { ...r, question: LONG_TITLE, answer: LONG_BODY } : r
        )
      : rows
  )
}

function checkFaq(b: Record<string, unknown>, creating: boolean) {
  const errors: FieldError[] = []
  const next: Partial<StoredFaq> = {}
  if (creating || b.category !== undefined)
    next.category = text(
      errors,
      "category",
      "분류",
      b.category,
      TEXT_LIMITS.faqCategory
    )
  if (creating || b.question !== undefined)
    next.question = text(
      errors,
      "question",
      "질문",
      b.question,
      TEXT_LIMITS.faqQuestion
    )
  if (creating || b.answer !== undefined)
    next.answer = text(errors, "answer", "답", b.answer, TEXT_LIMITS.faqAnswer)
  return { errors, next }
}

/** POST /admin/faqs — 맨 뒤. 201 · 400 · 422 */
export function createFaq(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<Faq, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key) return keyRequired("FAQ 더하기")
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "FAQ(category · question · answer)를 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  return once<Faq, Problem>(`faq:new:${e.me.id}`, key, b, () => {
    const c = checkFaq(b, true)
    if (c.errors.length) return invalid(c.errors)
    const s = state()
    const f: StoredFaq = {
      id: nextId(
        "fq-",
        s.faqs.map((x) => x.id)
      ),
      category: c.next.category!,
      question: c.next.question!,
      answer: c.next.answer!,
    }
    s.faqs.push(f)
    record(
      e.me,
      "faq.create",
      { type: "faq", id: f.id, label: f.question },
      `FAQ를 더함 — 분류 ${f.category}`
    )
    return ok(faqOf(f), 201)
  })
}

/** PATCH /admin/faqs/{id} — 보낸 칸만 · 자리 */
export function updateFaq(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<Faq, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(category · question · answer · position)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  if (
    ["category", "question", "answer", "position"].every(
      (k) => b[k] === undefined
    )
  )
    return badRequest("바꿀 칸이 없습니다.")
  return once<Faq, Problem>(`faq:${id}:${e.me.id}`, key, b, () => {
    const s = state()
    const f = s.faqs.find((x) => x.id === id)
    if (!f) return notFound("FAQ", id)
    const c = checkFaq(b, false)
    const to = moveTo(s.faqs, b.position, c.errors)
    if (c.errors.length) return invalid(c.errors)
    const said: string[] = []
    if (c.next.category !== undefined && c.next.category !== f.category)
      said.push(`분류 ${f.category} → ${c.next.category}`)
    if (c.next.question !== undefined && c.next.question !== f.question)
      said.push("질문을 고침")
    if (c.next.answer !== undefined && c.next.answer !== f.answer)
      said.push("답을 고침")
    Object.assign(f, c.next)
    if (to !== undefined) {
      const from = place(s.faqs, f, to)
      if (from !== to) said.push(`자리 ${from} → ${to}`)
    }
    if (said.length)
      record(
        e.me,
        "faq.update",
        { type: "faq", id: f.id, label: f.question },
        said.join(" · ")
      )
    return ok(faqOf(f))
  })
}

/** DELETE /admin/faqs/{id} — 204 · 404 */
export function deleteFaq(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<null, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  return once<null, Problem>(`faq-del:${id}:${e.me.id}`, key, null, () => {
    const s = state()
    const f = s.faqs.find((x) => x.id === id)
    if (!f) return notFound("FAQ", id)
    s.faqs.splice(s.faqs.indexOf(f), 1)
    record(
      e.me,
      "faq.delete",
      { type: "faq", id: f.id, label: f.question },
      "FAQ를 지움"
    )
    return done()
  })
}

// ── 배너 · 기획전(M10 · A33 · MA16) ───────────────────────────────────

const bannerOf = (b: StoredBanner): AdminBanner => ({ ...b })

/** GET /admin/banners — 정한 순서 */
export function listBanners(
  cookie: string | undefined,
  st?: BizState
): MockResponse<AdminBanner[]> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  if (st === "empty") return ok([])
  const rows = state().banners.map(bannerOf)
  if (st === "over") return ok(rows.map((r) => ({ ...r, visible: true })))
  return ok(
    st === "long"
      ? rows.map((r, i) =>
          i === 0
            ? {
                ...r,
                title: "아주 긴 배너 제목이 표를 깨지 않는지 보는 글",
                sub: "아주 긴 부제가 표를 깨지 않는지 보는 글입니다 — 말줄임",
                href: `/products?category=box&tab=new&q=${"긴주소".repeat(12)}`,
              }
            : r
        )
      : rows
  )
}

function checkBanner(b: Record<string, unknown>, creating: boolean) {
  const errors: FieldError[] = []
  const next: Partial<StoredBanner> = {}
  if (creating || b.title !== undefined)
    next.title = text(errors, "title", "제목", b.title, TEXT_LIMITS.bannerTitle)
  if (b.sub !== undefined) {
    if (b.sub === null || (typeof b.sub === "string" && !b.sub.trim()))
      next.sub = null
    else next.sub = text(errors, "sub", "부제", b.sub, TEXT_LIMITS.bannerSub)
  } else if (creating) next.sub = null
  if (creating || b.href !== undefined) {
    const h = typeof b.href === "string" ? b.href.trim() : ""
    if (!isSiteHref(h) || h.length > TEXT_LIMITS.bannerHref[1])
      errors.push({
        field: "href",
        message:
          "링크는 같은 사이트 주소로 넣어 주십시오 — /로 시작(예: /products?category=box) · 200자까지.",
      })
    else next.href = h
  }
  if (creating || b.visible !== undefined) {
    if (typeof b.visible !== "boolean")
      errors.push({
        field: "visible",
        message: "노출은 켜기 · 끄기(true · false)로 보내 주십시오.",
      })
    else next.visible = b.visible
  }
  return { errors, next }
}

/** 노출 상한(W7 D03 — 백엔드 src/admin/content.ts BANNER_FULL과 같은 글) — 거래처 홈은 노출 배너 앞 HOME_BANNER_MAX개만 그린다 */
const visibleFull = (all: StoredBanner[]) =>
  all.filter((x) => x.visible).length >= HOME_BANNER_MAX
const BANNER_FULL: FieldError = {
  field: "visible",
  message: `거래처 홈에는 노출 배너가 ${HOME_BANNER_MAX}개까지 보입니다. 다른 배너를 숨긴 뒤 노출로 켜 주십시오.`,
}

/** POST /admin/banners — 맨 뒤. 201 · 400 · 422(노출 상한 — visible) */
export function createBanner(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<AdminBanner, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key) return keyRequired("배너 더하기")
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "배너(title · sub · href · visible)를 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  return once<AdminBanner, Problem>(`banner:new:${e.me.id}`, key, b, () => {
    const c = checkBanner(b, true)
    if (c.errors.length) return invalid(c.errors)
    const s = state()
    if (c.next.visible && visibleFull(s.banners)) return invalid([BANNER_FULL])
    const n: StoredBanner = {
      id: nextId(
        "bn-",
        s.banners.map((x) => x.id)
      ),
      title: c.next.title!,
      sub: c.next.sub ?? null,
      href: c.next.href!,
      visible: c.next.visible!,
    }
    s.banners.push(n)
    record(
      e.me,
      "banner.create",
      { type: "banner", id: n.id, label: n.title },
      `배너를 더함 — ${n.visible ? "노출" : "숨김"} · ${n.href}`
    )
    return ok(bannerOf(n), 201)
  })
}

/** PATCH /admin/banners/{id} — 보낸 칸만 · 노출 · 자리. 숨긴 배너를 켜는데 노출이 상한이면 422(visible) */
export function updateBanner(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<AdminBanner, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(title · sub · href · visible · position)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  if (
    ["title", "sub", "href", "visible", "position"].every(
      (k) => b[k] === undefined
    )
  )
    return badRequest("바꿀 칸이 없습니다.")
  return once<AdminBanner, Problem>(`banner:${id}:${e.me.id}`, key, b, () => {
    const s = state()
    const n = s.banners.find((x) => x.id === id)
    if (!n) return notFound("배너", id)
    const c = checkBanner(b, false)
    const to = moveTo(s.banners, b.position, c.errors)
    if (c.errors.length) return invalid(c.errors)
    if (c.next.visible === true && !n.visible && visibleFull(s.banners))
      return invalid([BANNER_FULL])
    const said: string[] = []
    if (c.next.title !== undefined && c.next.title !== n.title)
      said.push(`제목 「${n.title}」 → 「${c.next.title}」`)
    if (c.next.sub !== undefined && c.next.sub !== n.sub)
      said.push("부제를 고침")
    if (c.next.href !== undefined && c.next.href !== n.href)
      said.push(`링크 ${n.href} → ${c.next.href}`)
    if (c.next.visible !== undefined && c.next.visible !== n.visible)
      said.push(c.next.visible ? "노출" : "숨김")
    Object.assign(n, c.next)
    if (to !== undefined) {
      const from = place(s.banners, n, to)
      if (from !== to) said.push(`자리 ${from} → ${to}`)
    }
    if (said.length)
      record(
        e.me,
        "banner.update",
        { type: "banner", id: n.id, label: n.title },
        said.join(" · ")
      )
    return ok(bannerOf(n))
  })
}

/** DELETE /admin/banners/{id} — 204 · 404 */
export function deleteBanner(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<null, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  return once<null, Problem>(`banner-del:${id}:${e.me.id}`, key, null, () => {
    const s = state()
    const n = s.banners.find((x) => x.id === id)
    if (!n) return notFound("배너", id)
    s.banners.splice(s.banners.indexOf(n), 1)
    record(
      e.me,
      "banner.delete",
      { type: "banner", id: n.id, label: n.title },
      "배너를 지움"
    )
    return done()
  })
}
