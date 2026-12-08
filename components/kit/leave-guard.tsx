"use client"

// 떠날 때 안내(6차 「초안」 결정 — 입력을 새로고침 뒤에도 남기지 않고, 페이지를 떠나면 입력이 없어진다고 안내하는 창을 둔다 · 흔한 꼴).
// 입력한 칸이 있는 동안(dirty)만 켜진다. 입력을 저장해 두지 않는다(초안 저장 · 되살리기 없음).
//  - 앱 안 이동: 같은 출처 링크(사이드바 · 빵부스러기 · 「목록」 등 — 문서 capture 단계에서 가로챔) · 브라우저 뒤로 → 우리 확인 창(HeroUI)
//    뒤로는 같은 주소의 기록 한 칸(표지)을 쌓아 두고 popstate에서 표지를 다시 쌓은 뒤 창을 연다 — 「나가기」면 두 칸 뒤로(표지 · 이 화면)
//  - 새로 고침 · 창 닫기 · 주소 직접 입력: 브라우저 기본 경고(beforeunload — 글은 브라우저가 정해 바꿀 수 없다)
//  - 새 탭(⌘ · Ctrl · 가운데 단추) · 다운로드 · target=_blank · 같은 화면 안 #조각은 묻지 않는다
// 쓰는 쪽: const leave = useLeaveGuard(dirty) → 폼의 「목록」 · 「취소」 단추는 leave.go(href) · 저장 성공 뒤 옮길 때는 leave.done(href) · JSX 끝에 {leave.dialog}
// 안내가 꺼지면(입력 없음 · 발송 · 저장) 쌓아 둔 표지 칸을 걷는다 — 뒤로가 헛돌지 않게
import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDanger } from "@/components/kit/confirm"
import { common } from "@/lib/copy/common"

/** 뒤로 가기 표지 — 이 기록 칸은 같은 주소의 사본(Next가 내부 상태를 복사해 넣는다) */
const MARK = "__leaveGuard"

type Pending = { kind: "href"; href: string } | { kind: "back" }

export function useLeaveGuard(
  dirty: boolean,
  { body = common.leave.body }: { body?: ReactNode } = {}
): {
  /** 폼 안 단추로 옮길 때 — 입력이 있으면 창 · 없으면 바로 */
  go: (href: string) => void
  /** 저장에 성공해 일부러 옮길 때(묻지 않게 — 옮기기는 쓰는 쪽이) */
  release: () => void
  /** 저장에 성공해 그 화면으로 옮김(묻지 않음 · 표지 칸은 새 화면으로 바꿈) */
  done: (href: string) => void
  dialog: ReactNode
} {
  const router = useRouter()
  const [pending, setPending] = useState<Pending | null>(null)
  const leaving = useRef(false)
  /** 표지 칸을 쌓아 두었고 지금 그 칸 위다(history.state 표시만으로는 모른다 — Next가 새로 그릴 때 replaceState로 자기 상태를 다시 써 표시가 지워진다 · 실측) */
  const armed = useRef(false)

  // 새로 고침 · 창 닫기 — 브라우저 기본 경고
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault()
    }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  // 같은 출처 링크 — React · Next Link보다 먼저(문서 capture) 가로챈다
  useEffect(() => {
    if (!dirty) return
    const onClick = (e: MouseEvent) => {
      if (leaving.current || e.defaultPrevented) return
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return
      const a = (e.target as Element | null)?.closest?.("a[href]")
      if (!(a instanceof HTMLAnchorElement)) return
      if (a.target && a.target !== "_self") return
      if (a.hasAttribute("download")) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      if (url.pathname === location.pathname && url.search === location.search)
        return
      e.preventDefault()
      e.stopPropagation()
      setPending({ kind: "href", href: url.pathname + url.search + url.hash })
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [dirty])

  // 브라우저 뒤로 — 같은 주소의 표지 칸을 쌓아 두고, 표지에서 물러나면(popstate) 다시 쌓고 창
  useEffect(() => {
    if (!dirty) return
    if (!armed.current) {
      history.pushState({ [MARK]: true }, "", location.href)
      armed.current = true
    }
    const onPop = () => {
      if (leaving.current || history.state?.[MARK]) return
      history.pushState({ [MARK]: true }, "", location.href)
      setPending({ kind: "back" })
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [dirty])

  // 안내가 꺼지면(입력이 없어짐 · 발송 · 저장) 쌓아 둔 표지 칸을 걷는다 — 남겨 두면 뒤로 한 번이 같은 화면에 머문다(2026-11-15).
  //   표지 칸을 쌓아 두었을 때만(armed) 한 칸 뒤로(같은 주소의 원래 칸) · 그 popstate는 Next에 넘기지 않는다(window capture가 target 단계에서 Next 리스너보다 먼저).
  //   같은 주소라 옮길 것이 없다 — 넘겨도 발송 뒤 새 판이 그대로였지만(세 엔진 실측) 그 칸에 적힌 옛 트리로 되돌릴 여지를 없애는 예방(추정) · 1초 안에 오지 않으면 거둔다
  useEffect(() => {
    if (dirty || leaving.current || !armed.current) return
    armed.current = false
    let done = false
    const swallow = (e: PopStateEvent) => {
      e.stopImmediatePropagation()
      stop()
    }
    const stop = () => {
      if (done) return
      done = true
      window.removeEventListener("popstate", swallow, true)
    }
    window.addEventListener("popstate", swallow, true)
    history.back()
    const t = setTimeout(stop, 1000)
    return () => clearTimeout(t)
  }, [dirty])

  const leave = (p: Pending) => {
    leaving.current = true
    if (p.kind === "back") {
      // 표지 · 이 화면 두 칸 뒤로
      history.go(-2)
      return
    }
    // 표지 칸 위면 그 칸을 새 화면으로 바꾼다(뒤로 가면 이 화면 한 번)
    if (armed.current) router.replace(p.href)
    else router.push(p.href)
  }

  return {
    go: (href) =>
      dirty ? setPending({ kind: "href", href }) : router.push(href),
    release: () => {
      leaving.current = true
    },
    done: (href) => {
      // 저장 · 초대 성공 뒤 옮김 — 묻지 않고 · 표지 칸 위면 그 칸을 새 화면으로(뒤로가 같은 화면에 머물지 않게)
      leaving.current = true
      if (armed.current) router.replace(href)
      else router.push(href)
    },
    dialog: (
      <ConfirmDanger
        isOpen={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={common.leave.title}
        body={body}
        action={common.leave.action}
        cancel={common.leave.cancel}
        onConfirm={() => {
          if (pending) leave(pending)
        }}
      />
    ),
  }
}
