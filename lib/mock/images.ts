// 목 상품 사진(1.4.0 초안 — 계약 adminUploadProductImage · adminArrangeProductImages · 백엔드 레포 docs/이미지-설계안.md §2-2 흐름)
//  - 키는 서버(목)가 정한다 — i_ + base32 26자 · 불변(같은 키에 덮어쓰지 않는다). 주소는 서버가 만든 절대 주소(화면은 받은 주소를 그대로 쓴다):
//    견본 키 = 정적 파일 public/mock-images/p/<키>/(사용자 웹 원본의 사본) · 올린 키 = 목 그림 주소 /mock-media/<키>/<크기>.jpg(app/mock-media — 바이트는 목 상태)
//    주소의 출발점은 MOCK_MEDIA_ORIGIN(서버 환경 변수 · 이 파일에서 처음 쓰는 이름 — 다른 기기에서 검토할 때) → 없으면 이 서버 포트(next dev · start가 PORT를 채운다)의 localhost
//  - 대표(1.5.0 — 순서와 따로 · 사용자 결정 2026-10-27): cover = images 안의 키 · 사진이 있으면 늘 하나 · 없으면 null
//  - 올리기 = 끝 자리에 붙임(첫 장이면 대표) · 대표를 바꾸면(replace = cover) 새 키가 대표를 이어받는다 · replace(바꿀 키)가 있으면 그 자리에 새 사진 · 옛 키는 삭제 큐(장수 그대로라 5장이어도 됨 · 붙어 있지 않으면 409 IMAGES_CHANGED — W2 판정 G8). 형식은 첫 바이트(JPEG FF D8 FF) · 용량은 한 파일 IMAGE_MAX_BYTES(본문이 두 배를 넘으면 읽지 않고) — 409 IMAGE_INVALID ·
//    이미 5장이면 409 IMAGE_LIMIT. Idempotency-Key를 받지 않는다(계약 — 선례 uploadFile)
//  - 고치기 = 최종 키 목록 전체 + 최종 대표: base · baseCover(화면이 불러온 목록 · 대표)가 지금과 다르면 409 IMAGES_CHANGED(대표만 바뀐 것도) →
//    겹친 키 · base에 없는 키 · cover가 keys 밖 · keys가 있는데 cover null · keys가 비었는데 cover 있음은 422 → 빠진 키는 삭제 큐(유예 8일).
//    서버는 대표를 고르지 않고 검사만 한다(대표를 뺀 화면이 남은 것의 첫째를 cover로 보낸다)
//  - 감사는 기존 product.update에 요약(사진 추가 · 순서 · 뺌 — 새 감사 행동을 만들지 않는다 · 설계안 §2-3)
//  - replace가 사진 키 꼴(KEY_RE) 밖이면 400(빈 글은 「없음」 — 백엔드와 같다)
//  - 검토 상태: photo_fail → 올리기 503 STORAGE_UNAVAILABLE(저장소 쓰기 실패 흉내) · conflict → 고치기 409 IMAGES_CHANGED · error → 500
import { randomBytes } from "node:crypto"

import type {
  AdminProductImages,
  ProductImage,
  ProductImageRejected,
  Problem,
} from "@/lib/api/types"
import { IMAGE_LIMIT, IMAGE_MAX_BYTES } from "@/lib/b2b"
import { guardBackendMode } from "@/lib/mock/guard"

import { record } from "./audit"
import { badRequest, failure, invalid, type BizState } from "./biz"
import { ok, problem, type MockResponse } from "./http"
import { mediaOrigin } from "@/lib/media-origin"
import { enter } from "./session"
import { state } from "./store"

const DAY = 86_400_000
/** 삭제 유예(설계안 §1 ③ — 백업 · PITR 7일보다 길게) */
const GRACE_DAYS = 8

export function toImage(key: string): ProductImage {
  const base = state().imageFiles.has(key)
    ? `${mediaOrigin()}/mock-media/${key}`
    : `${mediaOrigin()}/mock-images/p/${key}`
  return { key, small: `${base}/small.jpg`, large: `${base}/large.jpg` }
}

const B32 = "abcdefghijklmnopqrstuvwxyz234567"
/** 사진 키 꼴(계약 ProductImage.key · replace pattern) */
const KEY_RE = /^i_[a-z2-7]{26}$/
/** 새 키 — i_ + base32 26자(계약 ProductImage.key 꼴) */
function newKey(): string {
  const bytes = randomBytes(26)
  return "i_" + Array.from(bytes, (b) => B32[b & 31]).join("")
}

