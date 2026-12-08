// 상품 사진 구역의 상태(1.4.0 — 백엔드 레포 docs/이미지-설계안.md §2-5) — 레이아웃 · 접근성 · 캡처 게이트가 같은 목록을 연다
//   빈(0장) · 올리는 중 · 실패(이유 + 다시) · 5장(올리기 막힘 + 이유 · 대표 셋째 — 1.5.0) · 409(다른 관리자가 바꿈 + 다시 불러오기) · 빼기 확인 창 · 대표 빼기 확인 창(「대표가 사진 1로 바뀝니다」)
// cover — 「대표」 표시가 있어야 할 줄 번호(1부터 · 레이아웃이 잰다 — 대표는 순서와 따로)
//   올리는 중 · 실패는 브라우저가 올리기 요청을 붙잡거나(응답하지 않음) 503으로 답한다 — 목을 바꾸지 않아 게이트를 함께 돌려도 서로 걸리지 않는다.
//   409는 검토 상태 conflict(목이 바꾸기 전에 409) — 이것도 목을 바꾸지 않는다
// { id, path(쪽 경로 — 상태 쿼리 포함), run(page) — 상태를 연다(끝나면 그 상태가 보인다) · dialog(확인 창이면 true) }
import { readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../..")
const JPG = readFileSync(
  path.join(root, "public/mock-images/p/i_5i2rzvswxcspsmljeqnws7527t/large.jpg")
)
const region = (p) => p.getByRole("region", { name: "이미지" })
const choose = (p) =>
  p
    .locator('[data-photo-input="add"]')
    .setInputFiles({ name: "사진.jpg", mimeType: "image/jpeg", buffer: JPG })
const show = (p) => region(p).scrollIntoViewIfNeeded()

export const PHOTO_STATES = [
  {
    id: "empty",
    label: "빈",
    path: "/products/bx-0105",
    run: async (p) => {
      await region(p).getByText("이미지가 없습니다").waitFor()
      await show(p)
    },
  },
  {
    id: "uploading",
    label: "올리는 중",
    path: "/products/bx-0105",
    run: async (p) => {
      await p.route("**/api/admin/products/*/images", () => {})
      await choose(p)
      await region(p).locator('[data-photo-pending="uploading"]').waitFor()
      await show(p)
    },
  },
  {
    id: "failed",
    label: "실패",
    path: "/products/bx-0105",
    run: async (p) => {
      await p.route("**/api/admin/products/*/images", (r) =>
        r.fulfill({
          status: 503,
          contentType: "application/problem+json",
          body: JSON.stringify({
            type: "/problems/storage-unavailable",
            title: "사진을 저장하지 못했습니다",
            status: 503,
            code: "STORAGE_UNAVAILABLE",
            detail:
              "저장소에 쓰지 못해 사진이 붙지 않았습니다. 잠시 뒤 다시 올려 주십시오.",
          }),
        })
      )
      await choose(p)
      await region(p).locator('[data-photo-pending="failed"]').waitFor()
      await show(p)
    },
  },
  {
    id: "full",
    label: "5장 · 대표 셋째",
    path: "/products/tp-0301",
    cover: 3,
    run: async (p) => {
      await region(p).locator("[data-photo-full]").waitFor()
      await show(p)
    },
  },
  {
    id: "conflict",
    label: "409",
    path: "/products/bx-0101?state=conflict",
    cover: 1,
    run: async (p) => {
      await p.getByRole("button", { name: "이미지 2 위로" }).click()
      await region(p).getByRole("alert").waitFor()
      await show(p)
    },
  },
  {
    id: "confirm-remove",
    label: "빼기 확인 창",
    path: "/products/bx-0101",
    dialog: true,
    run: async (p) => {
      await p.getByRole("button", { name: "이미지 2 삭제" }).click()
      await p.locator('[role="alertdialog"]:not(.toast-region *)').waitFor()
    },
  },
  {
    id: "confirm-remove-cover",
    label: "대표 빼기 확인 창",
    path: "/products/tp-0301",
    dialog: true,
    run: async (p) => {
      await p.getByRole("button", { name: "이미지 3 삭제" }).click()
      await p
        .locator('[role="alertdialog"]:not(.toast-region *)')
        .getByText("대표 이미지가 이미지 1로 변경됩니다", { exact: false })
        .waitFor()
    },
  },
]
