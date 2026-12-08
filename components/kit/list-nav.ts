"use client"

// 목록 조건을 주소 쿼리에 묶는 훅 — 툴바 · 칩 · 쪽 넘김 · 표 정렬이 함께 쓴다(어드민 시안 S5 결정 1: 주소 쿼리 = API 쿼리).
// 조건을 바꾸면 router.push로 주소를 바꾸고 서버가 다시 그린다. 거르기 · 정렬 · 검색을 바꾸면 page를 지운다(1쪽으로).
// 자리는 그대로 둔다(router.push scroll: false — 6차 고침 23 · Next 기본은 맨 위로 올린다). 쪽 넘김만 표 맨 위로 — ListPagination이 옮긴다(pagination.tsx)
// 기본값(page 1 · 정렬 기본 · 빈 값)은 쿼리에서 뺀다. 검토 모드의 ?state= 같은 나머지 쿼리는 그대로 둔다
// defaults(기본 거르기 — 값이 없으면 서버가 기본으로 읽는 키): 풀면 LIST_ALL(「전체」) · 기본과 같으면 뺀다(W8 라-03 등)
import { useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { useNavBusy } from "@/components/kit/nav-pending"

type Patch = Record<string, string | null | undefined>

/** 기본 거르기가 있는 키의 「전체」 주소 값 */
export const LIST_ALL = "all"

export function useListNav({
  sortDefault,
  defaults,
}: {
  sortDefault?: string
  defaults?: Readonly<Record<string, string>>
} = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  // 주소를 바꾼 뒤 새 화면이 올 때까지 셸 맨 위 막대(W8 운영-07 · R36 — 링크 이동과 같은 표시)
  const [pending, start] = useTransition()
  useNavBusy(pending)
  /** 바뀐 조건을 반영한 주소 */
  const hrefWith = (patch: Patch, opts?: { keepPage?: boolean }) => {
    const p = new URLSearchParams(sp.toString())
    if (!opts?.keepPage) p.delete("page")
    for (const [k, v] of Object.entries(patch)) {
      const def = defaults?.[k]
      if (def !== undefined) {
        if (v == null || v === "") p.set(k, LIST_ALL)
        else if (v === def) p.delete(k)
        else p.set(k, v)
        continue
      }
      const bare =
        v == null ||
        v === "" ||
        (k === "page" && v === "1") ||
        (k === "sort" && v === sortDefault)
      if (bare) p.delete(k)
      else p.set(k, v)
    }
    const s = p.toString()
    return s ? `${pathname}?${s}` : pathname
  }
  return {
    pathname,
    params: sp,
    hrefWith,
    pending,
    go: (patch: Patch, opts?: { keepPage?: boolean; replace?: boolean }) =>
      start(() =>
        // replace — 입력할 때마다 검색(1.11.0 · 라)은 방문 기록을 글자마다 쌓지 않는다
        opts?.replace
          ? router.replace(hrefWith(patch, opts), { scroll: false })
          : router.push(hrefWith(patch, opts), { scroll: false })
      ),
    refresh: () => start(() => router.refresh()),
  }
}
