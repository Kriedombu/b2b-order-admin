// 사본 일치 — 형제 레포의 원본과 바이트까지 같은가(세 레포가 같은 계약 · 목 데이터 위에서 돈다)
//   lib/mock/fixtures/data.json — 목 데이터(목의 데이터이자 백엔드 시드 — id까지 같아야 한다) · 원본은 사용자 웹
//   public/mock-images/ — 견본 그림 폴더(1.4.0 상품 이미지 · 목 데이터의 사진 키가 가리키는 파일) · 원본은 사용자 웹 — 파일 목록과 바이트가 모두 같아야 한다
//   lib/use-search-text.ts — 검색 칸 글 훅(7차 #1 · #7) · 원본은 사용자 웹(고칠 것은 원본에서 — 사본을 고치지 않는다)
//   contract/openapi.yaml — 고정 계약(W3 — 프론트 두 레포는 바이트 그대로의 사본을 쓴다) · 원본은 W4b부터 백엔드
// 계약 초안 갈래(화면이 새 연산을 먼저 요구할 때): 사본에 초안을 쓰고 계약 밖 표시 파일 contract/draft.json을 둔다.
//   표시가 있으면 계약 사본은 원본과 달라도 된다 — 단 원본(백엔드)이 표시에 적은 출발점(sha256) 그대로이고 사본 버전이 표시의 버전일 때만.
//   원본이 초안을 바이트 그대로 받으면 표시를 지우라고 실패한다(사본 = 원본인데 표시가 남음) · 원본이 다른 쪽으로 바뀌었으면 실패(다시 맞춘다)
//   사용자 웹이 쓴 초안(표시의 record가 UW-NN — 1.4.0 상품 이미지)이면 계약 사본 · 표시 둘 다 사용자 웹의 그 파일과 바이트까지 같아야 한다
//     (두 프론트가 같은 초안 위에서 돈다). 사용자 웹 표시가 먼저 없어지면 실패(원본이 받았는지 본다)
// 원본 레포는 WEB_ORIGIN(없으면 형제 레포 ../b2b-order-web) · BACKEND_ORIGIN(없으면 ../b2b-order-backend).
//   원본 레포가 없는 기계(CI 등)면 그 쌍만 건너뛰고 그렇다고 쓴다
// 다르면 줄 수 · 첫 다른 자리를 쓰고 exit 1 — 원본을 다시 복사한다(cp). 사용: pnpm check:fixtures-copy (gate에 들어 있다)
import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const web = process.env.WEB_ORIGIN ?? path.join(root, "../b2b-order-web")
const backend =
  process.env.BACKEND_ORIGIN ?? path.join(root, "../b2b-order-backend")
const CONTRACT = "contract/openapi.yaml"
const DRAFT = path.join(root, "contract/draft.json")
const PAIRS = [
  ["목 데이터", "lib/mock/fixtures/data.json", web, "사용자 웹"],
  ["고정 계약", CONTRACT, backend, "백엔드"],
  // 검색 칸 글 훅(7차 #1 · #7 — 웹 SearchForm · 어드민 ToolbarSearch가 같은 동작 · react만 import) · 원본 사용자 웹
  ["검색 칸 훅", "lib/use-search-text.ts", web, "사용자 웹"],
]
const sha = (buf) => createHash("sha256").update(buf).digest("hex")
const versionOf = (buf) =>
  buf
    .toString("utf8")
    .match(/^info:\n(?:\s{2}.*\n)*?\s{2}version:\s*(\S+)/m)?.[1]

const draft = existsSync(DRAFT) ? JSON.parse(readFileSync(DRAFT, "utf8")) : null
let failed = 0
if (draft && /^UW-/.test(draft.record ?? "") && existsSync(web)) {
  const webDraft = path.join(web, "contract/draft.json")
  if (!existsSync(webDraft)) {
    failed++
    console.error(
      `계약 초안 ${draft.record}의 사용자 웹 표시가 없다 — 원본(백엔드)이 받았으면 계약을 다시 받고 contract/draft.json을 지운다: ${webDraft}`
    )
  } else
    for (const rel of [CONTRACT, "contract/draft.json"]) {
      const a = readFileSync(path.join(web, rel))
      const b = readFileSync(path.join(root, rel))
      if (a.equals(b)) {
        console.log(
          `계약 초안 사본 일치 — ${rel} (${a.length}바이트 · 사용자 웹 ${draft.record})`
        )
        continue
      }
      failed++
      console.error(
        `계약 초안 사본이 사용자 웹(${draft.record})과 다르다 — ${rel} · 원본 ${a.length}바이트 · 사본 ${b.length}바이트 → 사용자 웹 파일을 다시 복사한다`
      )
    }
}
// 폴더 쌍 — 원본 · 사본의 파일 목록(하위 폴더까지)이 같고 파일마다 바이트가 같은가
const DIRS = [["견본 그림", "public/mock-images", web, "사용자 웹"]]
const filesOf = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => path.relative(dir, path.join(d.parentPath, d.name)))
        .sort()
    : []
