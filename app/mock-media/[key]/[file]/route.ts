import { imageBytes } from "@/lib/mock/images"

// GET /mock-media/<키>/<small|large>.jpg — 목 그림 주소(계약 밖 · 목 전용). 목 올리기가 응답에 준 주소를 화면이 그대로 연다
//   실제(백엔드)는 저장소 공개 주소라 로그인 없이 받는다 — 같게: 확장자로 끝나 Proxy matcher가 건너뛴다(세션 검사 없음)
//   키는 불변이라 오래 둔다(백엔드 객체 머리글 Cache-Control: public, max-age=31536000, immutable — 설계안 §2-4)
type Ctx = { params: Promise<{ key: string; file: string }> }

export async function GET(_req: Request, { params }: Ctx) {
  const { key, file } = await params
  const size =
    file === "small.jpg" ? "small" : file === "large.jpg" ? "large" : null
  const bytes = size && imageBytes(key, size)
  if (!bytes) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
    },
  })
}
