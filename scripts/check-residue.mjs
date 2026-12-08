// 잔재 검사 — 납품물에 견본 · 자리표시 · 점검 산출물의 흔적이 남지 않게 한다(사용자 웹 · 백엔드 scripts/check-residue와 같은 꼴)
//   1. 안 쓰는 의존성(코드 · CSS에서 부르지 않는 패키지 — 피어는 예외)  2. 무시 파일(.gitignore · .prettierignore) 끝 줄바꿈 · 점검 폴더 무시 줄
//   3. tsconfig.json include에 점검 빌드 폴더(.next-<tag>) 글롭이 끼지 않았다(next dev의 부작용 — scripts/lib/server.mjs)
//   4. 견본 코드(견본 값 · 견본 화면)가 남지 않았다
//   5. 자리표시 — 「🔴 자리표시」 표시 · lib/admin.ts 자리표시 값(이름 「어드민」 · 예시 쪽 /forbidden · /settings 메뉴 · 견본 화면 상태 · 「…자리표시다」 설명) ·
//      problem type의 자리 주소(example.com/problems/) · create-next-app 기본 파비콘
//   6. 점검 산출물(.next-* · .check · .captures · test-results · playwright-report)이 git에 올라가지 않았다
// 실패면 줄마다 이유를 쓰고 exit 1. 사용: pnpm check:residue (gate에 들어 있다)
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

/** 자리표시 표시 — 새로 쓸 코드의 첫 줄에 단다 */
export const PLACEHOLDER = "🔴 자리표시"
/** 견본 코드 — 남아 있으면 안 되는 것(견본 값 · 견본 화면) */
const SAMPLES = ["lib/sample", "app/(admin)/(sample)"]
/** 점검 산출물 — 무시 파일에 있어야 하고, git에 올라가면 안 된다 */
const OUTPUTS = [
  ".next-",
  ".check/",
  ".captures/",
  "test-results/",
  "playwright-report/",
]

const root = path.resolve(import.meta.dirname, "..")
const at = (f) => path.join(root, f)
const has = (f) => existsSync(at(f))
const read = (f) => readFileSync(at(f), "utf8")
const pkg = JSON.parse(read("package.json"))
const failures = []

const walk = (dir) =>
  has(dir)
    ? readdirSync(at(dir)).flatMap((n) => {
        const p = path.join(dir, n)
        return statSync(at(p)).isDirectory() ? walk(p) : [p]
      })
    : []
const code = [
  ...["app", "components", "lib", "scripts"].flatMap(walk),
  "proxy.ts",
  "next.config.ts",
].filter((f) => has(f) && /\.(tsx?|mjs|css)$/.test(f) && !f.endsWith(".d.ts"))
/** 자리표시를 찾는 도구 — 찾을 글을 스스로 담고 있다 */
const self = (f) => f === "scripts/check-residue.mjs"

// 1. 안 쓰는 의존성 — 코드에서 import하지 않는 패키지(피어 — 부품 라이브러리 HeroUI가 요구해 함께 까는 것은 예외)
const PEERS = new Set([
  "@react-aria/ssr",
  "@react-aria/utils",
  "react-aria",
  "react-dom",
])
const all = code
  .filter((f) => !self(f))
  .map(read)
  .join("\n")
for (const dep of Object.keys(pkg.dependencies ?? {})) {
  if (PEERS.has(dep)) continue
  const used =
    all.includes(`"${dep}"`) ||
    all.includes(`"${dep}/`) ||
    all.includes(`'${dep}'`) ||
    all.includes(`@import "${dep}`)
  if (!used)
    failures.push(
      `안 쓰는 의존성: ${dep} — app · components · lib · scripts · proxy.ts에서 부르지 않는다`
    )
}

