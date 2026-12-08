// 점검 서버 — 빈 포트로 띄우고, 끝나면 반드시 끈다. 백그라운드로 따로 띄우지 않는다. 모든 점검 스크립트가 이 파일 하나로 띄우고 끈다
//   startServer(tag)                      개발 서버(next dev) — 화면 · 흐름 · 목 API 점검(어드민 시안 live/scripts/lib/server.mjs를 옮겼다)
//   startServer(tag, { start: true })     빌드 결과(next start) — `pnpm build` 뒤의 점검(check:review-off · check:headers)
//
// 빌드 폴더(NEXT_DIST_DIR — next.config.ts distDir)
//   - 개발 서버는 점검마다 .next-<tag>로 나눠 동시에 돌아도 겹치지 않게 한다
//   - next start는 빌드한 폴더를 읽는다 — 기본은 실행 env의 NEXT_DIST_DIR(없으면 .next = `pnpm build` 기본). { distDir }로 정할 수 있다.
//     빌드 결과(BUILD_ID)가 없으면 띄우지 않고 던진다(「pnpm build를 했는가」)
// tsconfig 부작용 피하기: next dev는 distDir의 타입 글롭(.next-<tag>/types/**/*.ts)을 tsconfig.json include에 스스로 더한다
// (node_modules/next/dist/lib/typescript/writeConfigurationDefaults.js). 그래서 점검 서버는 tsconfig.check.json(extends만 있는 파일)을 쓰게 한다
// (NEXT_TSCONFIG_PATH → next.config.ts typescript.tsconfigPath). Next는 extends가 있는 설정은 고치지 않는다 — tsconfig.json이 그대로 남는다
//
// 끄기(사용자 웹 scripts/lib/server.mjs와 같은 약속 — `pnpm check:server`가 잰다)
//   서버는 detached(제 프로세스 묶음)라 점검 스크립트가 죽어도 저절로 같이 죽지 않는다. 그래서 점검 스크립트가 어떻게 끝나도 묶음 전체에 SIGTERM을 보낸다:
//   정상 끝 · 던진 오류 · 처리되지 않은 거부 · process.exit → 'exit' 이벤트 / SIGINT · SIGTERM · SIGHUP → 128+번호 코드로 끝내 'exit'를 부른다.
//   SIGKILL은 받을 수 없다 — 그때는 남는다
//
// 백엔드 모드(W5 — 연결 스위치 lib/api/backend.ts) — 실행 env의 값이 띄우는 서버로 그대로 간다
//   API_BACKEND_URL이 있으면(Next 경유) 띄운 Next가 백엔드에 붙는다. 그때 서버에 MOCK_CALL_LOG(임시 파일)를 주고, 끝날 때(stop · 'exit') 목 입구 기록(lib/mock/guard.ts)이
//     한 줄이라도 있으면 그 줄을 쓰고 exit 1로 만든다 — 백엔드 모드의 「목 호출 0」을 모든 게이트가 같이 잰다
//   FLOW_BASE가 있으면(백엔드 직접) 판정 표 서버(tag "api" — scripts/smoke-api.mjs · 잠김)만 띄우지 않고 그 주소를 준다(사용자 웹 FLOW_BASE · 백엔드 scripts/admin-smoke.mjs와 같은 이름).
//     화면 주소 줄(세션 없이 쪽 → /login)은 Next 몫이라 백엔드 직접에서는 빨강이 맞다(백엔드 판정 #4와 같은 이치)
//   백엔드를 띄우고 이 값들을 주는 것은 scripts/with-backend.mjs
import { spawn } from "node:child_process"
import { existsSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:net"
import os from "node:os"
import path from "node:path"

export const root = path.resolve(import.meta.dirname, "../..")

const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer()
    s.once("error", rej)
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port
      s.close(() => res(p))
    })
  })

const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"]

/**
 * 빈 포트로 서버를 띄운다. 준비되면(GET /login이 200) { base, port, pid, stop, log }를 준다. stop()은 끝날 때까지 기다린다(5초 넘으면 강제)
 * @param {string} tag 개발 서버의 빌드 폴더 이름(.next-<tag>) · 오류 글에 쓰는 이름
 * @param {{ start?: boolean, distDir?: string, env?: Record<string, string> }} [options]
 *   start: 빌드 결과를 next start로 띄운다 · distDir: next start가 읽을 빌드 폴더 · env: 서버에 더 줄 환경 변수
 */
export async function startServer(tag = "check", options = {}) {
  try {
    return await startServerOnce(tag, options)
  } catch (e) {
    if (!e?.upgradeNudge) throw e
    // Next 16.4 에이전트 업그레이드 권고(next/dist/lib/upgrade/nudge.js — 설정 기본 experimental.agentUpgrade "security"):
    // 에이전트 셸(CLAUDECODE 등)에서 알려진 보안 권고가 있으면 next가 한 번 멈추고 「같은 명령을 다시」라고 한다(빌드 폴더마다 5분 영수증).
    // 게이트는 한 번 다시 띄우고, 권고는 한 줄로 남긴다 — 업그레이드는 사람이 정한다(2026-11-17)
    console.error(
      `Next 보안 권고로 next가 한 번 멈췄다(${tag}) — 알려진 보안 권고가 있다는 뜻 · 다시 띄운다(업그레이드는 사람이 정한다)`
    )
    return await startServerOnce(tag, options)
  }
}

