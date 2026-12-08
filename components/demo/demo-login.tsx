"use client"

// 로그인 화면의 체험 관리자 안내(데모 전환 2026-11-17 — 데모 빌드이고 빌드 값 NEXT_PUBLIC_DEMO_LOGIN · _PASSWORD가 있을 때만 · app/login/page.tsx).
// 아이디 · 비밀번호를 그대로 보이고(여러 방문자가 함께 쓰는 체험 계정 — 비밀이 아니다) 「체험 계정으로 로그인」 한 번으로 들어간다(POST /api/admin/session — 로그인 카드와 같은 길).
// 실패하면 로그인 카드와 같은 거절 글(lib/api/messages.ts loginFailNotice)
import { BusyMark } from "@/components/kit/busy-mark"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button, Card } from "@heroui/react"

import { login } from "@/lib/api/client"
import { loginFailNotice, type Notice } from "@/lib/api/messages"
import { shell } from "@/lib/copy/shell"
import { DEMO_LOGIN, DEMO_PASSWORD } from "@/lib/demo"

export function DemoLogin({ next }: { next: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [fail, setFail] = useState<Notice | null>(null)
  const t = shell.demo.login
  return (
    <Card
      role="region"
      aria-label={t.title}
      data-slot="demo-login"
      className="w-full max-w-[384px] gap-3 p-6"
    >
      <Card.Header className="gap-1">
        <Card.Title className="text-base font-semibold">{t.title}</Card.Title>
        <Card.Description>{t.note}</Card.Description>
      </Card.Header>
      <dl className="grid grid-cols-[fit-content(6rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">{t.id}</dt>
        <dd className="font-medium [overflow-wrap:anywhere]">{DEMO_LOGIN}</dd>
        <dt className="text-muted">{t.password}</dt>
        <dd className="font-medium [overflow-wrap:anywhere]">
          {DEMO_PASSWORD}
        </dd>
      </dl>
      {fail && (
        <Alert status="danger" role="alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{fail.title}</Alert.Title>
            <Alert.Description>{fail.detail}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <Button
        variant="outline"
        isPending={pending}
        className="w-full"
        onPress={async () => {
          if (pending) return
          setPending(true)
          setFail(null)
          const r = await login({
            email: DEMO_LOGIN,
            password: DEMO_PASSWORD,
            remember: false,
          })
          if (r.ok) {
            router.replace(next)
            return
          }
          setFail(loginFailNotice(r.problem))
          setPending(false)
        }}
      >
        <BusyMark on={pending} />
        {t.action}
      </Button>
    </Card>
  )
}
