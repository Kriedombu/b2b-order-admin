"use client"

// 폼 칸 — S4b 폼 칸 2(Polaris 꼴: 이름표 위 · 칸 32 · 모서리 8 · 1px 경계 · 아래 회색 도움말 · 오류는 HeroUI FieldError).
// 글(TextInput) · 여러 줄(TextAreaInput) · 금액(AmountInput — 정수 · 오른쪽 정렬) · 날짜(DateInput — 한국어 구획) · 고르기(SelectInput — 기본 선택 없음) ·
// 하나 고르기(ChoiceInput — 라디오 묶음) · 여럿 고르기(ChecksInput — 체크박스 묶음).
// 오류는 칸과 aria-describedby · aria-invalid로 이어진다(3.3.1). register는 오류 요약 링크가 그 칸에 초점을 주려고 받는 콜백 ref.
// 표현은 시안 2: 이름표 [TA] 14/500 #344054 · 입력칸 흰 바탕 · 모서리 8(토큰). 날짜 · 금액 칸은 <Ko>(한국어 로캘) 안에 둔다
import { useEffect, useRef, useState, type ReactNode } from "react"
import { I18nProvider } from "react-aria-components"
import {
  Checkbox,
  CheckboxGroup,
  ComboBox,
  DateField,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  TextArea,
  TextField,
} from "@heroui/react"
import { parseDate, type CalendarDate } from "@internationalized/date"
import { X } from "lucide-react"
import { common } from "@/lib/copy/common"

/** HeroUI(react-aria) 날짜 · 숫자 부품이 한국어로 그리게 — 서버 · 브라우저가 같은 로캘이라 수화 불일치가 없다 */
export const Ko = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="ko-KR">{children}</I18nProvider>
)

const LABEL = "text-sm font-medium text-nav-foreground"
const INVALID = "data-[invalid=true]:border-[var(--danger)]"
/** 입력 글자 — 폰 폭 16px(폰 사파리가 16px 밑 입력칸에 초점이 오면 화면을 확대한다 — 사용자 웹 form-field.tsx와 같은 규칙 · 6차 ④ 5) · 640 이상 14px */
const TEXT = "text-base sm:text-sm"
const BOX = `h-8 rounded-(--field-radius) px-3 py-0 ${TEXT} shadow-none ${INVALID}`
const HELP = "text-xs text-muted"
/** 칸 오류 글 14px(사용자 웹과 같음 · 6차 ④ 5 — 전 12px) */
const ERR = "px-0 text-sm"
const Optional = () => (
  <span className="ms-1 font-normal text-muted">{common.form.optional}</span>
)

export type Register = (el: HTMLElement | null) => void
type Common = {
  id: string
  label: string
  /** 선택 칸 — 이름표에 「(선택)」 · 필수 칸은 aria-required */
  optional?: boolean
  help?: string
  error?: string
  autoFocus?: boolean
  register?: Register
}

/** 이름표 — 필수 칸은 끝에 빨간 *(모든 입력 화면 · 6차 ④ 5) · 선택 칸은 「(선택)」.
 *  *는 보이기만 한다(aria-hidden · 이름표 밖 — 화면 읽기는 칸의 aria-required로 「필수」). HeroUI isRequired(::after 글)는 쓰지 않는다 — 실측: 크롬 접근 이름에 「*」가 붙었다(「취소 사유*」) */
function Name({ label, optional }: { label: string; optional?: boolean }) {
  if (optional)
    return (
      <Label className={LABEL}>
        {label}
        <Optional />
      </Label>
    )
  // *는 이름표(label) 밖 — 이름표 글 · 접근 이름이 칸 이름 그대로 남게(검사 getByLabel도)
  return (
    <span className="flex items-baseline">
      <Label className={LABEL}>{label}</Label>
      <span aria-hidden className="ms-0.5 text-sm font-medium text-danger">
        *
      </span>
    </span>
  )
}

export function TextInput({
  id,
  label,
  optional,
  help,
  error,
  autoFocus,
  register,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
}: Common & {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  /** 글 종류 — 비밀번호 칸은 password(가려 보임) · 이메일은 email(모바일 자판) */
  type?: "text" | "password" | "email"
  /** 브라우저 자동 완성 — 비밀번호 칸은 current-password · new-password(WCAG 1.3.5) */
  autoComplete?: string
}) {
  return (
    <TextField
      id={id}
      type={type}
      autoComplete={autoComplete}
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <Input
        ref={register}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-required={!optional || undefined}
        className={BOX}
      />
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
    </TextField>
  )
}

export function TextAreaInput({
  id,
  label,
  optional,
  help,
  error,
  autoFocus,
  register,
  value,
  onChange,
  placeholder,
}: Common & {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <TextField
      id={id}
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <TextArea
        ref={register}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-required={!optional || undefined}
        rows={3}
        className={`min-h-20 rounded-(--field-radius) px-3 py-1.5 ${TEXT} shadow-none ${INVALID}`}
      />
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
    </TextField>
  )
}

