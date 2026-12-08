// 화면 용어 검사 — 화면 문구(app · components · lib의 문자열 · 템플릿 · JSX 글 — 주석 제외 · TypeScript 파서)에 옛 용어가 다시 들어오지 않는가
//   2026-10-31 용어 점검: 「만든 때 · 고친 때」 같은 지어낸 이름 대신 일반적인 어드민 용어(등록일 · 수정일 …)를 쓴다 — 바꾼 쌍은 아래 표(판단 A ~ N)
//   보지 않는 곳: 목(lib/mock · app/api · app/mock-media — 백엔드가 같은 글을 낸다 · 2단계) · 검토 막대(components/review — 개발자용)
//   LATER: 2단계로 미룬 글(목 · 백엔드와 같은 오류 문장 · 사용자 웹과 같은 판의 말 · 개발자용 검토 상태 이름) — 글자 그대로. 2단계에서 고치면 그 줄을 지운다
// 사용: pnpm check:terms(gate에 들어 있다). 판정은 종료 코드(0 통과 · 1 실패)
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

import ts from "typescript"

import { root } from "./lib/server.mjs"

/** [옛 말(정규식), 쓸 말] */
const TERMS = [
  [/만든 때|고친 때|받은 때|보낸 때/, "등록일 · 수정일 · 접수일시 · 발송일시"],
  [/고치기|고쳤|고칠|고치는|(?<!새로)고침/, "수정"],
  [/(?<!검색어 )지우기|지웠|지울|지우지|지움/, "삭제"],
  [/더하기|더했|더할|더한|더함/, "추가"],
  [/만들기|만들었|만듦/, "등록"],
  [/(?<!비밀번호 )찾기|(으)?로 찾/, "검색"],
  [
    /거르기|걸린 조건|조건 풀기|모두 풀기/,
    "필터 · 적용된 필터 · 필터 해제 · 필터 초기화",
  ],
  [/행 메뉴/, "더보기"],
  [/(^|[\s\d"`(·])쪽(?!지)/, "페이지"],
  [/고르십시오|고르기/, "선택"],
  [/바꾸기|바꿨|바꿀까/, "변경"],
  [/올리기|내려받기/, "업로드 · 다운로드"],
  [/지금 비밀번호|비밀번호 바꾸기/, "현재 비밀번호 · 비밀번호 변경"],
  [/다시 해 주십시오|다시 해 보십시오/, "다시 시도해 주십시오"],
  [/저절로/, "자동"],
  [/다시 보내기|다시 활성화/, "재발송 · 활성화"],
  [/담당자 메모|행위자/, "관리자 메모 · 작업자"],
  [/미리 보기/, "미리보기"],
  [/(?<![가-힣])사진/, "이미지"],
  [/랜딩/, "홈페이지(내부 용어)"],
]
/** 2단계로 미룬 글 — 글자 그대로(파일 · 까닭). 2단계(백엔드 · 사용자 웹과 한 판)에서 고치면 지운다 */
const LATER = new Map(
  [
    // 목 · 백엔드가 같은 글을 내는 오류 · 거절 문장
    [
      "JPG · PNG 사진만 올릴 수 있습니다. 사진 파일을 선택해 다시 올려 주십시오.",
      "목 · 백엔드(1.11.0 아 등록증 교체 422 file — 화면 검사도 같은 글)",
    ],
    [
      "고칠 칸이 ${…}개 있습니다",
      "목 · 백엔드(오류 요약 제목 — 서버 422 제목과 같은 글)",
    ],
    ["이메일은 name@example.com 꼴로 입력하십시오.", "목 · 백엔드"],
    ["지금 비밀번호가 맞지 않습니다. 다시 입력하십시오.", "목 · 백엔드"],
    [
      "상품당 사진은 ${…}장까지입니다. 하나를 뺀 뒤 다시 올려 주십시오.",
      "목 · 백엔드",
    ],
    ["파일이 1MB를 넘습니다. 나눠서 올려 주십시오.", "목 · 백엔드"],
    [
      "이 미리 보기는 다른 관리자가 만들었습니다. 파일을 다시 올려 주십시오.",
      "목 · 백엔드(1.10.0 IMPORT_FORBIDDEN — 백엔드 변경안 9절 글)",
    ],
    [
      "이 링크로 비밀번호를 이미 정했습니다. 정한 비밀번호로 로그인하십시오.",
      "목 · 백엔드",
    ],
    [
      "주문 내려받기는 받는 분 · 연락처 · 주소가 든 개인정보라 「최고 관리자」 역할만 할 수 있습니다. 필요하면 최고 관리자에게 요청하십시오.",
      "목 · 백엔드",
    ],
    [
      "입금 확인 되돌리기는 「최고 관리자」 역할만 할 수 있습니다(돈이 걸린 바로잡기 — 어드민 화면 정리 MA24). 필요하면 최고 관리자에게 요청하십시오.",
      "목 · 백엔드",
    ],
    // 사용자 웹과 같은 판(판단 J)
    [
      "주문 내려받기는 개인정보(받는 분 · 연락처 · 주소)라 최고 관리자만 할 수 있습니다.",
      "사용자 웹(J)",
    ],
    [
      "— 받는 분 · 연락처 · 주소가 든 개인정보입니다. 내려받은 일은 감사 기록에 남습니다. 파일은 업무에만 쓰고 다 쓰면 지우십시오.",
      "사용자 웹(J)",
    ],
    [
      "반려 사유를 ${…}자 이상 적어 주십시오. 거래처가 이 글을 그대로 읽고 고쳐 다시 신청합니다.",
      "사용자 웹(J)",
    ],
    // 바꾸지 않는 말(뜻이 다르거나 굳은 말)
    [
      "JPG · PNG로 업로드해 주십시오(WebP도 됩니다). 아이폰 사진(HEIC)은 JPG로 변환한 뒤 업로드해 주십시오.",
      "아이폰 「사진」 — 굳은 말",
    ],
    // 개발자용 검토 상태 이름(lib/admin.ts — 검토 모드에서만)
    ["사진 올리기 실패", "개발자용"],
    ["사진 충돌(409)", "개발자용"],
    ["오류(미리 보기 실패)", "개발자용"],
  ].map(([t, why]) => [t, why])
)

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) files.push(p)
  }
}
for (const d of ["app", "components", "lib"]) walk(path.join(root, d))
const SKIP = /^(lib\/mock\/|app\/api\/|app\/mock-media\/|components\/review\/)/

