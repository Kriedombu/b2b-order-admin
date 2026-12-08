"use client"

// 입력할 때마다 거르기(1.11.0 · 라 — 6차 결정 「instant」) — 도메인을 모른다(목록 줄 · 비교 함수를 받는다).
//  - 받은 줄이 그 조건의 전부면(주소에 검색어 없음 · total ≤ size) 브라우저에서 거른다 — 서버 왕복 없음 · 주소 그대로(Enter · 「검색」을 누르면 주소에)
//  - 아니면(쌓이는 목록 · 비교 함수 없음) 서버 질의(onServer — 목록은 주소 replace · page 지움)
//  - 0.3초 기다림 · 같은 값 한 번 · 한글 조합 중에도 칸의 글로 — ToolbarSearch가 맡는다(6차 #16-18 — 여기서 또 기다리면 0.6초가 된다)
//  - 주소의 검색어가 바뀌면(서버에 반영 · 칩 ✕ · 뒤로) 브라우저 거르기를 지운다
// useSearchField(6차 #29) — 검색 칸 고르기는 검색어가 비었으면 칸만 바꾸고(주소 · 불러오기 없음) 검색할 때 고른 칸을 함께 싣는다 · 검색어가 있으면 그 칸으로 다시 거른다(replace)
import { useState } from "react"

export function useInstantSearch<T>({
  rows,
  total,
  size,
  currentQ,
  localMatch,
  onServer,
}: {
  rows: T[]
  total: number
  size: number
  /** 주소의 검색어(서버가 이미 거른 글) */
  currentQ: string | undefined
  /** 브라우저에서 비교 — null이면 늘 서버 */
  localMatch: ((row: T, q: string) => boolean) | null
  /** 서버 질의(주소 바꾸기) */
  onServer: (q: string) => void
}) {
  const [localQ, setLocalQ] = useState("")
  const [seen, setSeen] = useState(currentQ)
  if (seen !== currentQ) {
    setSeen(currentQ)
    setLocalQ("")
  }
  const complete = !currentQ && total <= size && localMatch !== null
  const shown =
    complete && localQ ? rows.filter((r) => localMatch(r, localQ)) : rows
  return {
    rows: shown,
    total: complete && localQ ? shown.length : total,
    /** 브라우저에서 거르는 중인 글(없으면 "") */
    localQ: complete ? localQ : "",
    onInput: (q: string) => {
      if (complete) {
        setLocalQ(q)
        return
      }
      if (q === (currentQ ?? "")) return
      onServer(q)
    },
    /** Enter · 「검색」 · 지우기 — 브라우저 거르기를 지운다(기다리던 입력 질의는 ToolbarSearch가 버린다) */
    cancel: () => {
      setLocalQ("")
    },
  }
}

/** 검색 칸 고르기 상태(6차 #29) — 주소의 field로 시작하고 주소가 바뀌면 따라간다. 칸만 바꿀 때는 주소에 싣지 않는다 */
export function useSearchField(urlField: string | undefined, all = "all") {
  const [value, setValue] = useState(urlField ?? all)
  const [seen, setSeen] = useState(urlField)
  if (seen !== urlField) {
    setSeen(urlField)
    setValue(urlField ?? all)
  }
  /** 주소 조각 — 「전체」면 뺀다 */
  const patch = (f: string = value) => ({ field: f === all ? null : f })
  return {
    value,
    /** 비교 함수에 넘길 칸(「전체」면 없음) */
    field: value === all ? undefined : value,
    patch,
    /** 칸을 바꿈 — 검색어(q)가 비었으면 칸만 · 있으면 그 칸으로 다시 거름(go — 주소 replace) */
    change: (
      f: string,
      q: string,
      go: (p: { q: string; field: string | null }) => void
    ) => {
      setValue(f)
      if (q) go({ q, ...patch(f) })
    },
  }
}
