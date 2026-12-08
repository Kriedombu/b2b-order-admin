// 목 등급 · 이용 권한(M04) — 계약 adminListGrades · createGrade · updateGrade · deleteGrade
//  - 등급은 이용 권한만 정한다(A18 — 견적 요청 · 카드 · 무통장). 가격은 정하지 않는다(A5 — 등급 할인율 없음)
//  - 결제 수단(카드 · 무통장)이 하나는 있어야 한다(없으면 그 등급 거래처가 주문할 수 없다 — AI 결정 · 어드민 decisions)
//  - 바꾸면 그 등급 거래처 모두에 바로(MR10) · 그 등급 거래처가 있으면 지울 수 없다(409 GRADE_IN_USE — MA23)
//  - 사용자 웹 목은 등급을 고정 값으로 읽는다(사용자 웹 lib/mock/store.ts grades) — 어드민에서 바꾼 등급은 W1에서 사용자 웹에 보이지 않는다(W4b 백엔드부터)
import type {
  FieldError,
  Grade,
  InUseRejected,
  Permissions,
  Problem,
} from "@/lib/api/types"
import { DEFAULT_GRADE, GRADE_NAME_MAX, josa } from "@/lib/b2b"

import { record } from "./audit"
import { badRequest, failure, invalid, type BizState } from "./biz"
import { once, ok, problem, type MockResponse } from "./http"
import { enter } from "./session"
import { state, type StoredGrade } from "./store"

const toGrade = (g: StoredGrade): Grade => ({
  id: g.id,
  name: g.name,
  permissions: { ...g.permissions },
  accountCount: state().accounts.filter(
    (a) => a.status === "approved" && a.grade === g.id
  ).length,
})

const notFound = (id: string) =>
  problem(
    404,
    "NOT_FOUND",
    "등급을 찾을 수 없습니다",
    `${id} 등급이 없습니다. 이미 지웠거나 주소가 틀렸을 수 있습니다. 목록에서 다시 선택하십시오.`
  )

const permText = (p: Permissions) =>
  [
    p.quote ? "견적 요청" : null,
    p.card ? "카드" : null,
    p.transfer ? "무통장" : null,
  ]
    .filter(Boolean)
    .join(" · ") || "없음"

/** 이름 · 권한 검사 — 고칠 때는 보낸 칸만(self는 자기 이름과 겹쳐도 된다) */
function check(
  b: { name?: unknown; permissions?: unknown },
  creating: boolean,
  self?: StoredGrade
): { errors: FieldError[]; name?: string; permissions?: Permissions } {
  const errors: FieldError[] = []
  let name: string | undefined
  let permissions: Permissions | undefined
  if (creating || b.name !== undefined) {
    name = typeof b.name === "string" ? b.name.trim() : ""
    if (!name)
      errors.push({ field: "name", message: "등급 이름을 입력하십시오." })
    else if (name.length > GRADE_NAME_MAX)
      errors.push({
        field: "name",
        message: `등급 이름은 ${GRADE_NAME_MAX}자까지입니다. 줄여 주십시오.`,
      })
    else if (state().grades.some((g) => g.name === name && g !== self))
      errors.push({
        field: "name",
        message: `${josa(`「${name}」`, "은/는")} 이미 있는 등급 이름입니다. 다른 이름을 쓰십시오.`,
      })
  }
  if (creating || b.permissions !== undefined) {
    const p = b.permissions as Partial<Permissions> | null | undefined
    const ok3 =
      !!p &&
      typeof p.quote === "boolean" &&
      typeof p.card === "boolean" &&
      typeof p.transfer === "boolean"
    if (!ok3)
      errors.push({
        field: "permissions",
        message:
          "이용 권한(견적 요청 · 카드 · 무통장)을 하나씩 정해 보내 주십시오.",
      })
    else if (!p.card && !p.transfer)
      errors.push({
        field: "permissions",
        message:
          "결제 수단(카드 · 무통장)을 하나 이상 선택하십시오. 둘 다 없으면 이 등급 거래처가 주문할 수 없습니다.",
      })
    else permissions = { quote: p.quote!, card: p.card!, transfer: p.transfer! }
  }
  return { errors, name, permissions }
}

/** GET /admin/grades */
export function listGrades(
  cookie: string | undefined,
  st?: BizState
): MockResponse<Grade[]> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (st === "error") return failure()
  const rows = state().grades.map(toGrade)
  return ok(
    st === "long"
      ? rows.map((g, i) =>
          i === 1 ? { ...g, name: "아주긴이름의특별우대등급시험" } : g
        )
      : rows
  )
}