async function startServerOnce(tag, options) {
  const { start = false, env = {} } = options
  const flowBase = process.env.FLOW_BASE?.trim().replace(/\/+$/, "")
  if (tag === "api" && flowBase)
    return {
      base: flowBase,
      port: null,
      pid: null,
      stop: async () => {},
      log: () => "",
    }
  const mockLog = process.env.API_BACKEND_URL?.trim()
    ? path.join(os.tmpdir(), `admin-mock-calls-${process.pid}-${tag}.log`)
    : null
  if (mockLog) rmSync(mockLog, { force: true })
  /** 백엔드 모드 — 목 입구 기록을 센다. 있으면 exit 1(한 번만) */
  let counted = false
  const countMockCalls = () => {
    if (!mockLog || counted) return
    counted = true
    const lines = existsSync(mockLog)
      ? readFileSync(mockLog, "utf8").split("\n").filter(Boolean)
      : []
    rmSync(mockLog, { force: true })
    if (!lines.length) return
    console.error(
      `백엔드 모드인데 목에 ${lines.length}번 닿았다(${tag}) — 연결층이 목을 부른다:\n  ${lines.slice(0, 10).join("\n  ")}`
    )
    // 점검 스크립트가 끝에 process.exit(0)을 불러도 1로 끝나게 — 'exit' 처리기는 process.exit 값을 정한 뒤에 돈다(Node lib/internal/process/per_thread.js)
    process.exitCode = 1
    process.once("exit", () => (process.exitCode = 1))
  }
  const distDir = start
    ? (options.distDir ?? process.env.NEXT_DIST_DIR ?? ".next")
    : `.next-${tag}`
  if (start && !existsSync(path.join(root, distDir, "BUILD_ID")))
    throw new Error(
      `빌드 결과가 없다(${distDir}/BUILD_ID) — pnpm build를 했는가(다른 폴더로 빌드했으면 같은 NEXT_DIST_DIR을 준다)`
    )
  const port = await freePort()
  const server = spawn(
    path.join(root, "node_modules/.bin/next"),
    [start ? "start" : "dev", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: root,
      env: {
        ...process.env,
        ...env,
        ...(mockLog ? { MOCK_CALL_LOG: mockLog } : {}),
        NEXT_DIST_DIR: distDir,
        NEXT_TSCONFIG_PATH: "tsconfig.check.json",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    }
  )
  let log = ""
  /** 백엔드 모드 — Next가 백엔드로 넘기다 실패한 줄(연결 끊김 등)을 끝날 때 한 번 보인다. 백엔드가 ERROR를 남기지 않은 500을 가르려고(W6 후속 B — 간헐 시험 로그인 500) */
  let shown = false
  const showProxyErrors = () => {
    if (!mockLog || shown) return
    shown = true
    const lines = log
      .split("\n")
      .filter((l) =>
        /ECONNRESET|ECONNREFUSED|socket hang up|Failed to proxy|UND_ERR|fetch failed/i.test(
          l
        )
      )
    if (lines.length)
      console.error(
        `Next → 백엔드 연결 오류 ${lines.length}줄(${tag}):\n  ${lines.slice(0, 10).join("\n  ")}`
      )
  }
  server.stdout.on("data", (d) => (log += d))
  server.stderr.on("data", (d) => (log += d))
  // 서버 · 그 출력 관은 점검 스크립트를 붙잡지 않는다 — stop()을 잊고 할 일이 끝나면 스크립트가 끝나고 'exit'가 서버를 끈다(안 그러면 영영 매달린다)
  server.unref()
  server.stdout.unref()
  server.stderr.unref()
  let done = false
  const exited = new Promise((r) =>
    server.once("exit", () => {
      done = true
      r()
    })
  )
  const kill = (sig) => {
    try {
      process.kill(-server.pid, sig)
    } catch {
      // 이미 끝남(ESRCH)
    }
  }
  // 점검 스크립트가 끝날 때(어떻게든) — 'exit' 안에서는 기다릴 수 없어 신호만 보낸다(next는 SIGTERM을 받고 스스로 끝난다)
  const onExit = () => {
    kill("SIGTERM")
    countMockCalls()
    showProxyErrors()
  }
  // 신호로 끝날 때는 'exit' 이벤트가 오지 않는다 — 관례 코드(128 + 번호)로 끝내 onExit를 부른다
  const onSignal = (sig) => process.exit(128 + os.constants.signals[sig])
  process.once("exit", onExit)
  for (const sig of SIGNALS) process.once(sig, onSignal)
  const stop = async () => {
    process.off("exit", onExit)
    for (const sig of SIGNALS) process.off(sig, onSignal)
    kill("SIGTERM")
    const ended = await Promise.race([
      exited.then(() => true),
      new Promise((r) => setTimeout(() => r(false), 5000)),
    ])
    if (!ended) {
      kill("SIGKILL")
      await exited
    }
    countMockCalls()
    showProxyErrors()
  }
  const base = `http://127.0.0.1:${port}`
  for (let i = 0; ; i++) {
    if (done) {
      await stop()
      const err = new Error(
        `서버가 뜨기 전에 끝났다(${start ? "next start" : "next dev"} · ${distDir})\n${log}`
      )
      err.upgradeNudge = log.includes("next upgrade --agent=")
      throw err
    }
    try {
      const r = await fetch(base + "/login")
      if (r.ok) break
    } catch {
      // 아직 뜨는 중
    }
    if (i > 240) {
      await stop()
      throw new Error(`서버가 뜨지 않았다(${base})\n${log}`)
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return { base, port, pid: server.pid, stop, log: () => log }
}
