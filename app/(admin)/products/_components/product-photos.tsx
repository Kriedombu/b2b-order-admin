"use client"

// 상품 사진 구역(1.4.0 — 백엔드 레포 docs/이미지-설계안.md §2-5) — 상품 상세의 「사진」 카드 하나. 대표(cover — 카드 · 장바구니 · 견적함 줄)는 순서와 따로(1.5.0)
//  - 대표: 첫 사진은 저절로 대표(서버) · 「대표로」는 대표만 바꾸고 순서는 그대로 · 대표인 줄에는 「대표로」가 없다 · 앞으로 · 뒤로는 순서만(대표 표시는 그 사진을 따라감)
//    대표를 빼면 남은 것의 첫째가 대표(서버는 고르지 않고 검사만 — 화면이 cover로 보낸다 · 확인 창에 그 사실 한 줄) · 대표를 바꾸기하면 새 사진이 대표(서버)
//  - 올리기: 「사진 올리기」(여러 장 고르면 한 장씩 차례로) → 형식(JPG · PNG · WebP) 확인 → 브라우저가 긴 변 400 · 1200 JPEG로 줄임(lib/photo.ts) → 올림(끝 자리에 붙음).
//    HEIC 등은 「JPG · PNG로 올려 주세요」. 남은 자리보다 많이 고르면 넘친 파일은 올리지 않고 이유를 보인다. 5장이면 단추를 막고 이유를 보인다
//  - 순서 · 대표 · 바꾸기 · 빼기: 줄마다 진짜 단추 — 누를 때마다 저장(배너 · FAQ 관례 — 「저장 안 한 변경」이 없다). 접근 이름에 순번(「사진 3 앞으로」).
//    옮긴 뒤 초점은 같은 사진의 같은 단추를 따라가고(그 단추가 없어지면 옆 단추) · role="status"로 「사진 3을 2번째로 옮김」.
//    빼기는 확인 창(뺀 사진은 다시 붙일 수 없다 — 기준 ④). 바꾸기 = replace를 실은 올리기 한 번(새 사진이 그 자리 · 옛 사진은 빠짐 · 5장이어도 됨 · 실패하면 옛 사진 그대로 — W2 판정 G8)
//  - 한 번에 하나: 보내는 동안 누른 것은 받지 않는다(두 번 눌러도 한 번 — 고치기는 Idempotency-Key가 없고 base · baseCover 비교라 두 번째는 409가 된다)
//  - 실패: 올리기는 그 줄에 이유 + 「다시」(IMAGE_INVALID — 너무 큼 · JPEG 아님은 「다시」 없음) · 고치기 · 바꾸기의 409 IMAGES_CHANGED(다른 관리자가 목록이나 대표만 바꿔도)와
//    올리기의 409 IMAGE_LIMIT(다른 관리자가 먼저 5장을 채움)은 구역 알림 + 「다시 불러오기」 · 그 밖은 구역 안 알림
//  - 끊김(status 0) · 5xx(503 STORAGE_UNAVAILABLE 밖 — 커밋 뒤에도 날 수 있다)는 서버에 이미 붙었거나 바뀌었을 수 있다 — 다시 받은(refresh) 뒤
//    올리기 · 바꾸기는 붙은 줄을 걷고 나머지에만 「다시」(두 장 막음) · 고치기는 서버 목록으로 맞춘다(다음 조작이 자기 변경에 409이지 않게 — 이미지 새 검토 IR-24)
//    오프라인이면 온라인이 된 뒤에 다시 받는다(그동안 그 줄에는 이유만 — 「다시」 없음)
//  - 올리는 중에 떠나면 묻는다(beforeunload) — 그 밖에는 저장할 것이 남지 않는다
//  - <img>를 쓴다(next/image 최적화 없음 — 크기는 이미 둘 · 사용자 웹 components/product/product-photo.tsx와 같은 까닭) · 못 불러오면 자리표시(깨진 그림을 보이지 않는다)
/* eslint-disable @next/next/no-img-element */
import { BusyMark } from "@/components/kit/busy-mark"
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import { Alert, Button, Card, Chip } from "@heroui/react"
import {
  ArrowDown,
  ArrowUp,
  ImageOff,
  ImagePlus,
  LoaderCircle,
  Replace,
  Star,
  Trash2,
  TriangleAlert,
} from "lucide-react"

