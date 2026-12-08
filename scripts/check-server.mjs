// 게이트 서버 시험 — 점검 스크립트가 어떻게 죽어도 scripts/lib/server.mjs가 띄운 서버가 남지 않는가(사용자 웹 scripts/check-server.mjs 꼴)
// 죽는 방식마다 작은 실행기를 띄운다: 실행기가 startServer로 서버를 띄우고 pid · 포트를 알린 뒤 그 방식으로 죽는다.
// 실행기가 끝난 뒤 서버 프로세스 묶음이 사라지고 포트가 더는 답하지 않아야 한다. 남은 서버는 이 시험이 끄고 실패로 센다.
//   개발 서버(next dev — 점검 대부분이 쓰는 꼴)는 늘 잰다. 빌드 결과(next start)는 빌드가 있을 때(.next/BUILD_ID 또는 NEXT_DIST_DIR)만 —
//   gate에서 이 시험은 pnpm build 앞이다. 두 꼴은 끄는 길(server.mjs의 'exit' · 신호 처리)이 같다
//   SIGKILL은 받을 수 없어 재지 않는다
// 사용: pnpm check:server (gate에 들어 있다)
import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import net from "node:net"
import path from "node:path"
import { pathToFileURL } from "node:url"

import { root } from "./lib/server.mjs"

const serverUrl = pathToFileURL(path.join(root, "scripts/lib/server.mjs")).href

// 죽는 방식 — self는 실행기 스스로 죽음, signal은 이 시험이 실행기에 보낸다
const CASES = [
  { name: "처리되지 않은 거부", self: 'Promise.reject(new Error("시험"))' },
  { name: "던진 오류", self: 'setTimeout(() => { throw new Error("시험") })' },
  { name: "process.exit(3)", self: "process.exit(3)" },
  { name: "정상 끝(stop 안 부름)", self: "" },
  { name: "SIGINT", signal: "SIGINT" },
  { name: "SIGTERM", signal: "SIGTERM" },
  { name: "SIGHUP", signal: "SIGHUP" },
]

const distDir = process.env.NEXT_DIST_DIR || ".next"
const MODES = [
  { name: "next dev", options: {} },
  ...(existsSync(path.join(root, distDir, "BUILD_ID"))
    ? [{ name: "next start", options: { start: true } }]
    : []),
]

function runner(c, options) {
  const after = c.signal ? "setInterval(() => {}, 1000)" : c.self
  return `import { startServer } from ${JSON.stringify(serverUrl)}
const s = await startServer("check-server", ${JSON.stringify(options)})
console.log(JSON.stringify({ pid: s.pid, port: s.port }))
${after}`
}

function groupAlive(pid) {
  try {
    process.kill(-pid, 0)
    return true
  } catch (e) {
    return e.code !== "ESRCH"
  }
}

function answers(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port })
    socket.setTimeout(500)
    socket.once("connect", () => {
      socket.destroy()
      resolve(true)
    })
    socket.once("timeout", () => {
      socket.destroy()
      resolve(false)
    })
    socket.once("error", () => resolve(false))
  })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function runCase(c, options) {
  const child = spawn(
    process.execPath,
    ["--input-type=module", "-e", runner(c, options)],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"] }
  )
  let out = ""
  let err = ""
  child.stderr.on("data", (d) => (err += d))
  const info = await new Promise((resolve, reject) => {
    child.stdout.on("data", (d) => {
      out += d
      const line = out.split("\n").find((l) => l.startsWith("{"))
      if (line) resolve(JSON.parse(line))
    })
    child.once("exit", () =>
      reject(new Error(`실행기가 서버를 띄우기 전에 끝났다\n${err}`))
    )
  })
  if (c.signal) child.kill(c.signal)
  // 실행기가 30초 안에 끝나지 않으면(서버 관에 붙잡혀 매달림 등) 끊고 실패로 센다 — 게이트가 영영 매달리지 않게
  let hung = false
  if (child.exitCode === null && child.signalCode === null)
    await Promise.race([
      new Promise((r) => child.once("exit", r)),
      sleep(30_000).then(() => {
        hung = true
        child.kill("SIGKILL")
        return new Promise((r) => child.once("exit", r))
      }),
    ])
  // SIGTERM을 받은 next가 끝나는 데 시간이 걸린다 — 10초까지 기다린다
  for (let i = 0; i < 40 && groupAlive(info.pid); i++) await sleep(250)
  const alive = groupAlive(info.pid)
  const listening = await answers(info.port)
  if (alive) {
    try {
      process.kill(-info.pid, "SIGKILL")
    } catch {
      // 이미 끝남
    }
  }
  return {
    alive,
    listening,
    hung,
    code: child.exitCode,
    signal: child.signalCode,
  }
}

let failed = 0
let all = 0
for (const mode of MODES)
  for (const c of CASES) {
    all++
    const r = await runCase(c, mode.options)
    const ok = !r.hung && !r.alive && !r.listening
    if (!ok) failed++
    console.log(
      `${ok ? "통과" : "실패"} ${mode.name} · ${c.name} — ${r.hung ? "실행기가 30초 안에 끝나지 않아 끊음 · " : ""}실행기 끝(코드 ${r.code ?? "-"} · 신호 ${r.signal ?? "-"}) · 서버 ${r.alive ? "남음" : "없음"} · 포트 ${r.listening ? "답함" : "닫힘"}`
    )
  }

if (MODES.length === 1)
  console.log(
    `next start는 재지 않았다 — 빌드 결과(${distDir}/BUILD_ID)가 없다(pnpm build 뒤에 돌리면 함께 잰다)`
  )
if (failed) {
  console.error(
    `게이트 서버 시험 실패 ${failed}/${all} — 죽은 실행기 뒤에 서버가 남았다(scripts/lib/server.mjs의 'exit' · 신호 처리)`
  )
  process.exit(1)
}
console.log(`게이트 서버 시험 통과 ${all}/${all} — 남은 서버 0`)