/** 금액 · 수 — 정수 · 천 단위 쉼표 · 오른쪽 정렬. 비면 null. 범위(0 이상 등)는 화면 검사 · 서버 검사가 본다.
 *  글 칸(TextField)으로 받는다(W8 개선 R10 · 마-02 · 라-05) — react-aria NumberField는 ① 「100.5」 「1e5」 「12a3」의 글자를 소리 없이 버려
 *  1,005 · 15 · 123이 되고 ② 칸을 떠나야 값이 확정돼 「전 → 뒤」가 늦게 바뀌고, 누르는 순간 확정되며 창 높이가 바뀌어 「저장」 첫 누름이 빗나갔다.
 *  이제 칠 때마다 값을 알린다 — 숫자(쉼표 · 띄어쓰기 허용)면 그 수, 비면 null, 그 밖은 NaN(부르는 쪽 Number.isInteger 검사에서 걸림) + 이 칸의 오류 글.
 *  쉼표는 칸을 떠날 때 붙인다 */
export function AmountInput({
  id,
  label,
  optional,
  help,
  error,
  autoFocus,
  register,
  value,
  onChange,
}: Common & { value: number | null; onChange: (v: number | null) => void }) {
  const show = (v: number | null) =>
    v === null || Number.isNaN(v) ? "" : v.toLocaleString("ko-KR")
  const [text, setText] = useState(() => show(value))
  // 밖에서 값이 바뀌면(저장 뒤 새로 그림 · 되돌리기) 글을 맞춘다 — 친 글과 같은 수면 그대로 둔다(치는 중 쉼표가 끼어들지 않게)
  const [seen, setSeen] = useState(value)
  if (!Object.is(seen, value)) {
    setSeen(value)
    if (!Object.is(parseAmount(text), value)) setText(show(value))
  }
  const bad = text.trim() !== "" && Number.isNaN(parseAmount(text))
  // autoFocus는 마운트 다음 프레임에 — 확인 창이 열리며 바로 초점을 주면 react-aria가 렌더 중 flushSync를 불러 콘솔 오류가 났다(실측)
  const input = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    if (!autoFocus) return
    const raf = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(raf)
  }, [autoFocus])
  const message = bad ? common.form.digitsOnly : error
  return (
    <TextField
      id={id}
      value={text}
      onChange={(t) => {
        setText(t)
        onChange(parseAmount(t))
      }}
      onBlur={() => {
        const n = parseAmount(text)
        if (n !== null && !Number.isNaN(n)) setText(show(n))
      }}
      isInvalid={!!message}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <Input
        ref={(el) => {
          input.current = el
          register?.(el)
        }}
        inputMode="numeric"
        aria-required={!optional || undefined}
        className={`${BOX} text-end tabular-nums`}
      />
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{message}</FieldError>
    </TextField>
  )
}

/** 금액 글 → 수. 쉼표 · 띄어쓰기는 뺀다. 비면 null · 0 이상 정수가 아니면 NaN */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[,\s]/g, "")
  if (t === "") return null
  return /^\d{1,15}$/.test(t) ? Number(t) : NaN
}

/** 날짜 — 구획 입력(년 · 월 · 일). 값은 「2026-10-21」 글, 못 읽는 글은 빈 칸으로 그린다(구획 입력은 틀린 꼴을 담을 수 없다) */
export function DateInput({
  id,
  label,
  optional,
  help,
  error,
  autoFocus,
  register,
  value,
  onChange,
}: Common & { value: string; onChange: (v: string) => void }) {
  let v: CalendarDate | null = null
  try {
    v = value ? parseDate(value) : null
  } catch {
    v = null
  }
  return (
    <DateField
      id={id}
      value={v}
      onChange={(d) => onChange(d ? d.toString() : "")}
      granularity="day"
      autoFocus={autoFocus}
      isInvalid={!!error}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <DateField.Group
        ref={register}
        className={`h-8 rounded-(--field-radius) shadow-none ${INVALID}`}
      >
        {/* 구획(년 · 월 · 일)은 초점을 받는 대상이라 24×24 이상(WCAG 2.5.8 — HeroUI 기본 16×20) */}
        <DateField.Input className={`px-2 ${TEXT} tabular-nums`}>
          {(segment) => (
            <DateField.Segment
              segment={segment}
              className={
                segment.type === "literal"
                  ? undefined
                  : "inline-flex min-h-6 min-w-6 items-center justify-center"
              }
            />
          )}
        </DateField.Input>
      </DateField.Group>
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
    </DateField>
  )
}