const failures = []
const seenLater = new Set()
let strings = 0
for (const f of files) {
  const rel = path.relative(root, f)
  if (SKIP.test(rel)) continue
  const src = readFileSync(f, "utf8")
  const sf = ts.createSourceFile(
    f,
    src,
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const check = (text, node) => {
    if (!/[가-힣]/.test(text)) return
    strings++
    if (LATER.has(text)) return void seenLater.add(text)
    for (const [re, use] of TERMS) {
      if (!re.test(text)) continue
      const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
      failures.push(
        `${rel}:${line} 「${text.slice(0, 70)}」 — 「${text.match(re)[0].trim()}」 → ${use}`
      )
      break
    }
  }
  const visit = (node) => {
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
// 고쳐서 사라진 LATER 줄은 지우라고(목록이 낡지 않게)
for (const t of LATER.keys())
  if (!seenLater.has(t))
    failures.push(`LATER에 있는데 화면에 없다 — 지운다: 「${t.slice(0, 70)}」`)

if (failures.length) {
  console.error(
    `화면 용어 검사 실패 ${failures.length}건\n- ${failures.slice(0, 40).join("\n- ")}${failures.length > 40 ? `\n- … ${failures.length - 40}건 더` : ""}`
  )
  process.exit(1)
}
console.log(
  `화면 용어 검사 통과 — 문구 ${strings}개 · 옛 용어 ${TERMS.length}갈래 · 2단계로 미룬 글 ${LATER.size}개(목 · 백엔드 · 사용자 웹 · 개발자용)`
)
