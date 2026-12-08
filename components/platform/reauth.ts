"use client"

// 비밀번호 다시 확인 10분(1.11.0 · 사 — 고침 26) — 내려받기 창(감사 · 주문 CSV · 엑셀 「주문 전체」)이 함께 쓴다.
//  - 창이 열릴 때: 셸의 내 정보(useUser — 레이아웃이 그린 때의 값) · 이 탭이 마지막으로 안 값 중 늦은 것으로 먼저 정하고, GET /admin/me로 지금 값을 다시 읽는다
//  - 창 안(reauthUntil이 지금보다 뒤)이면 비밀번호 칸 없이 내려받는다 · 서버가 403 REAUTH_REQUIRED면 expire() → 칸이 나타난다
//  - 비밀번호로 받은 뒤 refresh() — 서버가 연 창 끝 시각을 다시 읽는다(시계는 서버 기준)
import { useEffect, useState } from "react"

import { useUser } from "@/components/shell/user"
import { readMe } from "@/lib/api/client"

/** 이 탭이 마지막으로 안 창 끝(ms · 0 = 없음) — 셸의 내 정보는 쪽을 옮겨도 그대로라 늦을 수 있다 */
let known = 0

const at = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0)
/** 지난 창은 0으로(그릴 때가 아니라 값을 정할 때 시계를 본다) */
const live = (t: number) => (t > Date.now() ? t : 0)

export function useReauth() {
  const me = useUser()
  const [until, setUntil] = useState(() =>
    live(Math.max(at(me.reauthUntil), known))
  )
  const load = async () => {
    const r = await readMe()
    if (!r.ok) return
    known = at(r.data.reauthUntil)
    setUntil(live(known))
  }
  useEffect(() => {
    let on = true
    void readMe().then((r) => {
      if (!on || !r.ok) return
      known = at(r.data.reauthUntil)
      setUntil(live(known))
    })
    return () => {
      on = false
    }
  }, [])
  return {
    /** 창 끝(ms) — 창 밖이면 null */
    until: until || null,
    /** 서버가 403 REAUTH_REQUIRED — 창이 없다 */
    expire: () => {
      known = 0
      setUntil(0)
    },
    /** 비밀번호로 받은 뒤 — 서버가 연 창을 다시 읽는다 */
    refresh: load,
  }
}