for (const [label, rel, repo, owner] of DIRS) {
  if (!existsSync(repo)) {
    console.log(
      `${label} 사본 검사 건너뜀 — 원본 레포(${owner})가 없다: ${repo}`
    )
    continue
  }
  const from = path.join(repo, rel)
  const to = path.join(root, rel)
  const a = filesOf(from)
  const b = filesOf(to)
  const missing = a.filter((f) => !b.includes(f))
  const extra = b.filter((f) => !a.includes(f))
  const differ = a.filter(
    (f) =>
      b.includes(f) &&
      !readFileSync(path.join(from, f)).equals(readFileSync(path.join(to, f)))
  )
  if (!a.length || missing.length || extra.length || differ.length) {
    failed++
    console.error(
      `${label} 사본이 원본(${owner})과 다르다 — ${rel}/ · 원본 ${a.length}파일 · 사본 ${b.length}파일` +
        (missing.length ? `\n  사본에 없음: ${missing.join(" · ")}` : "") +
        (extra.length ? `\n  원본에 없음: ${extra.join(" · ")}` : "") +
        (differ.length ? `\n  바이트 다름: ${differ.join(" · ")}` : "") +
        `\n  → 원본 폴더를 다시 복사한다(rm -rf ${rel} && cp -R ${path.join(from)} ${path.dirname(rel)}/)`
    )
    continue
  }
  console.log(`${label} 사본 일치 — ${rel}/ (${a.length}파일 · 원본 ${owner})`)
}
for (const [label, rel, repo, owner] of PAIRS) {
  if (!existsSync(repo)) {
    console.log(
      `${label} 사본 검사 건너뜀 — 원본 레포(${owner})가 없다: ${repo}`
    )
    continue
  }
  const origin = path.join(repo, rel)
  const copy = path.join(root, rel)
  const a = readFileSync(origin)
  const b = readFileSync(copy)
  if (a.equals(b)) {
    if (rel === CONTRACT && draft) {
      failed++
      console.error(
        `원본(${owner})이 계약 초안(${draft.record} · ${draft.version})을 받았다 — contract/draft.json을 지우고 CHANGELOG.md에 적는다`
      )
      continue
    }
    console.log(
      `${label} 사본 일치 — ${rel} (${a.length}바이트 · 원본 ${owner})`
    )
    continue
  }
  if (rel === CONTRACT && draft) {
    const fromOk = sha(a) === draft.base?.sha256
    const verOk = versionOf(b) === draft.version
    if (fromOk && verOk) {
      console.log(
        `${label} 사본 = 초안 ${draft.record}(${draft.version}) — 원본(${owner})은 출발점 ${draft.base.version} 그대로 · 원본이 받으면 contract/draft.json을 지운다`
      )
      continue
    }
    failed++
    console.error(
      `${label} 초안 표시가 맞지 않다 — ` +
        (!fromOk
          ? `원본(${owner})이 출발점(${draft.base?.version})에서 바뀌었다(원본 ${versionOf(a)}) — 원본을 다시 받고 초안을 그 위에 다시 쓴다`
          : `사본 버전 ${versionOf(b)} ≠ 초안 표시 ${draft.version}`)
    )
    continue
  }
  failed++
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  const line = a.subarray(0, i).toString("utf8").split("\n").length
  console.error(
    `${label} 사본이 원본(${owner})과 다르다 — 원본 ${a.length}바이트 · 사본 ${b.length}바이트 · ${line}째 줄부터 다름\n` +
      `  원본: ${origin}\n  사본: ${copy}\n  → 원본을 다시 복사한다(사본을 손으로 고치지 않는다 — 새 연산의 초안이면 contract/draft.json)`
  )
}
process.exit(failed ? 1 : 0)
