"use client"

// 배너 · 기획전(브라우저 쪽) — 표(자리 · 배너 · 링크 · 노출 · 행동) + 머리 「배너 더하기」.
//  - 더하기 · 고치기: 창 하나(제목 · 부제 · 링크 · 노출) — 링크는 같은 사이트 주소만(/로 시작 — 기획전 = 상품 목록 주소 · A33)
//  - 노출 켜고 끄기 · 자리: 행 메뉴 — 바로 저장(되돌리기는 반대 한 번 · 결과가 표에 바로) · 지우기는 확인 창(MA16)
//  - 거래처 홈은 노출 배너 앞 3개(HOME_BANNER_MAX)만 그린다 — 노출이 그만큼이면 더 켜지 못하게(행 메뉴 · 창 모두 끔 + 이유) · 「보이는 배너」 수는 홈과 같게(W7 D03)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Card } from "@heroui/react"
import { Eye, EyeOff, Images, Plus } from "lucide-react"

import { BTN_H } from "@/components/kit/button-link"
import {
  afterMenusClose,
  ConfirmDanger,
  refocusAfterDialog,
} from "@/components/kit/confirm"
import {
  DataTable,
  EmptyBlock,
  RowMenu,
  type Column,
  type RowMenuItem,
} from "@/components/kit/data-table"
import { ChecksInput, TextInput } from "@/components/kit/form-fields"
import { PageHead } from "@/components/kit/page-head"
import { StatusBadge } from "@/components/kit/status-badge"
import { toast } from "@/components/kit/toaster"
import {
  createBanner,
  deleteBanner,
  newIdempotencyKey,
  updateBanner,
} from "@/lib/api/client"
import type { AdminBanner, BannerPatch, Problem } from "@/lib/api/types"
import { eul, HOME_BANNER_MAX, isSiteHref, TEXT_LIMITS } from "@/lib/b2b"
import { banners as C } from "@/lib/copy/banners"

const DESCRIPTION = C.description(HOME_BANNER_MAX)
const TONES = {
  [C.status.visible]: { color: "success" as const, icon: Eye },
  [C.status.hidden]: { color: "default" as const, icon: EyeOff },
}
type Row = AdminBanner & { position: number }
type Act =
  | { kind: "new" }
  | { kind: "edit" | "delete"; banner: Row; opener: HTMLElement | null }