/** POST /admin/grades — 201 · 400 · 422 */
export function createGrade(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<Grade, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!key)
    return problem(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "요청 키가 없습니다",
      "등급 더하기는 Idempotency-Key 머리글이 있어야 합니다. 화면을 새로 고친 뒤 다시 시도해 주십시오."
    )
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest("등급(name · permissions)을 JSON 객체로 보내 주십시오.")
  const b = body as Record<string, unknown>
  const d = { name: b.name, permissions: b.permissions }
  return once<Grade, Problem>(`grade:new:${e.me.id}`, key, d, () => {
    const c = check(d, true)
    if (c.errors.length) return invalid(c.errors)
    const s = state()
    let n = s.grades.length + 1
    while (s.grades.some((g) => g.id === `G${n}`)) n++
    const g: StoredGrade = {
      id: `G${n}`,
      name: c.name!,
      permissions: c.permissions!,
    }
    s.grades.push(g)
    record(
      e.me,
      "grade.create",
      { type: "grade", id: g.id, label: g.name },
      `등급을 더함 — 이용 권한 ${permText(g.permissions)}`
    )
    return ok(toGrade(g), 201)
  })
}

/** PATCH /admin/grades/{id} — 보낸 칸만. 200 · 400 · 404 · 422 */
export function updateGrade(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<Grade, Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  if (!body || typeof body !== "object" || Array.isArray(body))
    return badRequest(
      "바꿀 칸(name · permissions)을 JSON 객체로 보내 주십시오."
    )
  const b = body as Record<string, unknown>
  const d = { name: b.name, permissions: b.permissions }
  if (d.name === undefined && d.permissions === undefined)
    return badRequest(
      "바꿀 칸이 없습니다. name · permissions 가운데 하나 이상을 보내 주십시오."
    )
  return once<Grade, Problem>(`grade:${id}:${e.me.id}`, key, d, () => {
    const g = state().grades.find((x) => x.id === id)
    if (!g) return notFound(id)
    const c = check(d, false, g)
    if (c.errors.length) return invalid(c.errors)
    const said: string[] = []
    if (c.name !== undefined && c.name !== g.name) {
      said.push(`이름 「${g.name}」 → 「${c.name}」`)
      g.name = c.name
    }
    if (
      c.permissions &&
      JSON.stringify(c.permissions) !== JSON.stringify(g.permissions)
    ) {
      said.push(
        `이용 권한 ${permText(g.permissions)} → ${permText(c.permissions)}`
      )
      g.permissions = c.permissions
    }
    if (said.length)
      record(
        e.me,
        "grade.update",
        { type: "grade", id: g.id, label: g.name },
        said.join(" · ")
      )
    return ok(toGrade(g))
  })
}

/** DELETE /admin/grades/{id} — 204 · 404 · 409 GRADE_IN_USE · GRADE_DEFAULT */
export function deleteGrade(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<null, InUseRejected | Problem> {
  const e = enter(cookie)
  if (e.fail) return e.fail
  return once<null, InUseRejected | Problem>(
    `grade-del:${id}:${e.me.id}`,
    key,
    null,
    () => {
      const s = state()
      const g = s.grades.find((x) => x.id === id)
      if (!g) return notFound(id)
      // 기본 등급 — 가입 승인에서 grade를 빼면 이 등급이 된다(계약 SignupDecision.grade). 지우면 그 승인이 422로 깨진다
      if (g.id === DEFAULT_GRADE)
        return problem(
          409,
          "GRADE_DEFAULT",
          "기본 등급은 지울 수 없습니다",
          `${josa(`「${g.name}」`, "은/는")} 가입을 승인할 때 등급을 고르지 않으면 붙는 기본 등급입니다. 이름 · 이용 권한은 고칠 수 있습니다.`,
          { count: s.accounts.filter((a) => a.grade === g.id).length }
        ) as MockResponse<never, InUseRejected>
      // 승인된 거래처뿐 아니라 승인 대기 · 반려 계정에 남은 등급도 셈한다(승인 때 고른 등급이 사라지지 않게)
      const count = s.accounts.filter((a) => a.grade === g.id).length
      if (count)
        return problem(
          409,
          "GRADE_IN_USE",
          "거래처가 있는 등급은 지울 수 없습니다",
          `「${g.name}」 등급인 거래처가 ${count}곳 있습니다. 그 거래처들의 등급을 먼저 바꾼 뒤 지우십시오.`,
          { count }
        ) as MockResponse<never, InUseRejected>
      s.grades.splice(s.grades.indexOf(g), 1)
      record(
        e.me,
        "grade.delete",
        { type: "grade", id: g.id, label: g.name },
        "등급을 지움"
      )
      return { status: 204, ok: true, body: null }
    }
  )
}
