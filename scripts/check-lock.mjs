// 판정 표 잠금 — 고정 계약의 버전과 판정 표(계약 · 연기 시험 · 응답 대조 검사)의 해시가 contract/lock.json과 같은가(W3 AD-02 · 2026-10-25)
//   사용자 웹 scripts/check-lock.mjs와 같은 꼴 — 어드민의 판정 표는 연기 시험(scripts/smoke-api.mjs)이다
//   1. 계약 info.version = 잠금의 contractVersion(계약은 백엔드 원본의 바이트 사본 — check:fixtures-copy가 따로 본다)
//   2. 파일마다 sha256 = 잠금 값(판정 표를 고치면 잠금도 고쳐야 한다 — 표를 고쳐 초록을 만들지 못하게)
//   3. 자리만 둔 연산(x-planned)이 0(고정 계약은 모두 실제 연산)
//   4. CHANGELOG.md의 마지막 변경 번호(CC-NN) = 잠금의 record — 기록과 잠금은 같은 커밋에서 바뀐다
// 사용: pnpm check:lock(gate · CI에 들어 있다). 판정 표 · 계약을 바꿀 때만: pnpm lock:update → 잠금을 다시 쓰고 변경 기록과 같은 커밋에
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"

const LOCK = "contract/lock.json"
const FILES = [
  "contract/openapi.yaml",
  "scripts/smoke-api.mjs",
  "scripts/lib/contract-check.mjs",
]
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex")
const contract = () => readFileSync("contract/openapi.yaml", "utf8")
const version = () =>
  contract().match(/^info:\n(?:\s{2}.*\n)*?\s{2}version:\s*(\S+)/m)?.[1]
const lastRecord = () =>
  [...readFileSync("CHANGELOG.md", "utf8").matchAll(/^\| (CC-\d+)\s*\|/gm)]
    .map((m) => m[1])
    .at(-1)

if (process.argv.includes("--write")) {
  const lock = {
    note: "판정 표 잠금(scripts/check-lock.mjs) — 손으로 고치지 않는다. 판정 표 · 계약을 바꿀 때 pnpm lock:update 뒤 변경 기록과 같은 커밋에",
    contractVersion: version(),
    record: lastRecord(),
    files: Object.fromEntries(FILES.map((f) => [f, sha(f)])),
  }
  writeFileSync(LOCK, JSON.stringify(lock, null, 2) + "\n")
  console.log(
    `잠금을 다시 썼다 — 계약 ${lock.contractVersion} · 기록 ${lock.record} · 파일 ${FILES.length}`
  )
  process.exit(0)
}

const failures = []
let lock
try {
  lock = JSON.parse(readFileSync(LOCK, "utf8"))
} catch {
  console.error(`판정 표 잠금 실패 — ${LOCK}이 없거나 깨졌다(pnpm lock:update)`)
  process.exit(1)
}
if (version() !== lock.contractVersion)
  failures.push(
    `계약 버전 ${version()} ≠ 잠금 ${lock.contractVersion} — 새 고정본을 받았으면 기록 · 잠금을 한 커밋에`
  )
for (const f of FILES) {
  if (!lock.files?.[f]) failures.push(`잠금에 ${f}가 없다`)
  else if (sha(f) !== lock.files[f])
    failures.push(
      `${f}가 잠금과 다르다 — 판정 표(또는 계약)를 바꿨다면 CHANGELOG.md에 적고 pnpm lock:update를 한 커밋에`
    )
}
for (const f of Object.keys(lock.files ?? {}))
  if (!FILES.includes(f)) failures.push(`잠금에 모르는 파일 ${f}`)
const planned = (contract().match(/x-planned:\s*true/g) ?? []).length
if (planned) failures.push(`고정 계약에 자리만 둔 연산(x-planned) ${planned}개`)
if (lastRecord() !== lock.record)
  failures.push(
    `CHANGELOG.md의 마지막 변경 ${lastRecord()} ≠ 잠금 ${lock.record} — 기록과 잠금은 같은 커밋에서 바뀐다`
  )

if (failures.length) {
  console.error(
    `판정 표 잠금 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `판정 표 잠금 통과 — 계약 ${lock.contractVersion} · 기록 ${lock.record} · 파일 ${FILES.length}개 해시 같음 · 자리만 둔 연산 0`
)
