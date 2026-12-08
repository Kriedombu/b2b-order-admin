// 화면 문구 검사(6차 고침 사이클 ② — 문구 한곳 · 합니다체)
//   1. 모으기 — 화면 코드(app · components · lib — 목 lib/mock · 목 API app/api · app/mock-media · 검토 막대 components/review · 문구 lib/copy는 빼고)의
//      문자열 · 템플릿 · JSX 글에 한글이 없다(화면 글은 lib/copy/<영역>.ts 한곳에서 — 값 끼우기는 함수). 주석은 보지 않는다
//   2. 합니다체 — 화면 문구(lib/copy)와 목이 내는 글(lib/mock · app/api — 백엔드와 같은 글)에 해요체 끝(「~세요 · ~까요 · ~어요 · ~예요 …」)이 없다
//   KEEP: 모으지 않는 글(글자 그대로 · 까닭) · OK: 해요체로 보이지만 아닌 글(오탐 — 글자 그대로 · 까닭)
// 사용: pnpm check:copy(gate에 들어 있다) · 파일 몇 개만: node scripts/check-copy.mjs <경로 머리>… 판정은 종료 코드(0 통과 · 1 실패)
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

import ts from "typescript"

const root = path.resolve(import.meta.dirname, "..")

/** 모으지 않는 글 — [글자 그대로, 까닭] */
const KEEP = new Map([])
/** 해요체 오탐 — [글자 그대로, 까닭] */
const OK = new Map([])

const HAEYO =
  /(세요|어요|아요|해요|예요|에요|네요|까요|게요|래요|대요|군요|나요|죠|여요|워요|봐요|돼요|줘요|와요|져요|켜요|해 줘요)(?=[^가-힣]|$)/
const SKIP_COLLECT =
  /^(lib\/mock\/|lib\/copy\/|app\/api\/|app\/mock-media\/|components\/review\/)/
const SPEECH = /^(lib\/copy\/|lib\/mock\/|app\/api\/)/

const only = process.argv.slice(2)
const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) files.push(p)
  }
}
for (const d of ["app", "components", "lib"]) walk(path.join(root, d))

const loose = []
const haeyo = []
const seenKeep = new Set()
const seenOk = new Set()
let copyStrings = 0
for (const f of files) {
  const rel = path.relative(root, f)
  if (only.length && !only.some((o) => rel.startsWith(o))) continue
  const collect = !SKIP_COLLECT.test(rel)
  const speech = SPEECH.test(rel)
  if (!collect && !speech) continue
  const src = readFileSync(f, "utf8")
  const sf = ts.createSourceFile(
    f,
    src,
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const at = (node) =>
    `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`
  const check = (text, node) => {
    if (!/[가-힣]/.test(text)) return
    if (rel.startsWith("lib/copy/")) copyStrings++
    if (collect) {
      if (KEEP.has(text)) seenKeep.add(text)
      else loose.push(`${at(node)} 「${text.slice(0, 60)}」`)
    }
    if (speech && HAEYO.test(text)) {
      if (OK.has(text)) seenOk.add(text)
      else
        haeyo.push(
          `${at(node)} 「${text.slice(0, 60)}」 — 「${text.match(HAEYO)[0]}」`
        )
    }
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      check(node.text, node)
    else if (ts.isTemplateExpression(node)) {
      check(
        node.head.text +
          node.templateSpans.map((s) => "${…}" + s.literal.text).join(""),
        node
      )
      node.templateSpans.forEach((s) => visit(s.expression))
      return
    } else if (ts.isJsxText(node))
      check(node.text.replace(/\s+/g, " ").trim(), node)
    ts.forEachChild(node, visit)
  }
  visit(sf)
}
const failures = []
if (loose.length)
  failures.push(
    `모으지 않은 화면 글 ${loose.length}건(lib/copy/<영역>.ts로 옮긴다)\n  - ${loose.slice(0, 30).join("\n  - ")}${loose.length > 30 ? `\n  - … ${loose.length - 30}건 더` : ""}`
  )
if (haeyo.length)
  failures.push(
    `해요체 ${haeyo.length}건(합니다체로 — 「~십시오 · ~습니다 · ~시겠습니까?」)\n  - ${haeyo.slice(0, 30).join("\n  - ")}`
  )
if (!only.length) {
  for (const t of KEEP.keys())
    if (!seenKeep.has(t))
      failures.push(`KEEP에 있는데 코드에 없다 — 지운다: 「${t}」`)
  for (const t of OK.keys())
    if (!seenOk.has(t))
      failures.push(`OK에 있는데 코드에 없다 — 지운다: 「${t}」`)
}
if (failures.length) {
  console.error(`화면 문구 검사 실패\n${failures.join("\n")}`)
  process.exit(1)
}
console.log(
  `화면 문구 검사 통과 — 문구 파일 글 ${copyStrings}개 · 모으지 않는 글 ${KEEP.size} · 해요체 오탐 ${OK.size}${only.length ? ` (범위 ${only.join(" ")})` : ""}`
)