const isJpeg = (b: Uint8Array) =>
  b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff

/** 받은 본문 — 두 파일 · 너무 큼(다 읽지 않음) · multipart가 아님 · 칸이 빠짐 */
export type ImageForm =
  | { small: Uint8Array; large: Uint8Array; replace: string | null }
  | "too_large"
  | "bad_form"

/** multipart 본문 읽기 — Content-Length가 두 파일 상한 + 여유를 넘으면 읽지 않는다(설계안 §2-3 「본문 상한을 다 받지 않고」) */
export async function readImageForm(req: Request): Promise<ImageForm> {
  guardBackendMode("readImageForm")
  const length = Number(req.headers.get("content-length") ?? 0)
  if (length > IMAGE_MAX_BYTES * 2 + 65_536) return "too_large"
  const form = await req.formData().catch(() => null)
  const small = form?.get("small")
  const large = form?.get("large")
  const replace = form?.get("replace") ?? null
  if (
    !(small instanceof Blob) ||
    !(large instanceof Blob) ||
    (replace !== null && typeof replace !== "string")
  )
    return "bad_form"
  return {
    small: new Uint8Array(await small.arrayBuffer()),
    large: new Uint8Array(await large.arrayBuffer()),
    replace: replace || null,
  }
}

const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "상품을 찾을 수 없습니다",
    `${id} 상품이 없습니다. 주소가 틀렸을 수 있습니다. 목록에서 다시 찾아 주십시오.`
  )

const rejected = (
  status: 409 | 503,
  code: ProductImageRejected["code"],
  title: string,
  detail: string
) => problem(status, code, title, detail)

const changed = () =>
  rejected(
    409,
    "IMAGES_CHANGED",
    "다른 관리자가 사진을 바꿨습니다",
    "불러온 뒤 사진 목록이 바뀌었습니다. 다시 불러온 뒤 다시 해 주십시오."
  )

const listOf = (p: {
  images: string[]
  cover: string | null
}): AdminProductImages => ({
  images: p.images.map(toImage),
  cover: p.cover,
})

/** POST /admin/products/{id}/images — 201 · 400 · 404 · 409 IMAGE_INVALID · IMAGE_LIMIT · IMAGES_CHANGED(replace) · 503 STORAGE_UNAVAILABLE */
export function uploadImage(
  cookie: string | undefined,
  id: string,
  form: ImageForm,
  st?: BizState
): MockResponse<AdminProductImages, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const p = state().products.find((x) => x.id === id)
  if (!p) return notFound(id)
  if (form === "bad_form")
    return badRequest(
      "사진을 multipart 본문의 small · large 두 칸(JPEG)으로 보내 주십시오."
    )
  // replace는 계약 pattern(사진 키)만 — 빈 글은 「없음」(백엔드 62105bf와 같은 자리 · 같은 문구 — 이미지 새 검토 IR-06 · IR-26 ⑥)
  if (form !== "too_large" && form.replace && !KEY_RE.test(form.replace))
    return badRequest(
      "바꿀 사진(replace)은 사진 키(i_로 시작하는 28자)로 보내 주십시오."
    )
  if (
    form === "too_large" ||
    form.small.length > IMAGE_MAX_BYTES ||
    form.large.length > IMAGE_MAX_BYTES
  )
    return rejected(
      409,
      "IMAGE_INVALID",
      "사진이 너무 큽니다",
      `줄인 사진 한 장은 ${IMAGE_MAX_BYTES / 1024 / 1024}MB까지입니다. 다른 사진으로 다시 올려 주십시오.`
    )
  if (!isJpeg(form.small) || !isJpeg(form.large))
    return rejected(
      409,
      "IMAGE_INVALID",
      "사진 형식이 아닙니다",
      "보낸 파일이 JPEG 사진이 아닙니다. JPG · PNG · WebP 사진을 선택해 다시 올려 주십시오."
    )
  // 백엔드 순서(설계안 §2-2 · 백엔드 src/admin/images.ts): 저장소 쓰기(실패면 503 — 붙지 않음 · 바꾸기면 옛 사진 그대로) → 상품 줄 잠금 뒤 바꿀 키 · 장수 검사
  if (st === "photo_fail")
    return rejected(
      503,
      "STORAGE_UNAVAILABLE",
      "사진을 저장하지 못했습니다",
      "저장소에 쓰지 못해 사진이 붙지 않았습니다. 잠시 뒤 다시 올려 주십시오."
    )
  const s = state()
  const key = newKey()
  const target = { type: "product", id: p.id, label: `${p.sku} ${p.name}` }
  if (form.replace) {
    const at = p.images.indexOf(form.replace)
    if (at < 0) return changed()
    s.imageFiles.set(key, { small: form.small, large: form.large })
    p.images[at] = key
    if (p.cover === form.replace) p.cover = key
    s.imageDeleteQueue.push({
      key: form.replace,
      dueAt: new Date(Date.now() + GRACE_DAYS * DAY).toISOString(),
      reason: "detached",
    })
    record(
      e.me,
      "product.update",
      target,
      `사진 바꿈 — ${at + 1}번째(모두 ${p.images.length}장)`
    )
    return ok(listOf(p), 201)
  }
  if (p.images.length >= IMAGE_LIMIT)
    return rejected(
      409,
      "IMAGE_LIMIT",
      `사진이 이미 ${IMAGE_LIMIT}장입니다`,
      `상품당 사진은 ${IMAGE_LIMIT}장까지입니다. 하나를 뺀 뒤 다시 올려 주십시오.`
    )
  s.imageFiles.set(key, { small: form.small, large: form.large })
  p.images.push(key)
  p.cover ??= key
  record(
    e.me,
    "product.update",
    target,
    `사진 추가 — ${p.images.length}번째(모두 ${p.images.length}장)`
  )
  return ok(listOf(p), 201)
}

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i])
const isKeys = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((k) => typeof k === "string")
const isKeyOrNull = (v: unknown): v is string | null =>
  v === null || typeof v === "string"

