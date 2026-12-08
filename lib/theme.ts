// 화면 모드 — 시스템(기본 · OS 설정을 따름) · 라이트 · 다크. 토큰은 app/globals.css 두 블록(:root 라이트 · [data-theme="dark"] 다크)
//   표시: <html data-theme="light|dark" class="light|dark" style="color-scheme: …"> — 날짜 칸 · 스크롤바 같은 브라우저 기본 부품도 color-scheme을 따른다
//         <html data-theme-mode="system|light|dark"> — 고른 모드. 셸은 서버에서 그려지고 서버는 고른 값을 모른다 → 상단바 단추 아이콘은 이 표시를 보고 CSS로 고른다(수화 전에도 맞는 아이콘)
//   고른 값: 브라우저 저장소 localStorage THEME_KEY("light" · "dark" — 시스템은 지운다). 저장소가 막혀 있으면(사생활 모드 등) 이 탭에서만 기억하고 새로 열면 시스템
//   첫 화면: 루트 레이아웃 <head>의 인라인 스크립트(THEME_SCRIPT — components/theme/theme-script.tsx)가 그리기 전에 붙인다(깜박임 없음).
//     CSP의 script-src(lib/csp.ts · W8 D24)는 이 글의 해시로 이 스크립트를 들인다 — 글을 바꾸면 해시도 저절로 바뀐다
//   브라우저 틀 색(theme-color — W8 R41): 루트 레이아웃 viewport가 라이트 · 다크 두 meta(media)를 두고, 고른 모드가 있으면 둘 다 그 색으로(THEME_COLOR — 상단바 바탕 --background)
// 값 import를 두지 않는다 — 점검 스크립트(scripts/check-theme.mjs)가 이 파일을 Node로 읽는다

export type ThemeMode = "system" | "light" | "dark"
export type Theme = "light" | "dark"

/** 브라우저 저장소 이름 */
export const THEME_KEY = "admin-theme"
/** 같은 탭 안 알림(저장소 이벤트는 다른 탭에만 온다) */
const THEME_EVENT = "admin-theme-change"
const DARK_QUERY = "(prefers-color-scheme: dark)"
/** 브라우저 틀 색 — app/globals.css --background(라이트 :root · 다크 블록)와 같은 값 */
export const THEME_COLOR = { light: "#ffffff", dark: "#161b23" } as const

// 저장소에 쓰지 못했을 때 이 탭에서만 쓰는 값
let memory: ThemeMode | null = null

/** 고른 모드 — 저장 값이 없거나 꼴이 아니면 시스템 */
export function readMode(): ThemeMode {
  if (memory) return memory
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === "light" || v === "dark" ? v : "system"
  } catch {
    return "system"
  }
}

/** 모드 → 실제 판(시스템이면 OS 설정) */
export function resolveTheme(mode: ThemeMode): Theme {
  if (mode !== "system") return mode
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(DARK_QUERY).matches
    ? "dark"
    : "light"
}

/** <html>에 판을 붙인다(첫 화면 스크립트와 같은 일) */
export function applyTheme(mode: ThemeMode = readMode()) {
  const theme = resolveTheme(mode)
  const html = document.documentElement
  html.setAttribute("data-theme", theme)
  html.classList.remove(theme === "dark" ? "light" : "dark")
  html.classList.add(theme)
  html.style.colorScheme = theme
  html.setAttribute("data-theme-mode", mode)
  // theme-color — 시스템이면 meta마다 제 media의 색 · 고른 모드면 모두 그 색
  for (const m of document.querySelectorAll('meta[name="theme-color"]'))
    m.setAttribute(
      "content",
      THEME_COLOR[
        mode === "system"
          ? (m.getAttribute("media") ?? "").includes("dark")
            ? "dark"
            : "light"
          : theme
      ]
    )
}

/** 모드를 고른다 — 저장(시스템은 지움) · 바로 붙임 · 같은 탭의 구독자에게 알림 */
export function setMode(mode: ThemeMode) {
  memory = null
  try {
    if (mode === "system") localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, mode)
  } catch {
    memory = mode
  }
  applyTheme(mode)
  window.dispatchEvent(new Event(THEME_EVENT))
}

/** 모드 · 판이 바뀔 때 — 이 탭에서 고름 · 다른 탭에서 고름(저장소 이벤트) · OS 설정 바뀜. 끊는 함수를 돌려준다 */
export function subscribeTheme(onChange: () => void) {
  const media =
    typeof window.matchMedia === "function"
      ? window.matchMedia(DARK_QUERY)
      : null
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY || e.key === null) onChange()
  }
  window.addEventListener(THEME_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  media?.addEventListener("change", onChange)
  return () => {
    window.removeEventListener(THEME_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
    media?.removeEventListener("change", onChange)
  }
}

/** 첫 화면 스크립트 — 쪽을 그리기 전에 <html>에 판을 붙인다(applyTheme과 같은 일 · 저장소가 막혀도 시스템으로) */
export const THEME_SCRIPT = `(function(){var m;try{m=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}var t=m==="dark"||(m!=="light"&&window.matchMedia&&window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches)?"dark":"light";var h=document.documentElement;h.setAttribute("data-theme",t);h.classList.remove(t==="dark"?"light":"dark");h.classList.add(t);h.style.colorScheme=t;h.setAttribute("data-theme-mode",m==="dark"||m==="light"?m:"system");var c=${JSON.stringify(THEME_COLOR)};document.querySelectorAll('meta[name="theme-color"]').forEach(function(e){e.setAttribute("content",c[m==="dark"||m==="light"?t:(e.getAttribute("media")||"").indexOf("dark")>=0?"dark":"light"])})})()`