import { ConfirmDanger, refocusAfterDialog } from "@/components/kit/confirm"
import { arrangeProductImages, uploadProductImage } from "@/lib/api/client"
import type { AdminProductImages, ProductImage } from "@/lib/api/types"
import { eul, IMAGE_ACCEPT, IMAGE_LIMIT, IMAGE_SIZES, josa } from "@/lib/b2b"
import { b2b } from "@/lib/copy/b2b"
import { products } from "@/lib/copy/products"
import { isAcceptedPhoto, toJpegPair, type PhotoPair } from "@/lib/photo"

type Action = "up" | "down" | "first" | "replace" | "remove"
type Shown = { title: string; detail: string }
/** 올리는 줄(아직 붙지 않은 사진) */
type Pending = {
  id: string
  file: File
  state: "uploading" | "failed"
  problem?: Shown
  /** 「다시」를 보일까 — 형식이 틀린 파일 · 넘친 파일은 다시 해도 같다 */
  retry: boolean
  /** 바꾸기면 바꿀 사진의 키 */
  replace?: string
  pair?: PhotoPair
  /** 끊김 · 5xx(503 밖) — 서버에는 붙었을 수 있어 다시 받은 뒤에야 「다시」를 보인다(이미지 새 검토 IR-24) */
  checking?: boolean
}

const NOT_PHOTO: Shown = products.photos.notPhoto
const UNREADABLE: Shown = products.photos.unreadable
/** 끊김(status 0) · 5xx(503 STORAGE_UNAVAILABLE 밖) — 서버에서는 이미 일어났을 수 있다 */
const unsure = (status: number) =>
  status === 0 || (status >= 500 && status !== 503)
const FULL_REASON = products.photos.fullReason(IMAGE_LIMIT)
const BTN = "h-8 gap-1 px-2.5 text-[13px]"
const MOVES = {
  up: { label: products.photos.moves.up, Icon: ArrowUp },
  down: { label: products.photos.moves.down, Icon: ArrowDown },
  first: { label: products.photos.moves.first, Icon: Star },
} as const

