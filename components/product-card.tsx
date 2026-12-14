"use client"

import React, { useEffect, useRef, useState } from "react"
import { cardShortName, formatPrice } from "@/lib/constants"
import { Icon } from "@/components/nm-icons"

interface UserProfile {
  displayName?: string
  photoURL?: string
  email?: string
}

export interface ProductCardProduct {
  id: string
  title: string
  /** Short name shown over the photo on hover (optional; falls back to the title) */
  shortName?: string
  price: number
  /** Price before the seller lowered it, shown struck through above the price */
  originalPrice?: number
  description: string
  category: string
  location: string
  images?: string[]
  image?: string
  photos?: Array<{ id: string; url: string; filename: string }>
  seller?: string
  userId: string
  sellerId?: string
  sellerName?: string
  sellerAvatar?: string
  sellerProfile?: { displayName?: string; photoURL?: string; avatar?: string; verified?: boolean }
  createdAt: { toDate?: () => Date; toMillis?: () => number } | Date | string | number
  views?: number
  condition?: string
  tags?: string[]
  isNegotiable?: boolean
}

interface ProductCardProps {
  product: ProductCardProduct
  onProductClick: () => void
  onFavoriteClick: () => void
  onMessageClick: () => void
  onDeleteClick: () => void | Promise<void>
  onUserClick: () => void
  isOwner: boolean
  isLoggedIn: boolean
  userProfile: UserProfile | null
  currentUserId?: string
  isFavorited?: boolean
  showDeleteButton?: boolean
  onEditClick?: () => void
  /** "feed": heart, prices, message. "compact": condition and price (profile grids). */
  variant?: "feed" | "compact"
  /** Fixed background tint (otherwise the grid position picks one) */
  background?: string
  /** Kept for older callers; the card has no open state any more */
  defaultOpen?: boolean
}

export function getProductImages(product: Pick<ProductCardProduct, "images" | "image" | "photos">): string[] {
  const images: string[] = []
  product.images?.forEach((u) => u && !images.includes(u) && images.push(u))
  if (product.image && !images.includes(product.image) && !product.image.includes("placeholder")) images.push(product.image)
  product.photos?.forEach((p) => p?.url && !images.includes(p.url) && images.push(p.url))
  return images
}

/** Card tints, in the order the design cycles them */
export const CARD_TINTS = ["#F7F3ED", "#F7EFE3", "#F1EDE7"]

export function ProductCard({
  product,
  onProductClick,
  onFavoriteClick,
  onMessageClick,
  onDeleteClick,
  isOwner,
  isFavorited = false,
  showDeleteButton = false,
  onEditClick,
  variant = "feed",
  background,
}: ProductCardProps) {
  const [imageError, setImageError] = useState(false)
  const images = getProductImages(product)
  const [slide, setSlide] = useState(0)
  const slideTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const image = images[slide] ?? images[0]

  // Hovering a card with 2+ photos steps through them every 2 seconds
  const startSlides = () => {
    if (images.length < 2 || slideTimer.current) return
    slideTimer.current = setInterval(() => setSlide((i) => (i + 1) % images.length), 2000)
  }
  const stopSlides = () => {
    if (slideTimer.current) clearInterval(slideTimer.current)
    slideTimer.current = null
    setSlide(0)
  }
  useEffect(() => () => {
    if (slideTimer.current) clearInterval(slideTimer.current)
  }, [])
  const tab = cardShortName(product.title, product.shortName)
  const showBefore = typeof product.originalPrice === "number" && product.originalPrice > product.price
  const ownerMode = isOwner || showDeleteButton

  const stop = (fn?: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation()
    fn?.()
  }

  return (
    <article
      className="nm-card group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-pa-line/40 transition-colors duration-150 hover:border-pa-primary/50"
      style={background ? { backgroundColor: background } : undefined}
      onClick={onProductClick}
      onMouseEnter={startSlides}
      onMouseLeave={stopSlides}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-2">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-white">
          {image && !imageError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={product.title}
              loading="lazy"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover transition-transform duration-[240ms] ease-[cubic-bezier(0.2,0,0,1)] group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-pa-variant/60">
              <Icon name="image" size={32} strokeWidth={1.5} />
              <span className="sr-only">{product.title}</span>
            </div>
          )}
          {/* Short name slides up over the photo on hover */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 translate-y-full bg-pa-inverse/95 px-2 py-1.5 text-center opacity-0 transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.2,0,0,1)] group-hover:translate-y-0 group-hover:opacity-100"
          >
            <span className="t-label-sm block truncate tracking-wider text-pa-inverse-on">{tab}</span>
          </div>
        </div>

        {variant === "compact" ? (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="t-body-sm truncate text-pa-variant">{product.condition || product.category}</span>
            <span className="t-title-md tabular-nums">{formatPrice(product.price)}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1 px-1">
            {ownerMode ? (
              <button type="button" aria-label={`Edit ${product.title}`} onClick={stop(onEditClick)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-pa-variant transition-colors hover:text-pa-primary">
                <Icon name="edit" size={20} />
              </button>
            ) : (
              <button
                type="button"
                aria-label={isFavorited ? `Remove ${product.title} from saved` : `Save ${product.title}`}
                aria-pressed={isFavorited}
                onClick={stop(onFavoriteClick)}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:text-pa-primary ${isFavorited ? "text-pa-primary" : "text-pa-variant"}`}
              >
                <Icon name="heart" size={20} filled={isFavorited} />
              </button>
            )}

            <div className="flex min-w-0 flex-col items-center">
              {showBefore && <span className="t-body-sm tabular-nums text-pa-primary line-through">{formatPrice(product.originalPrice)}</span>}
              <span className="t-title-md tabular-nums">{formatPrice(product.price)}</span>
            </div>

            {ownerMode ? (
              <button type="button" aria-label={`Delete ${product.title}`} onClick={stop(onDeleteClick as () => void)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-pa-variant transition-colors hover:text-pa-primary">
                <Icon name="trash" size={20} />
              </button>
            ) : (
              <button type="button" aria-label={`Message the seller about ${product.title}`} onClick={stop(onMessageClick)} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-pa-variant transition-colors hover:text-pa-ink">
                <Icon name="cart" size={20} />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="nm-card flex h-full overflow-hidden rounded-2xl border border-pa-line/40" aria-hidden="true">
      <div className="flex flex-1 flex-col gap-2 p-2">
        <div className="aspect-[16/10] animate-pulse rounded-xl bg-white" />
        <div className="mx-auto h-5 w-16 animate-pulse rounded bg-pa-high" />
      </div>
    </div>
  )
}