// 2. 무시 파일 — 끝 줄바꿈(없으면 덧붙인 줄이 마지막 줄과 붙어 둘 다 무효) · 점검 산출물 무시 줄
for (const f of [".gitignore", ".prettierignore"]) {
  if (!has(f)) {
    failures.push(`${f}가 없다`)
    continue
  }
  const text = read(f)
  if (!text.endsWith("\n")) failures.push(`${f} 끝에 줄바꿈이 없다`)
  const lines = text.split("\n").map((l) => l.trim().replace(/^\//, ""))
  for (const o of [".next-", ".check/", ".captures/"])
    if (!lines.some((l) => l.startsWith(o)))
      failures.push(`${f}에 점검 산출물 「${o}」 무시 줄이 없다`)
}

// 3. tsconfig.json include — next dev는 distDir의 타입 글롭을 스스로 더한다. 점검 서버의 .next-<tag>가 끼면 커밋에 섞인다
if (has("tsconfig.json")) {
  const include = JSON.parse(read("tsconfig.json")).include ?? []
  for (const g of include)
    if (/^\.next-/.test(g))
      failures.push(
        `tsconfig.json include에 점검 빌드 폴더 글롭 「${g}」 — 점검 서버가 더한 줄이다(지운다 · 점검 서버는 tsconfig.check.json을 쓴다)`
      )
}

// 4. 견본 코드
for (const f of SAMPLES) if (has(f)) failures.push(`견본 코드가 남았다 — ${f}`)

// 5. 자리표시
for (const f of code) {
  if (self(f)) continue
  const text = read(f)
  if (text.includes(PLACEHOLDER))
    failures.push(
      `자리표시 표시(${PLACEHOLDER})가 남았다 — ${f} (이 레포의 것으로 새로 쓴다)`
    )
  // problem type URI의 자리 주소 — 실제 문서 주소로 바꾼다(RFC 9457 §3.1.1 · lib/mock/http.ts PROBLEM_BASE · proxy.ts)
  if (/example\.com\/problems\//.test(text))
    failures.push(
      `problem type의 자리 주소(example.com/problems/)가 남았다 — ${f} (실제 문서 주소로)`
    )
}
if (has("lib/admin.ts")) {
  const admin = read("lib/admin.ts")
  const checks = [
    [/ADMIN\s*=\s*\{\s*name:\s*"어드민"/, "어드민 이름이 자리표시 「어드민」"],
    [
      /href:\s*"\/(forbidden|settings)"/,
      "메뉴가 셸 동작 예시 쪽(/forbidden — 403 · /settings — 없는 쪽)을 가리킨다",
    ],
    [
      /ITEM_(LIST|DETAIL|CREATE)_STATES|"\^\/items/,
      "견본 화면(항목 목록 · 상세 · 만들기)의 검토 상태가 남았다",
    ],
    [/href:\s*"\/items/, "메뉴가 견본 화면(/items)을 가리킨다"],
    [/자리표시다/, "「…자리표시다」 설명이 남았다"],
  ]
  for (const [re, why] of checks)
    if (re.test(admin))
      failures.push(`lib/admin.ts 자리표시 값 — ${why} (실제 값으로 바꾼다)`)
}
// create-next-app 기본 파비콘(25,931바이트) — 제 아이콘을 쓴다(app/icon.* · apple-icon.*)
const NEXT_FAVICON =
  "2b8ad2d33455a8f736fc3a8ebf8f0bdea8848ad4c0db48a2833bd0f9cd775932"
for (const f of ["app/favicon.ico", "public/favicon.ico"])
  if (
    has(f) &&
    createHash("sha256")
      .update(readFileSync(at(f)))
      .digest("hex") === NEXT_FAVICON
  )
    failures.push(
      `create-next-app 기본 파비콘이 남았다 — ${f}(지우고 제 아이콘을 app/icon.* · apple-icon.*로)`
    )

// 6. 점검 산출물이 git에 — 추적 중이거나 무시되지 않은 파일(git이 없으면 — 예: 압축을 풀어 놓은 폴더 — 건너뛴다)
let listed = null
try {
  listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  ).split("\0")
} catch {
  // git 저장소가 아니다
}
for (const f of listed ?? [])
  if (OUTPUTS.some((o) => f.startsWith(o)))
    failures.push(
      `점검 산출물이 git에 올라간다 — ${f} (무시 파일에 넣고 git rm --cached)`
    )

if (failures.length) {
  console.error(
    `잔재 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log("잔재 검사 통과")