/** PATCH /admin/products/{id}/images — 200 · 400 · 404 · 409 IMAGES_CHANGED(목록 · 대표) · 422(키 · 대표 규칙) */
export function arrangeImages(
  cookie: string | undefined,
  id: string,
  body: unknown,
  st?: BizState
): MockResponse<AdminProductImages, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const b = (body ?? {}) as {
    base?: unknown
    keys?: unknown
    cover?: unknown
    baseCover?: unknown
  }
  if (
    !body ||
    typeof body !== "object" ||
    !isKeys(b.base) ||
    !isKeys(b.keys) ||
    !isKeyOrNull(b.cover) ||
    !isKeyOrNull(b.baseCover)
  )
    return badRequest(
      "불러온 목록(base) · 최종 목록(keys)은 키 배열로, 불러온 대표(baseCover) · 최종 대표(cover)는 키나 null로 보내 주십시오."
    )
  const s = state()
  const p = s.products.find((x) => x.id === id)
  if (!p) return notFound(id)
  const base = b.base
  const keys = b.keys
  const cover = b.cover
  if (st === "conflict" || !sameList(p.images, base) || p.cover !== b.baseCover)
    return changed()
  if (new Set(keys).size !== keys.length)
    return invalid([
      { field: "keys", message: "같은 사진이 두 번 들어 있습니다." },
    ])
  if (keys.some((k) => !base.includes(k)))
    return invalid([
      {
        field: "keys",
        message:
          "불러온 목록에 없는 사진이 있습니다. 새 사진은 올리기로만 붙습니다.",
      },
    ])
  if (keys.length ? cover === null || !keys.includes(cover) : cover !== null)
    return invalid([
      {
        field: "cover",
        message: keys.length
          ? "대표는 남는 사진 중 하나여야 합니다."
          : "사진을 모두 빼면 대표도 비워 주십시오.",
      },
    ])
  const removed = base.filter((k) => !keys.includes(k))
  const kept = base.filter((k) => keys.includes(k))
  const said: string[] = []
  if (removed.length) said.push(`사진 뺌 ${removed.length}장`)
  if (!sameList(kept, keys)) said.push("사진 순서 바꿈")
  if (cover !== null && cover !== p.cover) said.push("대표 사진 바꿈")
  const due = new Date(Date.now() + GRACE_DAYS * DAY).toISOString()
  for (const key of removed)
    s.imageDeleteQueue.push({ key, dueAt: due, reason: "detached" })
  p.images = [...keys]
  p.cover = cover
  if (said.length)
    record(
      e.me,
      "product.update",
      { type: "product", id: p.id, label: `${p.sku} ${p.name}` },
      `${said.join(" · ")}(모두 ${keys.length}장)`
    )
  return ok(listOf(p))
}

/** 목 그림 주소의 바이트(app/mock-media) — 올린 키만. 없으면 null */
export function imageBytes(
  key: string,
  size: "small" | "large"
): Uint8Array | null {
  return state().imageFiles.get(key)?.[size] ?? null
}
