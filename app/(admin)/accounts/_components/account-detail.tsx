"use client"

// 거래처 상세(브라우저 쪽) — 머리(← 목록 · 상호 · 등급 · 사업자번호 · 번호 | 등급 · 할인율 바꾸기) → 상품별 가격 표(전체 폭 — 1280에서 지금 가격 · 근거 열이 가려지지 않게)
//   → 두 열(회사 · 담당자 · 세금계산서 | 가격 정하는 값 · 최근 주문).
//  - 등급 · 할인율 바꾸기: 확인 창 하나에 칸 둘(등급 고르기 · 할인율 %) + 바뀌는 것(전 → 뒤 · 가격이 바뀌는 상품 수) + 「이미 들어온 주문 · 보낸 견적서 금액은 그대로」(MA03 · R22)
//    → POST /admin/accounts/{id}/pricing(바꾼 칸만) → 알림 → 이 화면을 새로(표의 지금 가격도). 칸 오류는 그 칸에 · 그 밖 실패는 창 안에(창은 열린 채)
//  - 담당자 연락처 · 세금계산서 정보는 개인정보 — 이 화면을 연 일이 감사 기록에 남는다(카드 설명에 적는다)
//  - 회사 정보 고치기(W3 AD-01 · v1.1): 「회사 · 담당자」 카드 머리 단추 → 칸 넷 + 사유 창(company-dialog.tsx) — 사업자번호 · 담당자는 고치지 않는다(칸 옆에 적는다)
//  - 정지 · 정지 해제(1.10.0 · 8-① — 최고 관리자만 · 결정 ①): 머리 단추 → 창(suspend-dialogs.tsx). 정지면 머리에 「정지」 배지 + 사유 · 시각 경고
//  - 사업자등록증 다시 보기(1.10.0 · 8-③ — 최고 관리자만): 「회사 · 담당자」 카드의 파일 줄 → 새 탭(가입 신청 상세와 같은 꼴 · 열면 감사 기록)
//  - 판매 가능 상품 · 상품별 공급가: 표 머리 「판매 상품 바꾸기」(전체 − 뺄 상품 / 고른 분류만) · 표의 행 행동(공급가 정하기 · 고치기 · 지우기 · 판매 막기 · 열기) — pricing-dialogs.tsx
import { useState } from "react"
import Link from "next/link"

import { NavPending } from "@/components/kit/nav-pending"
import { useRouter } from "next/navigation"
import { Alert, Button, Card } from "@heroui/react"
import { FileText } from "lucide-react"

