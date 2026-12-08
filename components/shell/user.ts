"use client"

// 로그인한 사람 — (admin) 레이아웃이 서버에서 GET /me로 받아 셸에 넘기고, 사용자 메뉴(사이드바 · 서랍)가 읽는다
import { createContext, useContext } from "react"

import type { Me } from "@/lib/api/types"

export const UserContext = createContext<Me>({
  id: "",
  name: "",
  email: "",
  role: "operator",
  reauthUntil: null,
})
export const useUser = () => useContext(UserContext)