export function BannersView({
  banners,
  loading = false,
}: {
  banners: AdminBanner[]
  loading?: boolean
}) {
  const router = useRouter()
  const [act, setAct] = useState<Act | null>(null)
  const rows: Row[] = banners.map((b, i) => ({ ...b, position: i + 1 }))
  const visibleCount = banners.filter((b) => b.visible).length
  /** 거래처 홈에 실제로 보이는 수 — 노출이 더 많아도 앞 HOME_BANNER_MAX개 */
  const shown = Math.min(visibleCount, HOME_BANNER_MAX)
  const full = visibleCount >= HOME_BANNER_MAX
  const over = visibleCount - HOME_BANNER_MAX
  const close = () => {
    // 머리 단추로 연 창은 react-aria가 그 단추로 초점을 돌려준다 — 행 메뉴로 연 창만
    const fromMenu = act && act.kind !== "new" ? act : null
    setAct(null)
    if (fromMenu) refocusAfterDialog(fromMenu.opener)
  }
  /** 바로 저장하는 행 행동(노출 · 자리) — 결과는 표에 바로 · 초점은 그 행 메뉴로 */
  const patch = async (
    b: Row,
    body: BannerPatch,
    done: string,
    opener: HTMLElement | null
  ) => {
    const r = await updateBanner(b.id, body, newIdempotencyKey())
    if (!r.ok) {
      // 422는 칸 이유를 그대로(노출 상한 — 다른 창에서 먼저 켰을 때 · W7 D03)
      const why =
        r.problem.status === 422 ? r.problem.errors?.[0]?.message : undefined
      toast.error(why ?? `${r.problem.title} — ${r.problem.detail ?? ""}`)
      return
    }
    toast.success(done)
    router.refresh()
    requestAnimationFrame(() => opener?.focus())
  }

  const columns: Column<Row>[] = [
    {
      id: "position",
      label: C.columns.position,
      numeric: true,
      className: "w-16",
      cell: (b) => b.position,
    },
    {
      id: "title",
      label: C.columns.title,
      rowHeader: true,
      cell: (b) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium [overflow-wrap:anywhere]">
            {b.title}
          </span>
          {b.sub && (
            <span className="text-xs [overflow-wrap:anywhere] text-muted">
              {b.sub}
            </span>
          )}
        </span>
      ),
    },
    {
      id: "href",
      label: C.columns.href,
      cell: (b) => (
        <code className="text-xs break-all text-muted">{b.href}</code>
      ),
    },
    {
      id: "visible",
      label: C.columns.visible,
      cell: (b) => (
        <StatusBadge
          status={b.visible ? C.status.visible : C.status.hidden}
          map={TONES}
        />
      ),
    },
    {
      id: "actions",
      label: C.columns.actions,
      cell: (b) => {
        const items: RowMenuItem[] = [
          { id: "edit", label: C.menu.edit },
          b.visible
            ? { id: "toggle", label: C.menu.hide }
            : full
              ? {
                  id: "toggle",
                  label: C.menu.showFull(HOME_BANNER_MAX),
                  disabled: true,
                }
              : { id: "toggle", label: C.menu.show },
        ]
        if (b.position > 1) items.push({ id: "up", label: C.menu.up })
        if (b.position < rows.length)
          items.push({ id: "down", label: C.menu.down })
        items.push({ id: "delete", label: C.menu.delete, danger: true })
        return (
          <RowMenu
            label={C.menu.label(b.title)}
            items={items}
            onAction={(id, opener) =>
              afterMenusClose(() => {
                if (id === "toggle")
                  void patch(
                    b,
                    { visible: !b.visible },
                    (b.visible ? C.toast.hidden : C.toast.shown)(
                      eul(`『${b.title}』`)
                    ),
                    opener
                  )
                else if (id === "up" || id === "down") {
                  const to = b.position + (id === "up" ? -1 : 1)
                  void patch(
                    b,
                    { position: to },
                    C.toast.moved(eul(`『${b.title}』`), to),
                    opener
                  )
                } else
                  setAct({ kind: id as "edit" | "delete", banner: b, opener })
              })
            }
          />
        )
      },
    },
  ]

  return (
    <>
      <PageHead
        title={C.title}
        description={DESCRIPTION}
        actions={
          <Button className={BTN_H} onPress={() => setAct({ kind: "new" })}>
            <Plus aria-hidden />
            {C.add}
          </Button>
        }
      />
      <Card role="region" aria-label={C.region} className="gap-4">
        {!loading && (
          <p className="text-sm text-muted">
            {C.summary.lead}{" "}
            <strong className="font-semibold text-foreground tabular-nums">
              {C.summary.count(shown)}
            </strong>
            {shown === 0 ? C.summary.none : C.summary.some(HOME_BANNER_MAX)}
          </p>
        )}
        {!loading && full && (
          <p className="text-sm text-muted">
            {C.summary.fullLead(HOME_BANNER_MAX)}{" "}
            {over > 0 ? C.summary.over(visibleCount, over) : C.summary.full}
          </p>
        )}
        <div className="min-w-0">
          <DataTable
            label={C.table}
            columns={columns}
            rows={rows}
            loading={loading}
            empty={<EmptyBlock icon={Images} {...C.empty} />}
          />
        </div>
      </Card>
      {act?.kind === "delete" ? (
        <DeleteDialog banner={act.banner} onClose={close} />
      ) : act ? (
        <BannerDialog
          key={act.kind === "edit" ? act.banner.id : "new"}
          banner={act.kind === "edit" ? act.banner : null}
          canShow={(act.kind === "edit" && act.banner.visible) || !full}
          onClose={close}
        />
      ) : null}
    </>
  )
}