import { BTN_H, NewTabLink } from "@/components/kit/button-link"
import {
  afterMenusClose,
  ConfirmDanger,
  refocusAfterDialog,
} from "@/components/kit/confirm"
import { DetailList } from "@/components/kit/detail-section"
import { SelectInput, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { StatusBadge } from "@/components/kit/status-badge"
import { AsidePanel, SummaryCard } from "@/components/kit/side-panel"
import { CardProblem } from "@/components/platform/problem-body"
import { toast } from "@/components/kit/toaster"
import { newIdempotencyKey, setAccountPricing } from "@/lib/api/client"
import type {
  AccountDetail,
  AccountPriceFilter,
  AccountPricePage,
  AccountPriceRow,
  AccountPricingPatch,
  AdminCategory,
  ApiResult,
  Grade,
  Problem,
} from "@/lib/api/types"
import {
  DEALER_STATUS_LABEL,
  DEALER_TONES,
  formatBizNo,
  formatRate,
  offerText,
  ORDER_STATUS_LABEL,
  parseRatePercent,
} from "@/lib/b2b"
import { accounts } from "@/lib/copy/accounts"
import { formatDate, formatDateTime, formatWon } from "@/lib/format"

import { BizCertDialog } from "./biz-cert-dialog"
import { CompanyDialog } from "./company-dialog"
import {
  OfferDialog,
  PricingRefusal,
  ProductPriceDialog,
} from "./pricing-dialogs"
import { PricesTable, type PriceAction } from "./prices-table"
import { ResumeDialog, SuspendDialog } from "./suspend-dialogs"

const permText = (g: Grade | undefined) =>
  g
    ? [
        g.permissions.quote ? accounts.detail.perm.quote : null,
        g.permissions.card ? accounts.detail.perm.card : null,
        g.permissions.transfer ? accounts.detail.perm.transfer : null,
      ]
        .filter(Boolean)
        .join(" · ") || accounts.detail.perm.none
    : ""

/** 길어도 칸을 넘지 않게(아무 데서나 줄바꿈) */
const Wrap = ({ children }: { children: string }) => (
  <span className="[overflow-wrap:anywhere]">{children}</span>
)
const rateInput = (r: number) => String(Math.round(r * 10_000) / 100)

export function AccountDetailView({
  account: a,
  prices,
  priceQuery,
  grades,
  categories,
  review,
  canSuspend,
  canBizCert,
}: {
  account: AccountDetail
  prices: ApiResult<AccountPricePage>
  priceQuery: { q?: string; field?: string; only?: AccountPriceFilter }
  grades: Grade[]
  categories: AdminCategory[]
  review: string | null
  /** 정지 · 정지 해제 단추(최고 관리자 — 결정 ①) */
  canSuspend: boolean
  /** 사업자등록증 열기(최고 관리자 — 8-③) */
  canBizCert: boolean
}) {
  const router = useRouter()
  const [rowAct, setRowAct] = useState<{
    row: AccountPriceRow
    action: PriceAction
    /** 연 ⋯ 단추 — 창이 닫히면 초점을 여기로 돌려준다 */
    opener: HTMLElement | null
  } | null>(null)
  const [offerOpen, setOfferOpen] = useState(false)
  const [companyOpen, setCompanyOpen] = useState(false)
  const [bizCertOpen, setBizCertOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const suspended = a.status === "suspended"
  const [open, setOpen] = useState(false)
  const [grade, setGrade] = useState(a.grade)
  const [rate, setRate] = useState(rateInput(a.discountRate))
  const [errors, setErrors] = useState<{ grade?: string; rate?: string }>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)
  const g0 = grades.find((x) => x.id === a.grade)
  const g1 = grades.find((x) => x.id === grade)
  const parsed = parseRatePercent(rate)
  const nextRate = typeof parsed === "number" ? parsed : null

  const ask = () => {
    setGrade(a.grade)
    setRate(rateInput(a.discountRate))
    setErrors({})
    setRefusal(null)
    setOpen(true)
  }
  const save = async () => {
    setRefusal(null)
    if (typeof parsed === "string") {
      setErrors({ rate: parsed })
      throw new Error("VALIDATION")
    }
    // 화면이 본 판 번호를 싣는다(1.8.0 · 라-11 — 다른 창에서 먼저 바꿨으면 409 PRICING_CHANGED)
    const body: AccountPricingPatch = {
      expectedPricingVersion: a.pricingVersion,
    }
    if (grade !== a.grade) body.grade = grade
    if (parsed !== a.discountRate) body.discountRate = parsed
    if (body.grade === undefined && body.discountRate === undefined) {
      setErrors({
        rate: accounts.detail.pricing.noChange,
      })
      throw new Error("VALIDATION")
    }
    const r = await setAccountPricing(a.id, body, newIdempotencyKey(), review)
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors({
          grade: fe.find((x) => x.field === "grade")?.message,
          rate: fe.find((x) => x.field === "discountRate")?.message,
        })
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(accounts.detail.pricing.saved)
    router.refresh()
  }

  const changes = [
    grade !== a.grade && g1
      ? accounts.detail.pricing.gradeChange(
          g0?.name ?? accounts.detail.pricing.noGrade,
          g1.name,
          permText(g1)
        )
      : null,
    nextRate !== null && nextRate !== a.discountRate
      ? accounts.detail.pricing.rateChange(
          formatRate(a.discountRate),
          formatRate(nextRate),
          a.affectedByDiscount
        )
      : null,
  ].filter(Boolean) as string[]

  // 등록증 줄(7차 #8) — 첫 줄 아이콘 + 파일 이름만(라벨과 같은 높이 — 전: 같은 줄의 단추 32px에 맞춰 파일 이름이 6px 내려감) ·
  //   다음 줄 [새 탭에서 열기][등록증 교체] 일렬(둘 다 sm · 최고 관리자만) · 운영자는 안내 글만
  const bizCertValue = a.bizCert ? (
    <span className="flex flex-col items-start gap-2">
      <span className="flex items-start gap-2">
        <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
        <Wrap>{a.bizCert.name}</Wrap>
      </span>
      {canBizCert ? (
        <span className="flex flex-wrap gap-2">
          <NewTabLink
            href={`/api/admin/accounts/${encodeURIComponent(a.id)}/biz-cert`}
            size="sm"
            srText={accounts.detail.company.openNewTabSr}
          >
            {accounts.detail.company.openNewTab}
          </NewTabLink>
          {/* 등록증 교체(1.11.0 · 아) — 최고 관리자만(운영자는 단추 없음 · 서버 403) */}
          <Button
            variant="outline"
            size="sm"
            onPress={() => setBizCertOpen(true)}
            aria-label={accounts.detail.company.replaceLabel}
          >
            {accounts.detail.company.replace}
          </Button>
        </span>
      ) : (
        <span className="text-xs text-muted">
          {accounts.detail.company.bizCertSuperOnly}
        </span>
      )}
    </span>
  ) : (
    <span className="flex flex-col items-start gap-2">
      <span className="text-muted">{accounts.detail.company.noFile}</span>
      {canBizCert && (
        <Button
          variant="outline"
          size="sm"
          onPress={() => setBizCertOpen(true)}
          aria-label={accounts.detail.company.replaceLabel}
        >
          {accounts.detail.company.replace}
        </Button>
      )}
    </span>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        back={{ href: "/accounts", label: accounts.back }}
        title={a.companyName}
        badge={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            {suspended && (
              <StatusBadge
                status={DEALER_STATUS_LABEL.suspended}
                map={DEALER_TONES}
              />
            )}
            <span className="rounded-full bg-default px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-default-foreground">
              {a.gradeName}
            </span>
          </span>
        }
        meta={
          <span className="tabular-nums">
            {accounts.detail.head.bizNo(formatBizNo(a.bizNo))}
          </span>
        }
        actions={
          <>
            {canSuspend &&
              (suspended ? (
                <Button
                  variant="outline"
                  className={BTN_H}
                  onPress={() => setStatusOpen(true)}
                >
                  {accounts.detail.head.resume}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  className={`${BTN_H} rounded-(--radius) px-3 text-sm font-medium text-danger hover:bg-danger-soft`}
                  onPress={() => setStatusOpen(true)}
                >
                  {accounts.detail.head.suspend}
                </Button>
              ))}
            <Button variant="outline" className={BTN_H} onPress={ask}>
              {accounts.detail.head.pricing}
            </Button>
          </>
        }
      />

      {suspended && (
        <Alert status="danger" className="max-w-3xl">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{accounts.detail.suspended.title}</Alert.Title>
            <Alert.Description>
              {accounts.detail.suspended.reasonLabel}{" "}
              <span className="[overflow-wrap:anywhere]">
                {a.suspension?.reason}
              </span>
              {a.suspension && (
                <span className="tabular-nums">
                  {" "}
                  {accounts.detail.suspended.at(
                    formatDateTime(a.suspension.at)
                  )}
                </span>
              )}
              <br />
              {accounts.detail.suspended.body}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <Card role="region" aria-labelledby="account-prices" className="gap-4">
        <Card.Header className="flex-row flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Card.Title id="account-prices">
              {accounts.detail.prices.title}
            </Card.Title>
            <Card.Description>
              {accounts.detail.prices.description}
            </Card.Description>
          </div>
          <Button
            variant="outline"
            size="sm"
            onPress={() => setOfferOpen(true)}
          >
            {accounts.detail.prices.offerAction}
          </Button>
        </Card.Header>
        {prices.ok ? (
          <PricesTable
            data={prices.data}
            query={priceQuery}
            mode={a.offer.mode}
            onAction={(row, action, opener) =>
              afterMenusClose(() => setRowAct({ row, action, opener }))
            }
          />
        ) : (
          <CardProblem problem={prices.problem} />
        )}
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card role="region" aria-labelledby="account-company">
            <Card.Header className="flex-row flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Card.Title id="account-company">
                  {accounts.detail.company.title}
                </Card.Title>
                <Card.Description>
                  {accounts.detail.company.description}
                </Card.Description>
              </div>
              <Button
                variant="outline"
                size="sm"
                onPress={() => setCompanyOpen(true)}
              >
                {accounts.detail.company.edit}
              </Button>
            </Card.Header>
            <Card.Content>
              <DetailList
                items={[
                  {
                    label: accounts.fields.companyName,
                    value: <Wrap>{a.company.name}</Wrap>,
                  },
                  {
                    label: accounts.fields.bizNo,
                    value: (
                      <span>
                        <span className="tabular-nums">
                          {formatBizNo(a.company.bizNo)}
                        </span>
                        <span className="block text-xs text-muted">
                          {accounts.detail.company.bizNoFixed}
                        </span>
                      </span>
                    ),
                  },
                  {
                    label: accounts.fields.ceo,
                    value: <Wrap>{a.company.ceo}</Wrap>,
                  },
                  {
                    label: accounts.fields.address,
                    value: <Wrap>{a.company.address}</Wrap>,
                  },
                  {
                    label: accounts.fields.companyPhone,
                    value: (
                      <span className="tabular-nums">{a.company.phone}</span>
                    ),
                  },
                  {
                    label: accounts.fields.manager,
                    value: <Wrap>{a.manager.name}</Wrap>,
                  },
                  {
                    label: accounts.fields.mobile,
                    value: (
                      <span className="tabular-nums">{a.manager.phone}</span>
                    ),
                  },
                  {
                    label: accounts.fields.email,
                    value: <Wrap>{a.manager.email}</Wrap>,
                  },
                  {
                    label: accounts.fields.loginId,
                    value: <Wrap>{a.email}</Wrap>,
                  },
                  {
                    label: accounts.fields.bizCert,
                    value: bizCertValue,
                  },
                ]}
              />
            </Card.Content>
          </Card>
          <Card role="region" aria-labelledby="account-tax">
            <Card.Header>
              <Card.Title id="account-tax">
                {accounts.detail.tax.title}
              </Card.Title>
              <Card.Description>
                {accounts.detail.tax.description}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              {a.taxInfo ? (
                <DetailList
                  items={[
                    {
                      label: accounts.fields.companyName,
                      value: <Wrap>{a.taxInfo.companyName}</Wrap>,
                    },
                    {
                      label: accounts.fields.bizNo,
                      value: (
                        <span className="tabular-nums">
                          {formatBizNo(a.taxInfo.bizNo)}
                        </span>
                      ),
                    },
                    {
                      label: accounts.fields.ceo,
                      value: <Wrap>{a.taxInfo.ceo}</Wrap>,
                    },
                    {
                      label: accounts.detail.tax.businessType,
                      value: <Wrap>{a.taxInfo.businessType}</Wrap>,
                    },
                    {
                      label: accounts.detail.tax.businessItem,
                      value: <Wrap>{a.taxInfo.businessItem}</Wrap>,
                    },
                    {
                      label: accounts.detail.tax.email,
                      value: <Wrap>{a.taxInfo.email}</Wrap>,
                    },
                  ]}
                />
              ) : (
                <p className="text-sm text-muted">
                  {accounts.detail.tax.empty}
                </p>
              )}
            </Card.Content>
          </Card>
        </div>
        <AsidePanel label={accounts.detail.aside.label}>
          <SummaryCard
            title={accounts.detail.aside.title}
            items={[
              {
                label: accounts.fields.grade,
                value: (
                  <span>
                    {a.gradeName}
                    <span className="block text-xs text-muted">
                      {permText(g0)}
                    </span>
                  </span>
                ),
              },
              {
                label: accounts.fields.discountRate,
                value: (
                  <span className="tabular-nums">
                    {formatRate(a.discountRate)}
                  </span>
                ),
              },
              {
                label: accounts.detail.aside.contractPrice,
                value: (
                  <span className="tabular-nums">
                    {accounts.detail.aside.contractCount(a.contractPriceCount)}
                  </span>
                ),
              },
              {
                label: accounts.fields.offer,
                value: (
                  <span className="tabular-nums">
                    {accounts.detail.aside.offered(
                      offerText(a.offer),
                      a.offeredCount,
                      a.productCount
                    )}
                    {/* 전체 상품 수는 판매 중지까지 센다(W8 R26 — 값 뜻은 백엔드와 함께 정함 · 지금은 글로 알림) */}
                    <span className="text-muted">
                      {accounts.detail.aside.withDiscontinued}
                    </span>
                  </span>
                ),
              },
            ]}
          />
          <Card role="region" aria-labelledby="account-orders">
            <Card.Header className="flex-row flex-wrap items-baseline justify-between gap-2">
              <Card.Title id="account-orders">
                {accounts.detail.orders.title}
              </Card.Title>
              {/* 이 거래처의 주문 목록(1.10.0 · 13-③ — 주문 목록 거래처 필터) */}
              <Link
                prefetch={false}
                href={`/orders?accountId=${encodeURIComponent(a.id)}`}
                className="text-sm font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:shadow-[0_0_0_2px_var(--focus)]"
              >
                {accounts.detail.orders.all}
                <NavPending />
              </Link>
            </Card.Header>
            <Card.Content>
              {a.recentOrders.length ? (
                <ul className="flex flex-col gap-2 text-sm">
                  {a.recentOrders.map((o) => (
                    <li
                      key={o.id}
                      className="flex flex-wrap items-baseline gap-x-2"
                    >
                      <Link
                        prefetch={false}
                        href={`/orders/${o.id}`}
                        className="font-medium text-link tabular-nums underline-offset-4 outline-none hover:underline focus-visible:shadow-[0_0_0_2px_var(--focus)]"
                      >
                        {o.number}
                        <NavPending />
                      </Link>
                      <span className="text-muted">
                        {ORDER_STATUS_LABEL[o.status]}
                      </span>
                      <span className="ms-auto tabular-nums">
                        {formatWon(o.total)}
                      </span>
                      <span className="w-full text-xs text-muted tabular-nums">
                        {formatDate(o.placedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  {accounts.detail.orders.empty}
                </p>
              )}
            </Card.Content>
          </Card>
        </AsidePanel>
      </div>

      {rowAct && (
        <ProductPriceDialog
          key={`${rowAct.row.productId}:${rowAct.action}`}
          account={a}
          row={rowAct.row}
          action={rowAct.action}
          review={review}
          onClose={() => {
            const back = rowAct.opener
            setRowAct(null)
            refocusAfterDialog(back)
          }}
        />
      )}
      {statusOpen &&
        (suspended ? (
          <ResumeDialog
            account={a}
            review={review}
            onClose={() => setStatusOpen(false)}
          />
        ) : (
          <SuspendDialog
            account={a}
            review={review}
            onClose={() => setStatusOpen(false)}
          />
        ))}
      {bizCertOpen && (
        <BizCertDialog
          account={a}
          review={review}
          onClose={() => setBizCertOpen(false)}
        />
      )}
      {companyOpen && (
        <CompanyDialog
          account={a}
          review={review}
          onClose={() => setCompanyOpen(false)}
        />
      )}
      {offerOpen && (
        <OfferDialog
          account={a}
          categories={categories}
          review={review}
          onClose={() => setOfferOpen(false)}
        />
      )}
      {open && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => !o && setOpen(false)}
          title={accounts.detail.pricing.title(a.companyName)}
          body={
            <div className="flex flex-col gap-3">
              <SelectInput
                id="account-grade"
                label={accounts.fields.grade}
                value={grade}
                onChange={(v) => {
                  setGrade(v)
                  setErrors({})
                }}
                options={grades.map((x) => ({ id: x.id, label: x.name }))}
                placeholder={accounts.detail.pricing.gradePlaceholder}
                help={
                  g1
                    ? accounts.detail.pricing.gradeHelp(permText(g1))
                    : undefined
                }
                error={errors.grade}
              />
              <TextInput
                id="account-rate"
                label={accounts.detail.pricing.rateLabel}
                value={rate}
                onChange={(v) => {
                  setRate(v)
                  setErrors({})
                }}
                help={accounts.detail.pricing.rateHelp}
                error={errors.rate}
              />
              {refusal ? (
                <PricingRefusal
                  p={refusal}
                  onReload={() => {
                    setOpen(false)
                    router.refresh()
                  }}
                />
              ) : (
                <div className="flex flex-col gap-1">
                  {changes.length > 0 && (
                    <ul className="list-disc ps-5">
                      {changes.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  )}
                  <p className="font-medium">{accounts.keep}</p>
                </div>
              )}
            </div>
          }
          action={accounts.detail.pricing.action}
          tone="primary"
          onConfirm={save}
        />
      )}
    </div>
  )
}
