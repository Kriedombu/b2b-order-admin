"use client"

// 견적 상세(브라우저 쪽) — 머리(← 목록 · 견적 번호 · 상태 배지 · 거래처) → 두 열(견적서 · 요청 메모 | 옆칸 요청 요약).
//  - 견적서 쓰기(요청됨 · 보냄 · 기한 지남): 품목마다 견적 단가 칸 — 기본값은 보낸 단가, 없으면 지금 그 거래처 가격(MA07 — 단가표를 찾지 않게) ·
//    유효기한(기본 오늘 + 견적 유효 일수 — MA06) · 합계 미리 보기(부가세 원 미만 버림 — A38) → 「견적서 보내기」 확인 창(합계 · 유효기한 · 거래처에 메일)
//  - 칸 검사는 보내기 전에(틀리면 칸에 오류 + 첫 칸에 초점) · 서버 칸 오류(422)는 그 칸에 · 거절(409 이미 전환됨)은 창 안에
//  - 판매하지 않는 · 판매 중지 품목은 경고(이 견적서는 전환이 거절된다 — A8 · MA30)
//  - 재고가 요청 수량보다 적은 품목은 주의(견적 요청은 재고를 보지 않는다 — Q8 · 거래처는 재고가 들어오기 전에 전환하지 못한다 — UW-02)
//  - 전환됨: 견적서는 읽기만 + 전환 현황(전환한 주문 · 전환일 — R25)
//  - 보낸 이력: 맨 아래 — 최근 판부터 · 판마다 품목 단가와 앞 판 대비(W2 사용자 판정)
//  - 다시 요청(1.11.0 · 가): 「다시 요청」 구역 — 이전 견적(링크 · 상태 · 거절 사유) · 거래처가 다시 요청한 새 견적. 다시 요청된 견적은 읽기만(발송 · 거절 단추 없음)
//  - 견적 거절(1.10.0 · 9-①): 요청됨 · 보냄 · 기한 지남에서 「견적 거절」 → 사유 칸 확인 창(2-200자 — 거래처가 그대로 읽는다) · 거절한 견적은 「거절 사유」 구역 · 읽기만
import { useEffect, useRef, useState } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { TriangleAlert } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import { ConfirmDanger } from "@/components/kit/confirm"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { DetailList } from "@/components/kit/detail-section"
import {
  AmountInput,
  DateInput,
  Ko,
  TextAreaInput,
} from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { toast } from "@/components/kit/toaster"
import { OrderBadge, QuoteBadge } from "@/components/trade/badges"
import { newIdempotencyKey, offerQuote, rejectQuote } from "@/lib/api/client"
import type { AdminQuoteDetail, AdminQuoteLine, Problem } from "@/lib/api/types"
import {
  endOfKstDate,
  josa,
  PRICE_SOURCE_LABEL,
  QUOTE_REPLY_MAX,
  REASON_INPUT_MAX,
  REASON_INPUT_MIN,
  totalsOf,
  VAT_RATE,
} from "@/lib/b2b"
import { b2b } from "@/lib/copy/b2b"
import { quotes } from "@/lib/copy/quotes"
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatWon,
} from "@/lib/format"
import { kstDay } from "@/lib/period"

const Wrap = ({ children }: { children: string }) => (
  <span className="[overflow-wrap:anywhere]">{children}</span>
)
/** 유효기한 ISO(그날 24:00) → 그 날짜 */
const untilDay = (iso: string) => formatDate(Date.parse(iso) - 1)
/** 유효기한 화면 상한 — 오늘부터 이 날수까지(W8 R12 · 권고 1년 — W2 판정) */
const UNTIL_MAX_DAYS = 365
const KEEP = quotes.detail.keep

/** 판매하지 않음 · 판매 중지 — 전환이 거절되는 품목 */
const blocked = (l: AdminQuoteLine) =>
  l.discontinued
    ? quotes.detail.blocked.discontinued
    : l.current === null
      ? quotes.detail.blocked.notSold
      : null