function BannerDialog({
  banner,
  canShow,
  onClose,
}: {
  banner: Row | null
  /** 노출을 켤 수 있는가 — 이미 노출 중이거나 노출이 HOME_BANNER_MAX개보다 적을 때 */
  canShow: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState(banner?.title ?? "")
  const [sub, setSub] = useState(banner?.sub ?? "")
  const [href, setHref] = useState(banner?.href ?? "/products")
  const [visible, setVisible] = useState(banner?.visible ?? canShow)
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [refusal, setRefusal] = useState<Problem | null>(null)

  const save = async () => {
    setRefusal(null)
    const e: Record<string, string> = {}
    const [tMin, tMax] = TEXT_LIMITS.bannerTitle
    const t = title.trim()
    if (t.length < tMin) e.title = C.dialog.errors.titleMin(tMin)
    else if (t.length > tMax) e.title = C.dialog.errors.titleMax(tMax)
    if (sub.trim().length > TEXT_LIMITS.bannerSub[1])
      e.sub = C.dialog.errors.subMax(TEXT_LIMITS.bannerSub[1])
    const h = href.trim()
    if (!isSiteHref(h) || h.length > TEXT_LIMITS.bannerHref[1])
      e.href = C.dialog.errors.href
    const body = { title: t, sub: sub.trim() || null, href: h, visible }
    if (
      !Object.keys(e).length &&
      banner &&
      body.title === banner.title &&
      body.sub === banner.sub &&
      body.href === banner.href &&
      body.visible === banner.visible
    )
      e.title = C.dialog.errors.unchanged
    if (Object.keys(e).length) {
      setErrors(e)
      throw new Error("VALIDATION")
    }
    const r = banner
      ? await updateBanner(banner.id, body, newIdempotencyKey())
      : await createBanner(body, newIdempotencyKey())
    if (!r.ok) {
      const fe = r.problem.status === 422 ? r.problem.errors : undefined
      if (fe?.length)
        setErrors(Object.fromEntries(fe.map((x) => [x.field, x.message])))
      else setRefusal(r.problem)
      throw new Error(r.problem.code)
    }
    toast.success(
      banner
        ? C.toast.updated(eul(`『${t}』`))
        : C.toast.created(eul(`『${t}』`))
    )
    router.refresh()
  }
  const clear = (k: string) => setErrors((x) => ({ ...x, [k]: undefined }))

  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={
        banner
          ? C.dialog.editTitle(eul(`『${banner.title}』`))
          : C.dialog.newTitle
      }
      body={
        <div className="flex flex-col gap-3">
          <TextInput
            id="banner-title"
            label={C.dialog.fields.title}
            value={title}
            onChange={(v) => {
              setTitle(v)
              clear("title")
            }}
            help={C.dialog.help.max(TEXT_LIMITS.bannerTitle[1])}
            error={errors.title}
            autoFocus
          />
          <TextInput
            id="banner-sub"
            label={C.dialog.fields.sub}
            optional
            value={sub}
            onChange={(v) => {
              setSub(v)
              clear("sub")
            }}
            help={C.dialog.help.max(TEXT_LIMITS.bannerSub[1])}
            error={errors.sub}
          />
          <TextInput
            id="banner-href"
            label={C.dialog.fields.href}
            value={href}
            onChange={(v) => {
              setHref(v)
              clear("href")
            }}
            help={C.dialog.help.href}
            error={errors.href}
          />
          <ChecksInput
            id="banner-visible"
            label={C.dialog.fields.visible}
            value={visible ? ["visible"] : []}
            onChange={(v) => {
              setVisible(v.includes("visible"))
              clear("visible")
            }}
            error={errors.visible}
            options={[
              {
                id: "visible",
                label: C.dialog.fields.visibleOption,
                help: canShow
                  ? C.dialog.help.visible
                  : C.dialog.help.visibleFull(HOME_BANNER_MAX),
                disabled: !canShow,
              },
            ]}
          />
          {refusal && (
            <p role="alert" className="text-danger">
              <strong className="font-semibold">{refusal.title}</strong> —{" "}
              {refusal.detail}
            </p>
          )}
        </div>
      }
      action={banner ? C.dialog.save : C.dialog.add}
      tone="primary"
      onConfirm={save}
    />
  )
}

function DeleteDialog({
  banner,
  onClose,
}: {
  banner: Row
  onClose: () => void
}) {
  const router = useRouter()
  const [refusal, setRefusal] = useState<Problem | null>(null)
  return (
    <ConfirmDanger
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={C.del.title(eul(`『${banner.title}』`))}
      body={
        refusal ? (
          <p role="alert" className="text-danger">
            <strong className="font-semibold">{refusal.title}</strong> —{" "}
            {refusal.detail}
          </p>
        ) : (
          C.del.body
        )
      }
      action={C.del.action}
      onConfirm={async () => {
        const r = await deleteBanner(banner.id, newIdempotencyKey())
        if (!r.ok) {
          setRefusal(r.problem)
          throw new Error(r.problem.code)
        }
        toast.success(C.toast.deleted(eul(`『${banner.title}』`)))
        router.refresh()
      }}
    />
  )
}
