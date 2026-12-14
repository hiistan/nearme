"use client"

import React, { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import { doc, getDoc } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { deleteProduct, getAllProducts, type Product } from "@/lib/firebase-utils"
import { cardShortName, formatPrice, initials } from "@/lib/constants"
import { toDate } from "@/lib/timestamp-utils"
import { AppShell, SectionTitle } from "@/components/app-shell"
import { Icon } from "@/components/nm-icons"
import { ProductCard, getProductImages, type ProductCardProduct } from "@/components/product-card"
import { useFavorites } from "@/lib/favorites"

const PASTELS = ["#F7F3ED", "#F7EFE3", "#F1EDE7", "#F7F3ED"]

export default function ProductDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [product, setProduct] = useState<(Product & Partial<ProductCardProduct>) | null>(null)
  const [more, setMore] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [imageIndex, setImageIndex] = useState(0)
  const [shareNote, setShareNote] = useState("")

  const productId = params.id as string
  const uid = auth.currentUser?.uid
  const favorites = useFavorites(uid)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        const snap = await getDoc(doc(db, "products", productId))
        if (cancelled) return
        if (snap.exists()) {
          const p = { id: snap.id, ...snap.data() } as Product
          setProduct(p)
          getAllProducts().then((all) => {
            if (cancelled) return
            const sameCategory = all.filter((x) => x.id !== p.id && x.category === p.category)
            const rest = all.filter((x) => x.id !== p.id && x.category !== p.category)
            setMore([...sameCategory, ...rest].slice(0, 4))
          })
        } else {
          setError("This listing doesn’t exist any more. It may have been sold or removed.")
        }
      } catch (err) {
        console.error("Error fetching product:", err)
        setError("We couldn’t load this listing. Check your connection and try again.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    setLoading(true)
    setImageIndex(0)
    run()
    return () => {
      cancelled = true
    }
  }, [productId])

  const sellerName = product?.sellerProfile?.displayName || product?.seller || "Seller"
  const isOwner = !!product && uid === product.userId

  const handleMessageSeller = () => {
    if (!product) return
    const qp = new URLSearchParams({
      recipientId: product.userId,
      recipientName: sellerName,
      productId: product.id,
      productTitle: product.title,
    })
    router.push(`/messages?${qp.toString()}`)
  }

  const handleShare = async () => {
    if (!product) return
    const url = `${window.location.origin}/products/${product.id}`
    try {
      if (navigator.share) {
        await navigator.share({ title: product.title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setShareNote("Link copied")
        setTimeout(() => setShareNote(""), 2000)
      }
    } catch {
      /* user closed the share sheet */
    }
  }

  const handleDelete = async () => {
    if (!product || !uid) return
    if (!confirm("Delete this listing? This can’t be undone.")) return
    try {
      await deleteProduct(product.id, uid)
      router.push("/profile")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t delete the listing")
    }
  }

  if (loading) {
    return (
      <AppShell active="home">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-6 md:px-7 xl:box-content xl:grid-cols-[1.15fr_1fr] xl:px-10 xl:py-10">
          <div className="h-[340px] animate-pulse rounded-2xl bg-nm-sky md:h-[440px] xl:h-[520px]" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-nm-field" />
            <div className="h-10 w-32 animate-pulse rounded bg-nm-field" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-nm-field" />
          </div>
        </div>
      </AppShell>
    )
  }

  if (error || !product) {
    return (
      <AppShell active="home">
        <div className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-16">
          <h1 className="nm-title nm-title--sm">Not found</h1>
          <p className="text-nm-muted">{error}</p>
          <button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push("/")}>
            Back to listings
          </button>
        </div>
      </AppShell>
    )
  }

  const images = getProductImages(product)
  const isFavorited = favorites.isFavorite(product.id)
  const created = toDate(product.createdAt as any)
  const posted = created ? formatDistanceToNow(created, { addSuffix: true }) : "Recently"
  const showBefore = typeof product.originalPrice === "number" && product.originalPrice > product.price
  const tab = cardShortName(product.title, product.shortName)

  const actions = isOwner ? (
    <div className="flex gap-3">
      <button type="button" className="nm-btn nm-btn--dark flex-1" onClick={() => router.push(`/products/${product.id}/edit`)}>
        <Icon name="edit" size={20} />
        Edit listing
      </button>
      <button type="button" className="nm-btn nm-btn--line nm-btn--icon" aria-label="Delete listing" onClick={handleDelete}>
        <Icon name="trash" />
      </button>
    </div>
  ) : (
    <div className="flex gap-3">
      <button type="button" className="nm-btn nm-btn--dark flex-1" onClick={handleMessageSeller}>
        <Icon name="chat" size={20} />
        Message seller
      </button>
      <button
        type="button"
        className={`nm-btn nm-btn--line nm-btn--icon ${isFavorited ? "text-nm-accent" : ""}`}
        aria-label={isFavorited ? "Remove from saved" : "Save"}
        aria-pressed={isFavorited}
        onClick={() => favorites.toggle(product.id)}
      >
        <Icon name="heart" />
      </button>
      <button type="button" className="nm-btn nm-btn--line nm-btn--icon" aria-label="Share" onClick={handleShare}>
        <Icon name="share" />
      </button>
    </div>
  )

  const gallery = (
    <div className="flex flex-col gap-3">
      <div className="relative flex h-[340px] items-center justify-center overflow-hidden rounded-2xl bg-pa-low pl-8 md:h-[440px] md:pl-10 xl:h-[520px]">
        <div
          aria-hidden="true"
          className="t-label-sm absolute inset-y-0 left-0 flex w-8 items-center justify-center whitespace-nowrap bg-pa-inverse tracking-wider text-pa-inverse-on [transform:rotate(180deg)] [writing-mode:vertical-rl] md:w-10"
        >
          {tab}
        </div>
        {images.length > 0 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={images[imageIndex]}
            alt={product.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-nm-muted">
            <Icon name="image" size={48} strokeWidth={1.5} />
            No photos
          </div>
        )}
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white md:hidden"
        >
          <Icon name="back" />
        </button>
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => setImageIndex((i) => (i - 1 + images.length) % images.length)}
              className="absolute left-11 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm md:left-14"
            >
              <Icon name="back" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => setImageIndex((i) => (i + 1) % images.length)}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white"
            >
              <Icon name="next" />
            </button>
            <span className="absolute bottom-3.5 right-4 rounded-full bg-white px-2.5 py-1 text-[13px] font-bold">
              {imageIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3">
          {images.slice(0, 8).map((src, i) => (
            <button
              key={src + i}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-current={i === imageIndex}
              onClick={() => setImageIndex(i)}
              className={`flex aspect-square items-center justify-center overflow-hidden rounded-xl p-2 ${
                i === imageIndex ? "outline outline-2 outline-offset-2 outline-nm-ink" : ""
              }`}
              style={{ backgroundColor: PASTELS[i % 4] }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-contain mix-blend-multiply" />
            </button>
          ))}
        </div>
      )}
    </div>
  )

  const facts: [string, string][] = [
    ["Condition", product.condition || "Not stated"],
    ["Category", product.category || "Other"],
    ["Posted", posted],
    ["Price", product.isNegotiable ? "Open to offers" : "Fixed"],
  ]

  return (
    <AppShell active="home" hidePhoneTabs phoneHeader={<span />}>
      <div className="mx-auto max-w-[1200px] px-4 pb-32 pt-3 md:px-7 md:pb-12 md:pt-7 xl:box-content xl:px-10 xl:pt-10">
        <button type="button" onClick={() => router.back()} className="mb-5 hidden min-h-11 items-center gap-1 font-bold md:flex">
          <Icon name="back" size={20} />
          Back
        </button>

        <div className="grid gap-6 md:gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-10">
          {gallery}

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <span className="t-label-sm flex items-center gap-1.5 text-pa-tertiary">
                <Icon name="pin" size={14} />
                {product.location || "North Cyprus"}
              </span>
              <h1 className="font-display text-[24px] font-semibold leading-[30px] tracking-[-0.15px] text-balance md:text-[32px] md:leading-[38px]">{product.title}</h1>
              <div>
                <span className="font-display text-[28px] font-semibold tabular-nums md:text-[32px]">{formatPrice(product.price)}</span>
                {showBefore && <span className="t-body-md ml-2 tabular-nums text-pa-primary line-through">{formatPrice(product.originalPrice)}</span>}
              </div>
              {shareNote && <span className="text-sm font-bold" role="status">{shareNote}</span>}
            </div>

            <div className="hidden md:block">{actions}</div>

            <dl className="grid grid-cols-2 gap-4">
              {facts.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5">
                  <dt className="text-[13px] text-nm-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="flex items-center gap-3.5 rounded-2xl border border-pa-line/50 bg-pa-low p-4">
              <div className="t-label-lg flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pa-kraft">
                {product.sellerProfile?.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.sellerProfile.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(sellerName)
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-bold">{sellerName}</span>
                <span className="flex items-center gap-1 text-sm text-nm-muted">
                  {product.sellerProfile?.verified ? (
                    <>
                      <Icon name="check" size={15} /> Verified seller
                    </>
                  ) : (
                    "Seller"
                  )}
                </span>
              </div>
              <button type="button" onClick={() => router.push(`/user/${product.userId}`)} className="min-h-11 text-sm font-bold underline">
                View profile
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <h2 className="t-title-md">About this item</h2>
              <p className="max-w-[62ch] whitespace-pre-line leading-relaxed">{product.description || "No description yet."}</p>
            </div>
          </div>
        </div>

        {more.length > 0 && (
          <section className="mt-12 md:mt-14">
            <SectionTitle as="h2" small className="mb-6 md:mb-8">
              More near you
            </SectionTitle>
            <div className="nm-grid">
              {more.slice(0, 4).map((p, i) => (
                <div key={p.id} className={i >= 3 ? "hidden xl:contents" : i >= 2 ? "hidden md:contents" : "contents"}>
                  <ProductCard
                    product={p as ProductCardProduct}
                    background={PASTELS[(i + 1) % 4]}
                    onProductClick={() => router.push(`/products/${p.id}`)}
                    onFavoriteClick={() => favorites.toggle(p.id)}
                    isFavorited={favorites.isFavorite(p.id)}
                    onMessageClick={() => router.push(`/products/${p.id}`)}
                    onDeleteClick={() => {}}
                    onUserClick={() => router.push(`/user/${p.userId}`)}
                    isOwner={p.userId === uid}
                    isLoggedIn={!!uid}
                    userProfile={null}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Phone: actions stay at the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-nm-line bg-white px-4 pb-[max(22px,env(safe-area-inset-bottom))] pt-3 md:hidden">
        {actions}
      </div>
    </AppShell>
  )
}
