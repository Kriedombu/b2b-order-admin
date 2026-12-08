"use client"

// 사이드바 접힘(아이콘 줄 72) — 넓은 폭(768 이상)에서만. 서랍(좁은 폭) 안은 늘 펼친다(false)
import { createContext, useContext } from "react"

export const RailContext = createContext(false)
export const useRail = () => useContext(RailContext)