export function ProductPhotos({
  productId,
  productName,
  images,
  cover: coverProp,
  review,
}: {
  productId: string
  productName: string
  images: ProductImage[]
  cover: string | null
  review: string | null
}) {
  const router = useRouter()
  const hid = useId()
  const [list, setList] = useState(images)
  const [cover, setCover] = useState(coverProp)
  const [seen, setSeen] = useState(images)
  // 서버가 새 목록을 주면(다시 불러오기 · 다른 구역 저장 뒤 refresh · 이 카드의 성공 뒤 refresh) 그것으로 — 렌더 중 맞추기(React 문서 「props가 바뀔 때 상태 맞추기」).
  // 키가 같으면 줄은 그대로 남아 초점 · 올리는 중 · 실패 줄 · status는 흔들리지 않는다
  if (images !== seen) {
    setSeen(images)
    setList(images)
    setCover(coverProp)
  }
  // 성공 뒤 refresh — 뒤로 · 앞으로는 Next 클라이언트 캐시의 페이로드를 다시 쓴다(설정으로 바뀌지 않음). 다른 구역(product-detail)처럼 이 쪽의 캐시를
  // 새로 받게 해 바뀐 사진으로 돌아온다. 다음 작업은 막지 않는다 — refresh가 겹쳐도 React가 한 전환으로 묶어 마지막 페이로드만 그린다(W1-4 실측: 첫 응답을 붙잡은 채
  // 다음 작업 → 놓아줌 → 화면은 새 순서 그대로)
  const [syncing, startSync] = useTransition()
  const sync = () => startSync(() => router.refresh())
  /** 끊김 · 5xx 뒤 다시 받기 — 이 화면이 아는 목록(묶음 끝)과 다시 받은 서버 목록을 견주어 붙은 줄을 걷는다 */
  const checkAfter = useRef<string[] | null>(null)
  // 오프라인이면 온라인이 된 뒤에 다시 받는다 — 오프라인에서 refresh는 받기에 실패해 Next가 문서 이동으로 넘어가 브라우저 오류 쪽이 된다(실측 chrome-error://)
  const waitOnline = useRef(false)
  const resync = () => {
    if (navigator.onLine) sync()
    else waitOnline.current = true
  }
  useEffect(() => {
    const h = () => {
      if (!waitOnline.current) return
      waitOnline.current = false
      startSync(() => router.refresh())
    }
    window.addEventListener("online", h)
    return () => window.removeEventListener("online", h)
  }, [router])
  // 차례로 도는 올리기 · 바꾸기가 가장 새 목록 · 대표를 base · baseCover로 쓰게(상태는 다음 렌더에야 바뀐다)
  const listRef = useRef(list)
  const coverRef = useRef(cover)
  useEffect(() => {
    listRef.current = list
    coverRef.current = cover
  }, [list, cover])
  const apply = (next: AdminProductImages) => {
    listRef.current = next.images
    coverRef.current = next.cover
    setList(next.images)
    setCover(next.cover)
  }
  const [pending, setPending] = useState<Pending[]>([])
  const pendingRef = useRef(pending)
  useEffect(() => {
    pendingRef.current = pending
  }, [pending])
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [status, setStatus] = useState("")
  const [problem, setProblem] = useState<Shown | null>(null)
  const [conflict, setConflict] = useState<Shown | null>(null)
  const [removing, setRemoving] = useState<{
    key: string
    opener: HTMLElement | null
  } | null>(null)
  const [reloading, startReload] = useTransition()
  const fileInput = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const replaceKey = useRef<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const uploadBtn = useRef<HTMLButtonElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement | null>())
  const afterDialog = useRef<{ key: string; action: Action } | null>(null)

  const full = list.length >= IMAGE_LIMIT
  const uploading = pending.some((p) => p.state === "uploading")

  // 올리는 중에 떠나면 묻는다(붙지 않은 사진은 버려진다 — 백엔드는 선행 큐 줄로 정리)
  useEffect(() => {
    if (!uploading) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [uploading])

  // 다시 불러오기가 끝나면 알림을 걷고 초점을 구역 제목으로
  const wasReloading = useRef(false)
  useEffect(() => {
    if (wasReloading.current && !reloading) {
      setConflict(null)
      setStatus(products.photos.reloaded)
      titleRef.current?.focus()
    }
    wasReloading.current = reloading
  }, [reloading])

  // 끊김 · 5xx 뒤 다시 받기가 끝나면 — 아는 목록에 없는 새 키 수만큼 올리기 줄을 · 바꿀 키가 빠졌으면 바꾸기 줄을 걷고 나머지는 「다시」
  const wasSyncing = useRef(false)
  useEffect(() => {
    if (wasSyncing.current && !syncing && checkAfter.current) {
      const known = checkAfter.current
      checkAfter.current = null
      // 앞 효과(listRef)가 같은 커밋에서 먼저 돈다 — 다시 받은 서버 목록
      const keys = listRef.current.map((i) => i.key)
      let fresh = keys.filter((k) => !known.includes(k)).length
      const gone = new Set(
        pendingRef.current
          .filter((x) =>
            x.checking && x.replace
              ? !keys.includes(x.replace)
              : x.checking && fresh-- > 0
          )
          .map((x) => x.id)
      )
      setPending((all) =>
        all.flatMap((x) =>
          gone.has(x.id) ? [] : x.checking ? [{ ...x, checking: false }] : [x]
        )
      )
      const landed = gone.size
      if (landed) setStatus(products.photos.landed(landed, keys.length))
    }
    wasSyncing.current = syncing
  }, [syncing])

  const ref =
    (key: string, action: Action) => (el: HTMLButtonElement | null) => {
      buttons.current.set(`${key}:${action}`, el)
    }
  /** 같은 사진의 같은 단추 → 없으면 옆 단추(앞으로 ↔ 뒤로 → 바꾸기) */
  const focusLater = (key: string, action: Action) =>
    requestAnimationFrame(() => {
      const order: Action[] =
        action === "up" || action === "first"
          ? [action, "down", "up", "replace"]
          : [action, "up", "down", "replace"]
      for (const a of order) {
        const el = buttons.current.get(`${key}:${a}`)
        if (el?.isConnected) return el.focus()
      }
      titleRef.current?.focus()
    })

  const begin = () => {
    if (busyRef.current) {
      setStatus(products.photos.busy)
      return false
    }
    busyRef.current = true
    setBusy(true)
    return true
  }
  const end = () => {
    busyRef.current = false
    setBusy(false)
  }

  /** 최종 목록 · 대표 보내기 — base · baseCover는 지금 들고 있는 목록 · 대표 */
  const arrange = async (keys: string[], next: string | null) => {
    const base = listRef.current.map((i) => i.key)
    const r = await arrangeProductImages(
      productId,
      { base, baseCover: coverRef.current, keys, cover: next },
      review
    )
    if (r.ok) {
      apply(r.data)
      setProblem(null)
      sync()
      return true
    }
    if (r.status === 409 && r.problem.code === "IMAGES_CHANGED")
      setConflict({ title: r.problem.title, detail: r.problem.detail ?? "" })
    else setProblem({ title: r.problem.title, detail: r.problem.detail ?? "" })
    // 커밋 뒤 끊겼을 수 있다 — 서버 목록으로 맞춘다(들고 있는 base가 옛 것이면 다음 조작이 자기 변경에 409)
    if (unsure(r.status)) resync()
    return false
  }

  /** 앞으로 · 뒤로 — 순서만(대표 그대로) */
  const move = async (index: number, to: number, action: Action) => {
    if (!begin()) return
    const keys = list.map((i) => i.key)
    const [key] = keys.splice(index, 1)
    keys.splice(to, 0, key)
    const done = await arrange(keys, cover)
    end()
    if (!done) return
    setStatus(
      products.photos.moved(eul(products.photos.image(index + 1)), to + 1)
    )
    focusLater(key, action)
  }

  /** 대표로 — 대표만(순서 그대로) */
  const makeCover = async (index: number) => {
    if (!begin()) return
    const keys = list.map((i) => i.key)
    const done = await arrange(keys, keys[index])
    end()
    if (!done) return
    setStatus(products.photos.coverSet(eul(products.photos.image(index + 1))))
    focusLater(keys[index], "first")
  }

  /** 빼면 대표가 어디로 가나 — 대표를 빼면 남은 것의 첫째(사진이 남지 않으면 null) */
  const coverAfterRemove = (key: string) => {
    const keys = list.map((i) => i.key).filter((k) => k !== key)
    return key === cover ? (keys[0] ?? null) : cover
  }

  const remove = async (key: string) => {
    if (!begin()) return
    const index = list.findIndex((i) => i.key === key)
    const keys = list.map((i) => i.key).filter((k) => k !== key)
    const nextCover = coverAfterRemove(key)
    const done = await arrange(keys, nextCover)
    end()
    if (!done) return
    setStatus(
      products.photos.removed(
        eul(products.photos.image(index + 1)),
        keys.length
      ) +
        (key === cover && nextCover
          ? products.photos.coverNow(keys.indexOf(nextCover) + 1)
          : "")
    )
    const next = keys[Math.min(index, keys.length - 1)]
    afterDialog.current = next ? { key: next, action: "remove" } : null
  }

  /** 한 장 올리기 — 줄이기 · 올리기. 성공이면 새 목록, 끊김 · 5xx면 "unsure"(다시 받은 뒤 정함), 아니면 그 줄에 이유 */
  const uploadOne = async (
    p: Pending
  ): Promise<ProductImage[] | "unsure" | null> => {
    const fail = (problem: Shown, retry: boolean, checking = false) => {
      setPending((all) =>
        all.map((x) =>
          x.id === p.id
            ? { ...x, state: "failed", problem, retry, checking }
            : x
        )
      )
      return null
    }
    setPending((all) =>
      all.map((x) =>
        x.id === p.id
          ? { ...x, state: "uploading", problem: undefined, checking: false }
          : x
      )
    )
    const pair = p.pair ?? (await toJpegPair(p.file))
    if (!pair) return fail(UNREADABLE, false)
    p.pair = pair
    const r = await uploadProductImage(
      productId,
      pair.small,
      pair.large,
      review,
      p.replace
    )
    // 바꿀 사진이 이미 빠졌다 · 다른 관리자가 먼저 5장을 채웠다 — 줄 대신 구역 알림 + 다시 불러오기(다시 올려도 같은 409 — 이미지 새 검토 IR-23)
    if (
      !r.ok &&
      r.status === 409 &&
      (r.problem.code === "IMAGES_CHANGED" || r.problem.code === "IMAGE_LIMIT")
    ) {
      setPending((all) => all.filter((x) => x.id !== p.id))
      setConflict({ title: r.problem.title, detail: r.problem.detail ?? "" })
      return null
    }
    if (!r.ok && unsure(r.status)) {
      fail(
        { title: r.problem.title, detail: r.problem.detail ?? "" },
        true,
        true
      )
      return "unsure"
    }
    // 너무 큼 · JPEG가 아님은 같은 사진으로 다시 해도 같다 — 「다시」 없음
    if (!r.ok)
      return fail(
        { title: r.problem.title, detail: r.problem.detail ?? "" },
        !(r.status === 409 && r.problem.code === "IMAGE_INVALID")
      )
    setPending((all) => all.filter((x) => x.id !== p.id))
    apply(r.data)
    return r.data.images
  }

  /** 차례로 올린다 — refresh는 묶음 끝에 한 번(한 장이라도 붙었으면). rejected: 고를 때 거절한 수(형식 · 자리) · replace: 바꾸기면 바꿀 키 */
  const runUploads = async (
    items: Pending[],
    rejected = 0,
    replace = items[0]?.replace
  ) => {
    let added = 0
    let unsureAny = false
    for (const p of items) {
      const before = listRef.current.map((i) => i.key)
      const after = await uploadOne(p)
      if (after === "unsure") unsureAny = true
      if (!after || after === "unsure") continue
      added++
      const at = after.findIndex((i) => !before.includes(i.key))
      if (p.replace && at >= 0) {
        setStatus(products.photos.replaced(eul(products.photos.image(at + 1))))
        focusLater(after[at].key, "replace")
      } else
        setStatus(
          products.photos.uploaded(
            eul(products.photos.image(after.length)),
            after.length
          )
        )
    }
    // 못 올린 것이 있으면 묶음 끝에 status 한 줄 — 줄 상태만으로는 화면 읽기 프로그램이 알리지 않는다(WCAG 4.1.3 · 이미지 새 검토 IR-20)
    const missed = rejected + items.length - added
    if (missed) {
      const total = listRef.current.length
      setStatus(
        replace && !added
          ? products.photos.replaceFailed(
              eul(
                products.photos.image(
                  listRef.current.findIndex((i) => i.key === replace) + 1
                )
              )
            )
          : products.photos.missed(
              added ? products.photos.uploadedPart(added) : "",
              missed,
              total
            )
      )
    }
    if (unsureAny) checkAfter.current = listRef.current.map((i) => i.key)
    if (unsureAny) resync()
    else if (added) sync()
  }

  const choose = async (files: File[], replace?: string) => {
    if (!files.length || !begin()) return
    setProblem(null)
    const room = replace ? 1 : IMAGE_LIMIT - listRef.current.length
    // 자리는 받는 형식 파일만 센다 — 형식으로 거절된 파일이 자리를 먹지 않게(이미지 새 검토 IR-19)
    let taken = 0
    const items: Pending[] = files.map((file, i) => {
      const id = `${Date.now()}-${i}-${file.name}`
      if (!isAcceptedPhoto(file))
        return { id, file, state: "failed", problem: NOT_PHOTO, retry: false }
      if (taken++ >= room)
        return {
          id,
          file,
          state: "failed",
          problem: {
            title: products.photos.overLimit.title,
            detail: products.photos.overLimit.detail(IMAGE_LIMIT),
          },
          retry: false,
        }
      return { id, file, state: "uploading", retry: true, replace }
    })
    setPending((all) => [...all, ...items])
    await runUploads(
      items.filter((p) => p.state === "uploading"),
      items.filter((p) => p.state === "failed").length,
      replace
    )
    end()
  }

  const retry = async (p: Pending) => {
    if (!begin()) return
    await runUploads([p])
    end()
  }

  const startReplace = (key: string) => {
    if (busyRef.current) return void begin()
    replaceKey.current = key
    replaceInput.current?.click()
  }

  /** 빼기 확인 창 본문 — 대표를 빼고 사진이 남으면 대표가 어디로 가는지 한 줄(번호는 지금 번호) */
  const removeBody = (key: string) => {
    const next = key === cover ? coverAfterRemove(key) : null
    const n = list.findIndex((i) => i.key === next) + 1
    return (
      products.photos.removeBody +
      (next
        ? products.photos.removeCoverMoves(
            josa(products.photos.image(n), b2b.josa.euro)
          )
        : "")
    )
  }

  const accept = IMAGE_ACCEPT.join(",")
  return (
    <Card
      role="region"
      aria-labelledby={hid}
      data-photo-syncing={syncing || undefined}
    >
      <Card.Header>
        <div className="min-w-0">
          <Card.Title
            id={hid}
            ref={titleRef}
            tabIndex={-1}
            className="outline-none"
          >
            {products.photos.title}
          </Card.Title>
          <Card.Description>
            {products.photos.description(IMAGE_SIZES.large)}
          </Card.Description>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept={accept}
          multiple
          hidden
          aria-label={products.photos.pickAdd}
          data-photo-input="add"
          onChange={(e) => {
            const files = [...(e.currentTarget.files ?? [])]
            e.currentTarget.value = ""
            void choose(files)
          }}
        />
        <input
          ref={replaceInput}
          type="file"
          accept={accept}
          hidden
          aria-label={products.photos.pickReplace}
          data-photo-input="replace"
          onChange={(e) => {
            const files = [...(e.currentTarget.files ?? [])].slice(0, 1)
            e.currentTarget.value = ""
            const key = replaceKey.current
            replaceKey.current = null
            if (key) void choose(files, key)
          }}
        />
      </Card.Header>
      <Card.Content className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button
            ref={uploadBtn}
            size="sm"
            variant="secondary"
            className="gap-1.5"
            isDisabled={full}
            isPending={uploading}
            onPress={() => {
              if (!busyRef.current) fileInput.current?.click()
              else begin()
            }}
          >
            {uploading ? (
              <BusyMark on />
            ) : (
              <ImagePlus aria-hidden className="size-4" />
            )}
            {products.photos.upload}
          </Button>
          <span className="text-sm text-muted tabular-nums">
            {products.photos.count(list.length, IMAGE_LIMIT)}
          </span>
          {full && (
            <span className="text-sm" data-photo-full>
              {FULL_REASON}
            </span>
          )}
        </div>
        {/* 한 줄 자리를 늘 둔다 — 글이 떠도 아래 이미지 목록을 밀지 않게(6차 고침 18 · 전: 20px 밀림) */}
        <p role="status" className="min-h-5 text-sm text-muted">
          {status}
        </p>
        {conflict && (
          <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{conflict.title}</Alert.Title>
              <Alert.Description>{conflict.detail}</Alert.Description>
            </Alert.Content>
            <Button
              size="sm"
              variant="outline"
              isPending={reloading}
              onPress={() => startReload(() => router.refresh())}
            >
              <BusyMark on={reloading} />
              {products.photos.reload}
            </Button>
          </Alert>
        )}
        {problem && (
          <Alert status="danger" role="alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.title}</Alert.Title>
              <Alert.Description>{problem.detail}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        {list.length === 0 && pending.length === 0 ? (
          <p className="rounded-(--radius) border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
            {products.photos.empty}
          </p>
        ) : (
          <ol
            aria-label={products.photos.listLabel(productName)}
            aria-busy={busy}
            className="flex flex-col divide-y divide-border"
          >
            {list.map((img, i) => (
              <PhotoRow
                key={img.key}
                image={img}
                n={i + 1}
                alt={products.photos.alt(productName, i + 1)}
                badge={
                  img.key === cover && (
                    <Chip
                      size="sm"
                      variant="soft"
                      color="accent"
                      className="rounded-full font-semibold"
                    >
                      <Star aria-hidden className="size-3" />
                      {products.photos.cover}
                    </Chip>
                  )
                }
              >
                <MoveButton
                  action="up"
                  n={i + 1}
                  show={i > 0}
                  buttonRef={ref(img.key, "up")}
                  onPress={() => void move(i, i - 1, "up")}
                />
                <MoveButton
                  action="down"
                  n={i + 1}
                  show={i < list.length - 1}
                  buttonRef={ref(img.key, "down")}
                  onPress={() => void move(i, i + 1, "down")}
                />
                <MoveButton
                  action="first"
                  n={i + 1}
                  show={img.key !== cover}
                  buttonRef={ref(img.key, "first")}
                  onPress={() => void makeCover(i)}
                />
                <Button
                  ref={ref(img.key, "replace")}
                  size="sm"
                  variant="outline"
                  className={BTN}
                  aria-label={products.photos.replaceLabel(i + 1)}
                  onPress={() => startReplace(img.key)}
                >
                  <Replace aria-hidden className="size-3.5" />
                  {products.photos.replace}
                </Button>
                <Button
                  ref={ref(img.key, "remove")}
                  size="sm"
                  variant="ghost"
                  className={`${BTN} text-danger hover:bg-danger-soft`}
                  aria-label={products.photos.removeLabel(i + 1)}
                  onPress={(e) => {
                    if (busyRef.current) return void begin()
                    setRemoving({
                      key: img.key,
                      opener: e.target as HTMLElement,
                    })
                  }}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                  {products.photos.remove}
                </Button>
              </PhotoRow>
            ))}
            {pending.map((p) => (
              <PendingRow
                key={p.id}
                p={p}
                onRetry={() => void retry(p)}
                onDismiss={() =>
                  setPending((all) => all.filter((x) => x.id !== p.id))
                }
              />
            ))}
          </ol>
        )}
      </Card.Content>
      {removing && (
        <ConfirmDanger
          isOpen
          onOpenChange={(o) => {
            if (o) return
            const opener = removing.opener
            setRemoving(null)
            const next = afterDialog.current
            afterDialog.current = null
            refocusAfterDialog(
              next
                ? (buttons.current.get(`${next.key}:${next.action}`) ?? null)
                : opener?.isConnected
                  ? opener
                  : uploadBtn.current
            )
          }}
          title={products.photos.removeTitle(
            eul(
              products.photos.image(
                list.findIndex((i) => i.key === removing.key) + 1
              )
            )
          )}
          body={removeBody(removing.key)}
          action={products.photos.remove}
          onConfirm={() => remove(removing.key)}
        />
      )}
    </Card>
  )
}

function PhotoRow({
  image,
  n,
  alt,
  badge,
  children,
}: {
  image: ProductImage
  n: number
  alt: string
  badge: ReactNode
  children: ReactNode
}) {
  const [broken, setBroken] = useState(false)
  return (
    <li
      className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
      data-photo-key={image.key}
    >
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-(--radius) border border-border bg-surface-secondary">
        {broken ? (
          <ImageOff
            role="img"
            aria-label={products.photos.broken(alt)}
            className="size-6 text-muted"
          />
        ) : (
          <img
            src={image.small}
            alt={alt}
            width={64}
            height={64}
            loading="lazy"
            className="size-full object-contain"
            onError={() => setBroken(true)}
          />
        )}
      </div>
      <div className="flex min-w-24 flex-1 flex-col gap-1">
        <span className="text-sm font-medium tabular-nums">
          {products.photos.image(n)}
        </span>
        {badge}
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </li>
  )
}

function PendingRow({
  p,
  onRetry,
  onDismiss,
}: {
  p: Pending
  onRetry: () => void
  onDismiss: () => void
}) {
  const failed = p.state === "failed"
  return (
    <li
      className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
      data-photo-pending={p.state}
    >
      <div className="flex size-16 shrink-0 items-center justify-center rounded-(--radius) border border-dashed border-border">
        {failed ? (
          <TriangleAlert aria-hidden className="size-6 text-danger" />
        ) : (
          <LoaderCircle
            aria-hidden
            className="size-6 animate-spin text-muted motion-reduce:animate-none"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5 text-sm">
        <span className="font-medium [overflow-wrap:anywhere]">
          {failed ? products.photos.failed : products.photos.uploading} —{" "}
          {p.file.name}
        </span>
        {failed && p.problem && (
          <span className="text-danger">
            {p.problem.title} — {p.problem.detail}
          </span>
        )}
      </div>
      {failed && (
        <div className="flex flex-wrap gap-1.5">
          {p.retry && !p.checking && (
            <Button
              size="sm"
              variant="outline"
              className={BTN}
              aria-label={products.photos.retryLabel(p.file.name)}
              onPress={onRetry}
            >
              {products.photos.retry}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className={BTN}
            aria-label={products.photos.dismissLabel(p.file.name)}
            onPress={onDismiss}
          >
            {products.photos.dismiss}
          </Button>
        </div>
      )}
    </li>
  )
}

/** 순서 단추 하나 — 없는 단추(첫째의 앞으로 · 끝의 뒤로 · 대표인 줄의 대표로)는 보이지 않는 같은 너비 칸으로 비워 줄마다 같은 자리에 둔다(기준 ⑤) */
function MoveButton({
  action,
  n,
  show,
  buttonRef,
  onPress,
}: {
  action: keyof typeof MOVES
  n: number
  show: boolean
  buttonRef: (el: HTMLButtonElement | null) => void
  onPress: () => void
}) {
  const { label, Icon } = MOVES[action]
  const content = (
    <>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </>
  )
  // 보이지 않는 칸 — 같은 단추를 visibility:hidden으로(너비가 같다 · 초점 · 접근성 트리에서 빠진다)
  if (!show)
    return (
      <Button
        aria-hidden
        isDisabled
        size="sm"
        variant="outline"
        className={`${BTN} invisible`}
      >
        {content}
      </Button>
    )
  return (
    <Button
      ref={buttonRef}
      size="sm"
      variant="outline"
      className={BTN}
      aria-label={products.photos.moveLabel(n, label)}
      onPress={onPress}
    >
      {content}
    </Button>
  )
}
