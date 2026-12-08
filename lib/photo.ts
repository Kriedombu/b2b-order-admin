// 상품 사진 줄이기(브라우저 — 1.4.0 · 백엔드 레포 docs/이미지-설계안.md §2-5 · §3 Q3 · Q4) — 고른 파일 하나 → 긴 변 400 · 1200 JPEG 두 벌
//  - 형식은 고를 때 파일 형식(JPG · PNG · WebP)으로 먼저 거른다 — HEIC 등은 「JPG · PNG로 올려 주세요」. 이름만 .jpg인 다른 파일은 그림으로 읽히지 않아 거절된다
//  - 방향: createImageBitmap(imageOrientation "from-image")이 EXIF 방향대로 세운다. 그 값을 모르는 옛 판 브라우저(TypeError)면 옵션 없이 다시 부른다 —
//    지금 엔진은 옵션 없이도 EXIF 방향을 적용한다(이미지 새 검토 IR-21 · 검토 세션 실측). canvas로 다시 인코딩하면 촬영 위치(EXIF GPS) 같은 메타데이터가 남지 않는다
//  - 투명한 PNG · WebP는 흰 바탕 위에 그린다(JPEG에는 투명이 없다 — 그냥 두면 검게 나온다). 원본보다 크게 늘리지 않는다
//  - 한 장이 2MB(IMAGE_MAX_BYTES — 데모 전환 · 1.14.0)를 넘으면 품질을 낮춰 다시 인코딩(0.85 → 0.7 → 0.55 → 0.4)
//  - Safari · Firefox의 방향 보정 · 아주 큰 사진(수천만 화소)의 메모리는 실측 전(설계안 §6 — 사람 손 시험 줄)
import { IMAGE_ACCEPT, IMAGE_MAX_BYTES, IMAGE_SIZES } from "@/lib/b2b"

/** JPEG 품질 — 처음 0.85 · 한 장이 상한(IMAGE_MAX_BYTES 2MB — 1.14.0)을 넘으면 차례로 낮춰 다시 줄인다(그래도 넘으면 그대로 보내 서버 글을 보인다) */
const QUALITIES = [0.85, 0.7, 0.55, 0.4] as const

export type PhotoPair = { small: Blob; large: Blob }

/** 고른 파일의 형식이 받는 것인가(파일 형식 글 — 브라우저가 확장자로 채운다) */
export const isAcceptedPhoto = (file: File) =>
  (IMAGE_ACCEPT as readonly string[]).includes(file.type)

async function encode(
  bitmap: ImageBitmap,
  longSide: number
): Promise<Blob | null> {
  const scale = Math.min(1, longSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  if (!ctx) return null
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(bitmap, 0, 0, w, h)
  let blob: Blob | null = null
  for (const q of QUALITIES) {
    blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/jpeg", q)
    )
    if (!blob || blob.size <= IMAGE_MAX_BYTES) return blob
  }
  return blob
}

/** 파일 → 두 크기 JPEG. 그림으로 읽지 못하면 null */
export async function toJpegPair(file: File): Promise<PhotoPair | null> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch (e) {
    if (!(e instanceof TypeError)) return null
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      return null
    }
  }
  try {
    const [small, large] = await Promise.all([
      encode(bitmap, IMAGE_SIZES.small),
      encode(bitmap, IMAGE_SIZES.large),
    ])
    return small && large ? { small, large } : null
  } finally {
    bitmap.close()
  }
}