/** 고르기 — 기본 선택 없음: 비면 자리글. 보기는 글 그대로 또는 { id, label } */
export function SelectInput({
  id,
  label,
  optional,
  help,
  error,
  autoFocus,
  register,
  value,
  onChange,
  options,
  placeholder,
}: Common & {
  value: string
  onChange: (v: string) => void
  options: readonly (string | { id: string; label: string })[]
  placeholder: string
}) {
  const opts = options.map((o) =>
    typeof o === "string" ? { id: o, label: o } : o
  )
  return (
    <Select
      id={id}
      value={value || null}
      onChange={(k) => onChange(k == null ? "" : String(k))}
      placeholder={placeholder}
      isInvalid={!!error}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <Select.Trigger
        ref={register}
        autoFocus={autoFocus}
        aria-required={!optional || undefined}
        className={`min-h-8 items-center ${BOX}`}
      >
        {/* 값 칸이 트리거 높이로 늘어나 글자가 위로 붙지 않게 — 세로 가운데(시안 S6 피드백) */}
        <Select.Value className="self-center leading-5" />
        <Select.Indicator />
      </Select.Trigger>
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
      <Select.Popover>
        <ListBox>
          {opts.map((o) => (
            <ListBox.Item key={o.id} id={o.id} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  )
}

/** 찾아 고르기(HeroUI ComboBox) — 보기가 많아 고르기 칸으로는 찾기 어려울 때(6차 고침 14 공급가 양식 거래처). 입력하면 이름 · 보조 글(사업자등록번호 등)로 좁힌다.
 *  보조 글은 숫자 3자리 이상이면 숫자끼리 견준다(하이픈 없이 쳐도). 입력이 고른 이름 그대로면 전부 보인다. 맞는 보기가 없으면 판 안에 「맞는 …가 없습니다」 */
export function SearchSelectInput({
  id,
  label,
  optional,
  help,
  error,
  value,
  onChange,
  options,
  placeholder,
  emptyText,
  emptyValue = "",
}: Common & {
  value: string
  onChange: (v: string) => void
  options: readonly { id: string; label: string; help?: string }[]
  placeholder?: string
  /** 맞는 보기가 없을 때 판 안 글 */
  emptyText: string
  /** 지운 값(6차 #31) — 지우기 단추 · 쳐서 다 지우고 닫으면 이 값으로(「전체」 보기가 있으면 그 id). 원래 값으로 되돌리지 않는다 */
  emptyValue?: string
}) {
  const picked = options.find((o) => o.id === value)
  const labelOf = (v: string) => options.find((o) => o.id === v)?.label ?? ""
  const [input, setInput] = useState(picked?.label ?? "")
  const [open, setOpen] = useState(false)
  /** 사람이 칸을 비웠다(지우기 단추 · 쳐서 다 지움) — 닫힐 때 지운 값으로 */
  const [cleared, setCleared] = useState(false)
  const [seen, setSeen] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  // 바깥 값이 바뀌면 입력 글도 그 이름으로(그린 중에 맞춘다 — ToolbarSearch와 같은 꼴) · 판이 열린 동안(찾는 중)은 그대로
  if (seen !== value) {
    setSeen(value)
    if (!open) setInput(picked?.label ?? "")
  }
  const term = input.trim().toLowerCase()
  const digits = term.replace(/[^0-9]/g, "")
  const shown =
    !term || term === picked?.label.toLowerCase()
      ? options
      : options.filter(
          (o) =>
            o.label.toLowerCase().includes(term) ||
            (digits.length >= 3 &&
              (o.help ?? "").replace(/[^0-9]/g, "").includes(digits))
        )
  return (
    <ComboBox
      id={id}
      items={shown}
      selectedKey={value || null}
      inputValue={input}
      onInputChange={setInput}
      onSelectionChange={(k) => {
        if (k == null) return
        // 비운 채 닫힐 때 react-aria가 옛 값을 다시 고르는 것은 받지 않는다(지운 값으로 — 6차 #31)
        if (cleared && String(k) === value && value !== emptyValue) return
        setCleared(false)
        setInput(labelOf(String(k)))
        onChange(String(k))
      }}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) return
        // 닫힐 때 — 사람이 비웠으면 지운 값(되돌리지 않음) · 아니면 지금 고른 이름으로 되돌린다
        if (cleared && !input.trim()) {
          setInput(labelOf(emptyValue))
          if (value !== emptyValue) onChange(emptyValue)
        } else setInput(picked?.label ?? "")
        setCleared(false)
      }}
      allowsEmptyCollection
      menuTrigger="focus"
      isInvalid={!!error}
      validationBehavior="aria"
      fullWidth
      className="gap-1"
    >
      <Name label={label} optional={optional} />
      <ComboBox.InputGroup className={`min-h-8 ${BOX} ps-0 pe-1`}>
        <Input
          ref={inputRef}
          placeholder={picked?.label || placeholder}
          aria-required={!optional || undefined}
          // 누르면(포인터) 칸을 비워 모든 보기를 보인다 — 고른 이름은 자리글로 · 안 치고 닫으면 고른 이름 그대로(6차 #31).
          //   키보드로 들어오면 비우지 않는다(이름 그대로 · 모든 보기 — 고른 이름이면 거르지 않는다)
          onPointerDown={() => {
            if (!open) setInput("")
          }}
          onInput={(e) => setCleared(!e.currentTarget.value.trim())}
          className={`h-full min-w-0 flex-1 border-0 bg-transparent py-0 ps-3 pe-0 ${TEXT} shadow-none outline-none`}
        />
        {value !== emptyValue && (
          // 맨 button — react-aria Button은 ComboBox 안에서 판 열기 단추(ButtonContext)를 이어받아 두 번째 열기 단추가 된다(실측) · 열기 단추(HeroUI — 오른쪽 끝에 겹쳐 놓임 · 폭 24)를 비켜 me-6
          <button
            type="button"
            aria-label={common.form.clear(label)}
            className="me-6 inline-flex size-6 shrink-0 items-center justify-center rounded-(--radius) text-muted outline-none hover:bg-default hover:text-foreground focus-visible:shadow-[0_0_0_2px_var(--focus)]"
            onClick={() => {
              setCleared(true)
              setInput("")
              onChange(emptyValue)
              inputRef.current?.focus()
            }}
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
        <ComboBox.Trigger aria-label={common.form.openOptions(label)} />
      </ComboBox.InputGroup>
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
      <ComboBox.Popover>
        <ListBox
          renderEmptyState={() => (
            <p className="px-3 py-2 text-sm text-muted">{emptyText}</p>
          )}
        >
          {(o: { id: string; label: string; help?: string }) => (
            <ListBox.Item id={o.id} textValue={o.label}>
              <span className="flex flex-col">
                <span>{o.label}</span>
                {o.help && (
                  <span className="text-xs text-muted tabular-nums">
                    {o.help}
                  </span>
                )}
              </span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  )
}

type Choice = {
  id: string
  label: string
  help?: string
  /** 지금 고를 수 없는 보기(이유는 help에) — 여럿 고르기(ChecksInput)만 */
  disabled?: boolean
}

function ChoiceLabel({ o }: { o: Choice }) {
  return (
    <span className="flex flex-col">
      <Label className="text-sm font-normal text-foreground">{o.label}</Label>
      {o.help && <span className={HELP}>{o.help}</span>}
    </span>
  )
}

/** 하나 고르기(라디오 묶음) — 보기가 둘 · 셋이고 서로 무엇이 다른지 글로 보여야 할 때(고르기 칸보다 한눈에) */
export function ChoiceInput({
  id,
  label,
  help,
  error,
  value,
  onChange,
  options,
}: Omit<Common, "optional" | "register" | "autoFocus"> & {
  value: string
  onChange: (v: string) => void
  options: readonly Choice[]
}) {
  return (
    <RadioGroup
      id={id}
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      validationBehavior="aria"
      className="gap-2"
    >
      <Name label={label} />
      {options.map((o) => (
        <Radio key={o.id} value={o.id}>
          <Radio.Content className="items-start">
            <Radio.Control className="mt-0.5">
              <Radio.Indicator />
            </Radio.Control>
            <ChoiceLabel o={o} />
          </Radio.Content>
        </Radio>
      ))}
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
    </RadioGroup>
  )
}

/** 여럿 고르기(체크박스 묶음) — 값은 고른 id 목록. 보기가 많으면 두 열(sm 이상) */
export function ChecksInput({
  id,
  label,
  optional,
  help,
  error,
  value,
  onChange,
  options,
  columns = 1,
}: Omit<Common, "register" | "autoFocus"> & {
  value: string[]
  onChange: (v: string[]) => void
  options: readonly Choice[]
  columns?: 1 | 2
}) {
  return (
    <CheckboxGroup
      id={id}
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      validationBehavior="aria"
      className="gap-2"
    >
      <Name label={label} optional={optional} />
      <div
        className={
          columns === 2 ? "grid gap-2 sm:grid-cols-2" : "flex flex-col gap-2"
        }
      >
        {options.map((o) => (
          <Checkbox key={o.id} value={o.id} isDisabled={o.disabled}>
            <Checkbox.Content className="items-start">
              <Checkbox.Control className="mt-0.5">
                <Checkbox.Indicator />
              </Checkbox.Control>
              <ChoiceLabel o={o} />
            </Checkbox.Content>
          </Checkbox>
        ))}
      </div>
      {help && <Description className={HELP}>{help}</Description>}
      <FieldError className={ERR}>{error}</FieldError>
    </CheckboxGroup>
  )
}
