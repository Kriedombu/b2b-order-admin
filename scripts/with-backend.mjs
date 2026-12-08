// 백엔드를 띄운 채 명령 하나를 돈다 — 게이트를 백엔드 모드로(W5 — 게이트 기록 두 벌의 「백엔드」 쪽). 백엔드를 띄우는 순서를 이 한 명령으로
//   node scripts/with-backend.mjs [--direct] [--no-review] [--no-secret] -- <명령 …>
//   예: node scripts/with-backend.mjs -- pnpm smoke:api            Next 경유(API_BACKEND_URL · 공유 비밀 — 띄운 Next가 백엔드에 붙는다)
//       node scripts/with-backend.mjs --direct -- pnpm smoke:api   백엔드 직접(FLOW_BASE — 판정 표 서버만 · 공유 비밀 없음)
//       node scripts/with-backend.mjs --no-review -- pnpm check:review-off   일반 실행 백엔드(검토 모드 꺼짐 — 일반 빌드와 짝)
// 하는 일(차례대로 · 백그라운드로 따로 띄우지 않는다 — 끝나면 반드시 끈다 · scripts/lib/server.mjs와 같은 끄기 약속):
//   1. 백엔드 판(BACKEND_COMMIT — 기본 HEAD · 커밋 · 태그 · 브랜치 이름 모두 받는다)을 백엔드 레포(BACKEND_ORIGIN — 기본 ../b2b-order-backend)에서
//      git archive로 레포 안 무시 폴더(.backend/<커밋> — $TMPDIR는 macOS 임시 폴더 청소가 설치본 파일을 지워 깨뜨렸다)에 풀고 pnpm install --frozen-lockfile(처음 한 번) — 고치는 중인 백엔드 작업 폴더를 띄우지 않는다
//   2. DB(BACKEND_DB — 기본 app_admin — 사용자 웹과 DB를 나눈다)에 마이그레이션 · 시드
//   3. 백엔드를 포트 BACKEND_PORT(기본 18281)로 띄운다 — 검토 모드(REVIEW_MODE=1 — --no-review면 끔) · 공유 비밀(실행마다 무작위 48자 — Next에도 같은 값 · --direct · --no-secret면 없음)
//   4. /health가 200이면 명령을 돈다 — env에 API_BACKEND_URL(+ INTERNAL_SECRET) 또는 FLOW_BASE
//   5. 명령의 종료 코드로 끝난다(백엔드가 먼저 죽으면 1)
// 이 레포에는 백엔드의 비밀 · 키를 두지 않는다 — 공유 비밀은 실행 때 만들어 두 프로세스의 env로만 준다(커밋 · 파일 없음)
import { execFileSync, spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, mkdirSync, rmSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const argv = process.argv.slice(2)
const sep = argv.indexOf("--")
const flags = new Set(sep < 0 ? argv : argv.slice(0, sep))
const command = sep < 0 ? [] : argv.slice(sep + 1)
if (!command.length) {
  console.error(
    "사용: node scripts/with-backend.mjs [--direct] [--no-review] [--no-secret] -- <명령 …>"
  )
  process.exit(2)
}
const direct = flags.has("--direct")
const review = !flags.has("--no-review")
const repo =
  process.env.BACKEND_ORIGIN ?? path.join(root, "../b2b-order-backend")
const commit = process.env.BACKEND_COMMIT ?? "HEAD"
const port = Number(process.env.BACKEND_PORT ?? 18281)
const db =
  process.env.BACKEND_DB ?? "postgres://app:app@127.0.0.1:54331/app_admin"
const secret =
  direct || flags.has("--no-secret") ? null : randomBytes(24).toString("hex")
const base = `http://127.0.0.1:${port}`

if (!existsSync(repo)) {
  console.error(`백엔드 레포가 없다: ${repo}(BACKEND_ORIGIN)`)
  process.exit(2)
}
const full = execFileSync("git", ["-C", repo, "rev-parse", commit], {
  encoding: "utf8",
}).trim()
const dir = path.join(root, ".backend", full.slice(0, 7))

const run = (cmd, args, env = {}) =>
  execFileSync(cmd, args, {
    cwd: dir,
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, ...env },
  })

