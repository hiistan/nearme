"use client"

import React, { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { formatPrice } from "@/lib/constants"
import { Icon } from "@/components/nm-icons"
import { getProductImages, type ProductCardProduct } from "@/components/product-card"

interface ItemQuickViewProps {
  product: ProductCardProduct | null
  onClose: () => void
  onMessage: (product: ProductCardProduct) => void
  isSaved: boolean
  onToggleSave: (product: ProductCardProduct) => void
  isOwner?: boolean
  onEdit?: (product: ProductCardProduct) => void
}

/** Item details in a dialog, with a swipeable photo carousel */
export function ItemQuickView({ product, onClose, onMessage, isSaved, onToggleSave, isOwner, onEdit }: ItemQuickViewProps) {
  const [idx, setIdx] = useState(0)
  const swipeX = useRef<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const lastFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!product) return
    setIdx(0)
    lastFocus.current = document.activeElement as HTMLElement
    const t = setTimeout(() => closeRef.current?.focus(), 30)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowRight") setIdx((i) => i + 1)
      if (e.key === "ArrowLeft") setIdx((i) => i - 1)
    }
    document.addEventListener("keydown", onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      clearTimeout(t)
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prevOverflow
      lastFocus.current?.focus?.()
    }
  }, [product, onClose])

  if (!product) return null

  const photos = getProductImages(product)
  const count = Math.max(photos.length, 1)
  const i = ((idx % count) + count) % count
  const seller = product.sellerProfile?.displayName || product.seller || "a neighbour"
  const showBefore = typeof product.originalPrice === "number" && product.originalPrice > product.price

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-view-title"
        className="relative grid max-h-[92dvh] w-full max-w-3xl grid-cols-1 overflow-y-auto rounded-t-3xl bg-white shadow-xl sm:rounded-3xl md:grid-cols-2"
      >
        {/* Gallery */}
        <div className="flex flex-col gap-2 bg-pa-low p-4">
          <div
            className="relative aspect-[4/3] cursor-grab select-none overflow-hidden rounded-2xl bg-pa-container active:cursor-grabbing"
            onPointerDown={(e) => (swipeX.current = e.clientX)}
            onPointerUp={(e) => {
              if (swipeX.current === null) return
              const dx = e.clientX - swipeX.current
              swipeX.current = null
              if (Math.abs(dx) > 36) setIdx((v) => v + (dx < 0 ? 1 : -1))
            }}
          >
            {photos.length ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos[i]} alt={`${product.title}, photo ${i + 1}`} draggable={false} className="pointer-events-none h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-pa-variant/60">
                <Icon name="image" size={48} strokeWidth={1.5} />
              </div>
            )}
            {photos.length > 1 && (
              <>
                <button type="button" aria-label="Previous photo" onClick={() => setIdx((v) => v - 1)} className="absolute left-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm transition-colors hover:bg-white">
                  <Icon name="back" size={18} />
                </button>
                <button type="button" aria-label="Next photo" onClick={() => setIdx((v) => v + 1)} className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-sm transition-colors hover:bg-white">
                  <Icon name="next" size={18} />
                </button>
              </>
            )}
            <span className="t-label-sm absolute bottom-2 right-2 rounded-full bg-pa-inverse/85 px-2 py-0.5 tabular-nums text-pa-inverse-on">
              {i + 1} / {count}
            </span>
          </div>

          {photos.length > 1 && (
            <div className="grid grid-cols-4 gap-1">
              {photos.slice(0, 8).map((src, n) => (
                <button
                  key={src + n}
                  type="button"
                  aria-label={`Photo ${n + 1}`}
                  aria-current={n === i}
                  onClick={() => setIdx(n)}
                  className={`aspect-[4/3] overflow-hidden rounded-xl border-2 transition-opacity ${n === i ? "border-pa-primary" : "border-transparent opacity-70 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col justify-between gap-4 p-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="t-label-sm inline-flex items-center gap-1 text-pa-tertiary">
                <Icon name="pin" size={14} />
                {product.location || "North Cyprus"}
              </span>
              <button ref={closeRef} type="button" aria-label="Close item details" onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-pa-container transition-colors hover:bg-pa-high">
                <Icon name="close" size={18} />
              </button>
            </div>
            <h2 id="quick-view-title" className="t-headline-md text-balance">
              {product.title}
            </h2>
            <div className="flex items-baseline gap-2">
              <span className="t-headline-lg tabular-nums">{formatPrice(product.price)}</span>
              {showBefore && <span className="t-body-md tabular-nums text-pa-primary line-through">{formatPrice(product.originalPrice)}</span>}
            </div>
            {product.description && <p className="t-body-md text-pretty whitespace-pre-line text-pa-variant">{product.description}</p>}
          </div>

          <div className="flex flex-col gap-2 border-t border-pa-line/50 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="t-body-sm text-pa-variant">
                Listed by{" "}
                <Link href={`/user/${product.userId}`} className="font-semibold text-pa-ink hover:underline">
                  {seller}
                </Link>
              </span>
              {product.condition && <span className="t-label-sm text-pa-secondary">{product.condition}</span>}
            </div>
            {isOwner ? (
              <button type="button" onClick={() => onEdit?.(product)} className="nm-btn nm-btn--dark w-full">
                <Icon name="edit" size={18} />
                Edit listing
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onMessage(product)} className="nm-btn nm-btn--dark flex-1">
                  <Icon name="chat" size={18} />
                  Message seller
                </button>
                <button
                  type="button"
                  aria-label={isSaved ? "Remove from saved" : "Save item"}
                  aria-pressed={isSaved}
                  onClick={() => onToggleSave(product)}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full bg-pa-container transition-colors hover:bg-pa-high ${isSaved ? "text-pa-primary" : ""}`}
                >
                  <Icon name="heart" size={20} filled={isSaved} />
                </button>
              </div>
            )}
            <Link href={`/products/${product.id}`} className="t-body-sm self-center text-pa-variant underline-offset-2 hover:text-pa-ink hover:underline">
              Open the full listing page
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