/** 재고 모자람 — 견적서는 보낼 수 있지만 재고가 들어오기 전에는 거래처가 전환하지 못한다(사용자 웹 notice stock_short와 같은 규칙) */
const short = (l: AdminQuoteLine) => !blocked(l) && l.quantity > l.stockQty

export function QuoteDetailView({
  listHref,
  quote: q,
  review,
}: {
  /** 「목록」 주소 — 들어온 목록의 조건(from · W8 개선 운영-03) */
  listHref: string
  quote: AdminQuoteDetail
  review: string | null
}) {
  // 견적서를 쓰고 거절할 수 있는 상태 — 요청됨 · 보냄 · 기한 지남(전환 · 거절 · 거둔 견적은 읽기만 — 1.10.0).
  // 거래처가 같은 품목으로 다시 요청한 견적(nextQuote — 1.11.0 · 가)도 읽기만(새 견적에서 처리 — 서버도 409 QUOTE_CLOSED)
  const writable =
    !q.nextQuote &&
    (q.status === "requested" ||
      q.status === "offered" ||
      q.status === "expired")
  const sent = q.status === "offered" || q.status === "expired"
  const [rejecting, setRejecting] = useState(false)
  const [prices, setPrices] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(
      q.lines.map((l) => [
        l.productId,
        l.quotedPackPrice ?? l.current?.packPrice ?? null,
      ])
    )
  )
  // 유효기한 — 보냈고 아직 안 지났으면 그 날짜, 아니면 기본값(오늘 + 견적 유효 일수)
  const [until, setUntil] = useState(() =>
    untilDay(
      q.status === "offered" && q.validUntil
        ? q.validUntil
        : q.defaultValidUntil
    )
  )
  // 담당자 답(1.10.0 · 9-②) — 처음 값은 발송한 답(다시 발송하면 새 답으로 덮는다)
  const [reply, setReply] = useState(q.reply ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [open, setOpen] = useState(false)
  const fields = useRef<Record<string, HTMLElement | null>>({})

  // 떠날 때 안내(6차 초안 결정 — 초안 저장 · 되살리기 없앰 · 페이지를 떠나면 입력이 없어진다고 안내하는 창만 둔다).
  //   입력한 칸이 있으면(지금 견적서 · 유효기한 · 답변과 다르면) 링크 · 뒤로는 우리 창 · 새로 고침 · 닫기는 브라우저 경고.
  //   발송하면 다시 그린 견적이 칸과 같아져 저절로 꺼진다
  const dirty =
    writable &&
    (q.lines.some(
      (l) =>
        prices[l.productId] !==
        (l.quotedPackPrice ?? l.current?.packPrice ?? null)
    ) ||
      until !==
        untilDay(
          q.status === "offered" && q.validUntil
            ? q.validUntil
            : q.defaultValidUntil
        ) ||
      reply !== (q.reply ?? ""))
  const leave = useLeaveGuard(dirty, { body: quotes.detail.leaveBody })
  // 옛 판이 이 탭에 남긴 초안(quote-draft:*)은 한 번 지운다(초안 저장을 없앰)
  useEffect(() => {
    try {
      for (const k of Object.keys(sessionStorage))
        if (k.startsWith("quote-draft:")) sessionStorage.removeItem(k)
    } catch {
      // 저장소가 막힌 창
    }
  }, [])

  const draft = totalsOf(
    q.lines.map((l) => ({
      packPrice: prices[l.productId] ?? 0,
      quantity: l.quantity,
    })),
    VAT_RATE
  )
  const warn = q.lines.filter((l) => blocked(l))
  const lack = writable ? q.lines.filter(short) : []

  /** 보내기 전 칸 검사 — 틀리면 칸에 오류 + 첫 칸에 초점 */
  const check = () => {
    const e: Record<string, string> = {}
    for (const l of q.lines) {
      const v = prices[l.productId]
      if (v === null || !Number.isInteger(v) || v < 0)
        e[`lines.${l.productId}`] = quotes.detail.errors.price(l.sku)
    }
    if (!until) e.validUntil = quotes.detail.errors.untilRequired
    else if (until < kstDay(0)) e.validUntil = quotes.detail.errors.untilPast
    // 화면 상한 1년(W8 R12 — 9999-12-31이 보내졌다. 서버 상한 · 값은 백엔드와 함께 정함 — 권고 1년)
    else if (until > kstDay(-UNTIL_MAX_DAYS))
      e.validUntil = quotes.detail.errors.untilMax(kstDay(-UNTIL_MAX_DAYS))
    if (reply.trim().length > QUOTE_REPLY_MAX)
      e.reply = quotes.detail.errors.replyMax(formatNumber(QUOTE_REPLY_MAX))
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) requestAnimationFrame(() => fields.current[first]?.focus())
    return !first
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: listHref, label: quotes.back }}
        title={quotes.detail.title(q.number)}
        badge={<QuoteBadge status={q.status} />}
        meta={
          <span className="[overflow-wrap:anywhere]">
            {q.companyName} · {quotes.detail.requested}{" "}
            <span className="tabular-nums">
              {formatDateTime(q.requestedAt)}
            </span>
          </span>
        }
        actions={
          writable ? (
            <>
              <Button
                className={BTN_H}
                onPress={() => {
                  if (check()) setOpen(true)
                }}
              >
                {sent ? quotes.detail.resend : quotes.detail.send}
              </Button>
              <Button
                variant="outline"
                className={BTN_H}
                onPress={() => setRejecting(true)}
              >
                {quotes.detail.reject}
              </Button>
            </>
          ) : undefined
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          {q.order && (
            <Card role="region" aria-labelledby="quote-converted">
              <Card.Header>
                <Card.Title id="quote-converted">
                  {quotes.detail.converted.title}
                </Card.Title>
                <Card.Description>
                  {quotes.detail.converted.description}
                </Card.Description>
              </Card.Header>
              <Card.Content>
                <DetailList
                  items={[
                    {
                      label: quotes.detail.converted.order,
                      value: (
                        <Link
                          prefetch={false}
                          href={`/orders/${q.order.id}`}
                          className="font-medium text-link tabular-nums underline-offset-4 hover:underline"
                        >
                          {q.order.number}
                          <NavPending />
                        </Link>
                      ),
                    },
                    {
                      label: quotes.detail.converted.at,
                      value: (
                        <span className="tabular-nums">
                          {formatDateTime(q.order.placedAt)}
                        </span>
                      ),
                    },
                    {
                      label: quotes.detail.converted.status,
                      value: <OrderBadge status={q.order.status} />,
                    },
                  ]}
                />
              </Card.Content>
            </Card>
          )}

          {(q.previousQuote || q.nextQuote) && <RequoteLinks quote={q} />}

          {q.status === "rejected" && (
            <Card role="region" aria-labelledby="quote-reject">
              <Card.Header>
                <Card.Title id="quote-reject">
                  {quotes.detail.rejected.title}
                </Card.Title>
                <Card.Description>
                  {quotes.detail.rejected.description}
                </Card.Description>
              </Card.Header>
              <Card.Content>
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {q.rejectReason ?? "—"}
                </p>
              </Card.Content>
            </Card>
          )}

          <Card role="region" aria-labelledby="quote-offer" className="gap-4">
            <Card.Header>
              <Card.Title id="quote-offer">
                {quotes.detail.offer.title}
              </Card.Title>
              <Card.Description>
                {writable
                  ? quotes.detail.offer.writable
                  : q.nextQuote
                    ? quotes.detail.offer.requoted
                    : q.status === "converted"
                      ? quotes.detail.offer.converted
                      : q.status === "rejected"
                        ? quotes.detail.offer.rejected
                        : quotes.detail.offer.withdrawn}
              </Card.Description>
            </Card.Header>
            {warn.length > 0 && (
              <p className="flex items-start gap-1.5 rounded-(--radius) bg-danger-soft px-3 py-2 text-sm text-danger-soft-foreground">
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {quotes.detail.offer.blockedWarn(
                  josa(warn.map((l) => l.sku).join(" · "), b2b.josa.eun)
                )}
              </p>
            )}
            {lack.length > 0 && (
              <p className="flex items-start gap-1.5 rounded-(--radius) bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground">
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {quotes.detail.offer.shortWarn(
                  josa(lack.map((l) => l.sku).join(" · "), b2b.josa.eun)
                )}
              </p>
            )}
            <ul className="flex flex-col divide-y divide-separator">
              {q.lines.map((l) => {
                const v = prices[l.productId]
                const key = `lines.${l.productId}`
                const why = blocked(l)
                return (
                  <li
                    key={l.productId}
                    className="grid gap-3 py-3 first:pt-0 sm:grid-cols-[minmax(0,1fr)_11rem_8rem] sm:items-start"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-medium [overflow-wrap:anywhere]">
                        <span className="tabular-nums">{l.sku}</span> {l.name}
                      </span>
                      <span className="text-xs [overflow-wrap:anywhere] text-muted">
                        {quotes.detail.offer.spec(
                          l.spec,
                          formatNumber(l.pack.per),
                          l.pack.unit
                        )}{" "}
                        <strong className="font-semibold text-foreground tabular-nums">
                          {quotes.detail.offer.bundles(
                            formatNumber(l.quantity)
                          )}
                        </strong>
                      </span>
                      <span className="text-xs text-muted tabular-nums">
                        {l.current
                          ? quotes.detail.offer.current(
                              formatWon(l.current.packPrice),
                              PRICE_SOURCE_LABEL[l.current.source]
                            )
                          : quotes.detail.offer.noCurrent}
                        {why && (
                          <span className="ms-1 font-semibold text-danger">
                            · {why}
                          </span>
                        )}
                        {writable && short(l) && (
                          <span className="ms-1 font-semibold text-warning-soft-foreground">
                            {quotes.detail.offer.stockShort(
                              formatNumber(l.stockQty)
                            )}
                          </span>
                        )}
                      </span>
                    </div>
                    {writable ? (
                      <Ko>
                        <AmountInput
                          id={`qp-${l.productId}`}
                          label={quotes.detail.offer.priceLabel(l.sku)}
                          value={v}
                          onChange={(n) => {
                            setPrices((p) => ({ ...p, [l.productId]: n }))
                            setErrors((e) => ({ ...e, [key]: "" }))
                          }}
                          error={errors[key] || undefined}
                          register={(el) => {
                            fields.current[key] = el
                          }}
                        />
                      </Ko>
                    ) : (
                      <span className="text-sm tabular-nums sm:text-end">
                        {quotes.detail.offer.quotedPrice}{" "}
                        {l.quotedPackPrice === null
                          ? "—"
                          : formatWon(l.quotedPackPrice)}
                      </span>
                    )}
                    <span className="text-sm whitespace-nowrap tabular-nums sm:pt-7 sm:text-end">
                      {formatWon(
                        (writable ? (v ?? 0) : (l.quotedPackPrice ?? 0)) *
                          l.quantity
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-col gap-4 border-t border-separator pt-4 sm:flex-row sm:items-start sm:justify-between">
              {writable ? (
                <div className="w-full sm:max-w-56">
                  <Ko>
                    <DateInput
                      id="quote-until"
                      label={quotes.detail.offer.validUntil}
                      value={until}
                      onChange={(d) => {
                        setUntil(d)
                        setErrors((e) => ({ ...e, validUntil: "" }))
                      }}
                      help={quotes.detail.offer.untilHelp}
                      error={errors.validUntil || undefined}
                      register={(el) => {
                        fields.current.validUntil = el
                      }}
                    />
                  </Ko>
                </div>
              ) : (
                <span className="text-sm">
                  {quotes.detail.offer.validUntil}{" "}
                  <span className="tabular-nums">
                    {q.validUntil ? quotes.until(untilDay(q.validUntil)) : "—"}
                  </span>
                </span>
              )}
              <dl className="ms-auto grid w-full max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums">
                <dt className="text-muted">{quotes.detail.totals.subtotal}</dt>
                <dd className="text-end">
                  {formatWon(
                    writable ? draft.subtotal : (q.totals?.subtotal ?? 0)
                  )}
                </dd>
                <dt className="text-muted">{quotes.detail.totals.vat}</dt>
                <dd className="text-end">
                  {formatWon(writable ? draft.vat : (q.totals?.vat ?? 0))}
                </dd>
                <dt className="font-semibold">{quotes.detail.totals.total}</dt>
                <dd className="text-end text-base font-semibold">
                  {formatWon(writable ? draft.total : (q.totals?.total ?? 0))}
                </dd>
              </dl>
            </div>
          </Card>

          <Card role="region" aria-labelledby="quote-reply">
            <Card.Header>
              <Card.Title id="quote-reply">
                {quotes.detail.reply.title}
              </Card.Title>
              <Card.Description>
                {q.reply
                  ? quotes.detail.reply.sent
                  : quotes.detail.reply.notSent}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              {writable ? (
                <Ko>
                  <TextAreaInput
                    id="quote-reply-text"
                    label={quotes.detail.reply.title}
                    optional
                    value={reply}
                    onChange={(v) => {
                      setReply(v)
                      setErrors((e) => ({ ...e, reply: "" }))
                    }}
                    help={quotes.detail.reply.help(
                      formatNumber(QUOTE_REPLY_MAX)
                    )}
                    error={errors.reply || undefined}
                    register={(el) => {
                      fields.current.reply = el
                    }}
                  />
                </Ko>
              ) : q.reply ? (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {q.reply}
                </p>
              ) : (
                <p className="text-sm text-muted">{quotes.detail.reply.none}</p>
              )}
            </Card.Content>
          </Card>

          <Card role="region" aria-labelledby="quote-memo">
            <Card.Header>
              <Card.Title id="quote-memo">
                {quotes.detail.memo.title}
              </Card.Title>
            </Card.Header>
            <Card.Content>
              {q.memo ? (
                <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {q.memo}
                </p>
              ) : (
                <p className="text-sm text-muted">{quotes.detail.memo.empty}</p>
              )}
            </Card.Content>
          </Card>
          <OfferHistory quote={q} />
        </div>

        <AsidePanel label={quotes.detail.aside.label}>
          <SummaryCard
            title={quotes.detail.aside.title}
            items={[
              {
                label: quotes.detail.aside.account,
                value: (
                  <Link
                    prefetch={false}
                    href={`/accounts/${q.accountId}`}
                    className="font-medium [overflow-wrap:anywhere] text-link underline-offset-4 hover:underline"
                  >
                    {q.companyName}
                    <NavPending />
                  </Link>
                ),
              },
              {
                label: quotes.detail.aside.grade,
                value: <Wrap>{q.gradeName}</Wrap>,
              },
              {
                label: quotes.detail.aside.requestedAt,
                value: (
                  <span className="tabular-nums">
                    {formatDateTime(q.requestedAt)}
                  </span>
                ),
              },
              {
                label: quotes.detail.aside.lines,
                value: quotes.count(q.lines.length),
              },
              {
                label: quotes.detail.aside.total,
                value:
                  q.total === null ? (
                    <span className="text-muted">
                      {quotes.detail.aside.none}
                    </span>
                  ) : (
                    <span className="font-semibold tabular-nums">
                      {formatWon(q.total)}
                    </span>
                  ),
              },
            ]}
          />
        </AsidePanel>
      </div>

      {rejecting && (
        <RejectDialog
          quote={q}
          review={review}
          onClose={() => setRejecting(false)}
        />
      )}
      {leave.dialog}
      {open && (
        <OfferDialog
          quote={q}
          prices={prices}
          until={until}
          reply={reply.trim()}
          total={draft.total}
          again={sent}
          review={review}
          onClose={() => setOpen(false)}
          onFieldErrors={(e) => {
            setErrors(e)
            const first = Object.keys(e)[0]
            if (first)
              requestAnimationFrame(() => fields.current[first]?.focus())
          }}
        />
      )}
    </div>
  )
}

function OfferDialog({
  quote: q,
  prices,
  until,
  reply,
  total,
  again,
  review,
  onClose,
  onFieldErrors,
}: {
  quote: AdminQuoteDetail
  prices: Record<string, number | null>
  until: string
  /** 담당자 답(앞뒤 빈칸 뗌 · 빈 글이면 답 없음) */
  reply: string
  total: number
  again: boolean
  review: string | null
  onClose: () => void
  onFieldErrors: (e: Record<string, string>) => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  // 보내기 전 경고(6차 #10) — 판매 중지 · 이 거래처 비공개 · 재고 부족 줄(있는 필드로 · 보내기는 막지 않는다)
  const risky = q.lines
    .map((l) => ({
      l,
      why:
        blocked(l) ??
        (short(l)
          ? quotes.offerDialog.warn.stockShort(
              formatNumber(l.stockQty),
              formatNumber(l.quantity)
            )
          : null),
    }))
    .filter((x) => x.why)
  const anyBlocked = q.lines.some((l) => blocked(l))
  const anyShort = q.lines.some(short)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => {
        if (o) return
        if (refusal) router.refresh()
        onClose()
      }}
      title={quotes.offerDialog.title(q.companyName, again)}
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-1.5">
              <dt className="text-muted">{quotes.offerDialog.lines}</dt>
              <dd>{quotes.count(q.lines.length)}</dd>
              <dt className="text-muted">{quotes.offerDialog.total}</dt>
              <dd className="text-base font-semibold tabular-nums">
                {formatWon(total)}
                <span className="ms-1 text-xs font-normal text-muted">
                  {quotes.offerDialog.vatIncluded}
                </span>
              </dd>
              <dt className="text-muted">{quotes.offerDialog.validUntil}</dt>
              <dd className="tabular-nums">{quotes.until(until)}</dd>
              <dt className="text-muted">{quotes.offerDialog.reply}</dt>
              <dd className="[overflow-wrap:anywhere] whitespace-pre-wrap">
                {reply || (
                  <span className="text-muted">{quotes.offerDialog.none}</span>
                )}
              </dd>
            </dl>
            {risky.length > 0 && (
              <div
                role="group"
                aria-label={quotes.offerDialog.warn.label}
                className="flex flex-col gap-1.5 rounded-(--radius) bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
              >
                <p className="flex items-start gap-1.5 font-semibold">
                  <TriangleAlert
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0"
                  />
                  {quotes.offerDialog.warn.title}
                </p>
                <ul className="flex list-disc flex-col gap-0.5 ps-5">
                  {risky.map(({ l, why }) => (
                    <li
                      key={l.productId}
                      className="[overflow-wrap:anywhere] tabular-nums"
                    >
                      {quotes.offerDialog.warn.line(l.sku, l.name, why!)}
                    </li>
                  ))}
                </ul>
                {anyBlocked && <p>{quotes.offerDialog.warn.blocked}</p>}
                {anyShort && <p>{quotes.offerDialog.warn.short}</p>}
                <p>{quotes.offerDialog.warn.send}</p>
              </div>
            )}
            {again && <p>{quotes.offerDialog.overwrite}</p>}
            <p>
              {quotes.offerDialog.mail} {KEEP}
            </p>
          </div>
        )
      }
      action={again ? quotes.offerDialog.resend : quotes.offerDialog.send}
      tone="primary"
      onConfirm={async () => {
        setRefusal(null)
        const r = await offerQuote(
          q.id,
          {
            lines: q.lines.map((l) => ({
              productId: l.productId,
              quotedPackPrice: prices[l.productId] ?? 0,
            })),
            validUntil: endOfKstDate(until),
            reply: reply || null,
          },
          newIdempotencyKey(),
          review
        )
        if (!r.ok) {
          const fe = r.problem.status === 422 ? r.problem.errors : undefined
          if (fe?.length) {
            // 칸 오류는 칸에 — 창을 닫고 첫 칸으로
            onFieldErrors(
              Object.fromEntries(fe.map((x) => [x.field, x.message]))
            )
            return
          }
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(
          quotes.offerDialog.done(
            q.number,
            again,
            formatWon(r.data.total ?? total)
          )
        )
        router.refresh()
      }}
    />
  )
}

/** 견적 거절 창(1.10.0 · 9-①) — 사유 칸(2-200자 · 거래처가 그대로 읽는다). 칸 오류는 칸에 · 거절(409 이미 전환 · 이미 거절)은 창 안에 */
function RejectDialog({
  quote: q,
  review,
  onClose,
}: {
  quote: AdminQuoteDetail
  review: string | null
  onClose: () => void
}) {
  const router = useRouter()
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | undefined>()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => {
        if (o) return
        if (refusal) router.refresh()
        onClose()
      }}
      title={quotes.rejectDialog.title(
        josa(quotes.rejectDialog.subject(q.number), b2b.josa.eul)
      )}
      body={
        <div className="flex flex-col gap-3">
          {refusal ? (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          ) : (
            <p>{quotes.rejectDialog.body(q.companyName)}</p>
          )}
          <TextAreaInput
            id="quote-reject-reason"
            label={quotes.rejectDialog.reason}
            value={reason}
            onChange={(v) => {
              setReason(v)
              setError(undefined)
            }}
            help={quotes.rejectDialog.help(REASON_INPUT_MIN, REASON_INPUT_MAX)}
            error={error}
            autoFocus
          />
        </div>
      }
      action={quotes.rejectDialog.action}
      onConfirm={async () => {
        setRefusal(null)
        const why = reason.trim()
        if (why.length < REASON_INPUT_MIN || why.length > REASON_INPUT_MAX) {
          setError(
            quotes.rejectDialog.error(REASON_INPUT_MIN, REASON_INPUT_MAX)
          )
          throw new Error("VALIDATION")
        }
        const r = await rejectQuote(
          q.id,
          { reason: why },
          newIdempotencyKey(),
          review
        )
        if (!r.ok) {
          const fe =
            r.problem.status === 422
              ? r.problem.errors?.find((x) => x.field === "reason")
              : undefined
          if (fe) setError(fe.message)
          else setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(quotes.rejectDialog.done(q.number))
        router.refresh()
      }}
    />
  )
}

/** 보낸 이력(W2 사용자 판정) — 최근 판부터 · 쪽 넘김 없음(판은 몇 개뿐). 판마다 펼치면 품목 단가와 바로 앞 판 대비 바뀐 값 · 그 판의 답(1.11.0 · 나). 거래처도 같은 기록(보낸 관리자 빼고 — 1.11.0) */
function OfferHistory({ quote: q }: { quote: AdminQuoteDetail }) {
  const name = (pid: string) => {
    const l = q.lines.find((x) => x.productId === pid)
    return l ? `${l.sku} ${l.name}` : pid
  }
  return (
    <Card role="region" aria-labelledby="quote-history">
      <Card.Header>
        <Card.Title id="quote-history">{quotes.history.title}</Card.Title>
        <Card.Description>{quotes.history.description}</Card.Description>
      </Card.Header>
      <Card.Content>
        {q.offers.length === 0 ? (
          <p className="text-sm text-muted">{quotes.history.empty}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-separator">
            {q.offers.map((v, i) => {
              const prev = q.offers[i + 1]
              return (
                <li key={v.no} className="py-2 first:pt-0">
                  <details className="group" open={i === 0}>
                    <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 rounded-[6px] outline-none focus-visible:shadow-[0_0_0_2px_var(--focus)] [&::-webkit-details-marker]:hidden">
                      <span className="font-semibold">
                        {quotes.history.round(v.no)}
                        {i === 0 && quotes.history.latest}
                      </span>
                      <span className="text-sm tabular-nums">
                        {formatWon(v.total)}
                      </span>
                      <span className="text-sm text-muted tabular-nums">
                        {quotes.history.validUntil(untilDay(v.validUntil))}
                      </span>
                      <span className="text-sm text-muted">
                        {v.sentAt
                          ? `${formatDateTime(v.sentAt)} · ${v.sentBy ?? ""}`
                          : quotes.history.noSentAt}
                      </span>
                      <span className="ms-auto text-xs text-muted group-open:hidden">
                        {quotes.history.expand}
                      </span>
                    </summary>
                    <ul className="mt-2 flex flex-col gap-1 ps-1 text-sm">
                      {v.lines.map((l) => {
                        const was = prev?.lines.find(
                          (x) => x.productId === l.productId
                        )?.quotedPackPrice
                        const diff =
                          was === undefined ? 0 : l.quotedPackPrice - was
                        return (
                          <li
                            key={l.productId}
                            className="flex flex-wrap items-baseline gap-x-2"
                          >
                            <span className="[overflow-wrap:anywhere]">
                              {name(l.productId)}
                            </span>
                            <span className="tabular-nums">
                              {formatWon(l.quotedPackPrice)}
                            </span>
                            {diff !== 0 && (
                              <span
                                className={
                                  diff > 0
                                    ? "text-xs font-semibold text-danger"
                                    : "text-xs font-semibold text-success-soft-foreground"
                                }
                              >
                                {quotes.history.change(
                                  diff > 0,
                                  formatWon(Math.abs(diff))
                                )}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                    {/* 그 차수와 함께 발송한 답(1.11.0 · 나) — 1.11.0 전 차수는 마지막 차수만 알고 그 앞은 null */}
                    {v.reply ? (
                      <p className="mt-2 ps-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                        <span className="me-2 text-muted">
                          {quotes.history.reply}
                        </span>
                        {v.reply}
                      </p>
                    ) : (
                      <p className="mt-2 ps-1 text-sm text-muted">
                        {quotes.history.noReply}
                      </p>
                    )}
                  </details>
                </li>
              )
            })}
          </ol>
        )}
      </Card.Content>
    </Card>
  )
}

/** 다시 요청으로 이어진 견적(1.11.0 · 가) — 이전 견적(링크 · 상태 · 거절 사유) · 거래처가 다시 요청한 새 견적(링크 · 상태) */
function RequoteLinks({ quote: q }: { quote: AdminQuoteDetail }) {
  const link = (id: string, number: string) => (
    <Link
      prefetch={false}
      href={`/quotes/${encodeURIComponent(id)}`}
      className="font-medium text-link tabular-nums underline-offset-4 hover:underline"
    >
      {number}
      <NavPending />
    </Link>
  )
  const items = []
  if (q.previousQuote) {
    items.push({
      label: quotes.detail.requote.previous,
      value: (
        <span className="flex flex-wrap items-center gap-2">
          {link(q.previousQuote.id, q.previousQuote.number)}
          <QuoteBadge status={q.previousQuote.status} />
        </span>
      ),
    })
    if (q.previousQuote.rejectReason)
      items.push({
        label: quotes.detail.requote.previousReason,
        value: (
          <span className="[overflow-wrap:anywhere] whitespace-pre-wrap">
            {q.previousQuote.rejectReason}
          </span>
        ),
      })
  }
  if (q.nextQuote)
    items.push({
      label: quotes.detail.requote.next,
      value: (
        <span className="flex flex-wrap items-center gap-2">
          {link(q.nextQuote.id, q.nextQuote.number)}
          <QuoteBadge status={q.nextQuote.status} />
        </span>
      ),
    })
  return (
    <Card role="region" aria-labelledby="quote-requote">
      <Card.Header>
        <Card.Title id="quote-requote">
          {quotes.detail.requote.title}
        </Card.Title>
        <Card.Description>
          {q.nextQuote
            ? quotes.detail.requote.nextDescription
            : quotes.detail.requote.previousDescription}
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <DetailList items={items} />
      </Card.Content>
    </Card>
  )
}