// 1. 풀기 · 설치(처음 한 번 — node_modules가 있으면 건너뜀)
if (!existsSync(path.join(dir, "node_modules"))) {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  execFileSync("sh", ["-c", `git -C "$REPO" archive "$C" | tar -x -C "$DIR"`], {
    env: { ...process.env, REPO: repo, C: full, DIR: dir },
  })
  console.log(`백엔드 ${full.slice(0, 7)} → ${dir} — 설치`)
  // --ignore-workspace: 이 레포의 pnpm-workspace.yaml이 레포 안 폴더를 제 작업 공간으로 잡아 백엔드 의존성을 설치하지 않았다(실측).
  // 백엔드가 제 pnpm-workspace.yaml을 가지면(79347be부터 — overrides glob 고정) 그것이 가장 가까운 작업 공간이라 붙이지 않는다 —
  // 붙이면 그 파일의 overrides를 버려 「overrides가 lockfile과 다르다」(ERR_PNPM_LOCKFILE_CONFIG_MISMATCH)로 설치가 멈췄다(실측)
  const own = existsSync(path.join(dir, "pnpm-workspace.yaml"))
  run("pnpm", [
    "install",
    "--frozen-lockfile",
    ...(own ? [] : ["--ignore-workspace"]),
    "--silent",
  ])
}

// 2. 마이그레이션 · 시드(같은 체크포인트면 적용된 것은 건너뛴다 — 백엔드 「띄우는 법」)
const dbEnv = { DATABASE_URL: db }
run("pnpm", ["-s", "db:migrate"], dbEnv)
run("pnpm", ["-s", "db:seed"], dbEnv)

// 3. 띄우기 — detached(제 프로세스 묶음)라 이 스크립트가 어떻게 끝나도 묶음 전체를 끈다
const env = {
  ...process.env,
  ...dbEnv,
  HOST: "127.0.0.1",
  PORT: String(port),
  REVIEW_MODE: review ? "1" : "",
  INTERNAL_SECRET: secret ?? "",
  EXPIRE_JOB: "0",
  SENTRY_DSN: "",
}
const server = spawn("pnpm", ["-s", "start"], {
  cwd: dir,
  env,
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
})
let log = ""
server.stdout.on("data", (d) => (log += d))
server.stderr.on("data", (d) => (log += d))
let dead = false
server.once("exit", () => (dead = true))
const kill = (sig) => {
  try {
    process.kill(-server.pid, sig)
  } catch {
    // 이미 끝남
  }
}
process.once("exit", () => kill("SIGTERM"))
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.once(sig, () => process.exit(128 + os.constants.signals[sig]))

for (let i = 0; ; i++) {
  if (dead) {
    console.error(`백엔드가 뜨기 전에 끝났다(${base})\n${log}`)
    process.exit(1)
  }
  try {
    const r = await fetch(`${base}/health`)
    if (r.ok) break
  } catch {
    // 아직 뜨는 중
  }
  if (i > 120) {
    console.error(`백엔드가 뜨지 않았다(${base})\n${log}`)
    process.exit(1)
  }
  await new Promise((r) => setTimeout(r, 500))
}
console.log(
  `백엔드 ${full.slice(0, 7)} — ${base} · DB ${db.replace(/\/\/[^@]*@/, "//")} · 검토 모드 ${review ? "켬" : "끔"} · 공유 비밀 ${secret ? "있음(실행마다 무작위)" : "없음"} · ${direct ? "백엔드 직접(FLOW_BASE)" : "Next 경유(API_BACKEND_URL)"}`
)

// 4. 명령 — 백엔드가 도중에 죽으면 명령이 끝난 뒤 1
const childEnv = direct
  ? { FLOW_BASE: base, API_BACKEND_URL: "" }
  : { API_BACKEND_URL: base, INTERNAL_SECRET: secret ?? "" }
const child = spawn(command[0], command.slice(1), {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, ...childEnv },
})
const code = await new Promise((r) =>
  child.once("exit", (c, s) => r(c ?? 128 + (os.constants.signals[s] ?? 0)))
)
if (dead) {
  console.error(`백엔드가 명령 도중에 끝났다\n${log.slice(-4000)}`)
  process.exit(1)
}
if (process.env.BACKEND_LOG) console.log(log)
// 명령이 실패하면 백엔드의 ERROR 줄(src/log.ts — 처리하지 못한 오류 · 500)을 같이 보인다 — 간헐 빨강의 원인이 백엔드인지 바로 가르게
else if (code !== 0) {
  const errors = log.split("\n").filter((l) => /"ERROR"|\bERROR\b/.test(l))
  console.error(
    errors.length
      ? `백엔드 ERROR ${errors.length}줄(뒤 20줄):\n${errors.slice(-20).join("\n")}`
      : "백엔드 ERROR 줄 없음 — 빨강은 Next · 게이트 쪽"
  )
}
process.exit(code)
