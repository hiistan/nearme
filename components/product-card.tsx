"use client"

import React, { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { cardShortName, formatPrice } from "@/lib/constants"
import { Icon, IonCart, IonHeart } from "@/components/nm-icons"

interface UserProfile {
  displayName?: string
  photoURL?: string
  email?: string
}

export interface ProductCardProduct {
  id: string
  title: string
  /** Short name for the card's vertical tab (optional; falls back to the title) */
  shortName?: string
  price: number
  /** Price before the seller lowered it, shown in red above the price */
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
  sellerProfile?: { displayName?: string; photoURL?: string }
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
  /** Edit handler for the owner's own listings (defaults to /products/:id/edit) */
  onEditClick?: () => void
  /** Start in the open (tapped) state, used for previews */
  defaultOpen?: boolean
  /** Fixed background, e.g. for a single preview card outside the grid */
  background?: string
}

export function getProductImages(product: Pick<ProductCardProduct, "images" | "image" | "photos">): string[] {
  const images: string[] = []
  product.images?.forEach((u) => u && !images.includes(u) && images.push(u))
  if (product.image && !images.includes(product.image)) images.push(product.image)
  product.photos?.forEach((p) => p?.url && !images.includes(p.url) && images.push(p.url))
  return images
}

const isTouch = () => typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches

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
  defaultOpen = false,
  background,
}: ProductCardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [imageError, setImageError] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const router = useRouter()

  // Close an open card when the user taps somewhere else
  useEffect(() => {
    if (!open || defaultOpen) return
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", close)
    return () => document.removeEventListener("pointerdown", close)
  }, [open, defaultOpen])

  const image = getProductImages(product)[0]
  const tab = cardShortName(product.title, product.shortName)
  const showBefore = typeof product.originalPrice === "number" && product.originalPrice > product.price
  const ownerMode = isOwner || showDeleteButton

  const handleCardClick = () => {
    // Touch screens have no hover: the first tap opens the card, the second opens the listing
    if (isTouch() && !open) {
      setOpen(true)
      return
    }
    onProductClick()
  }

  const stop = (fn?: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    fn?.()
  }

  return (
    <article
      ref={ref}
      className={`nm-card${open ? " is-open" : ""}`}
      style={background ? { backgroundColor: background } : undefined}
      onClick={handleCardClick}
    >
      <div className="nm-card__img">
        {image && !imageError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" onError={() => setImageError(true)} />
        ) : (
          <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-white/60 text-nm-muted">
            <Icon name="image" size={36} strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className="nm-card__name" aria-hidden="true">
        {tab}
      </div>

      <div className="nm-card__precis">
        {ownerMode ? (
          <button type="button" className="nm-card__icon" aria-label={`Edit ${product.title}`} onClick={stop(onEditClick ?? (() => router.push(`/products/${product.id}/edit`)))}>
            <Icon name="edit" />
          </button>
        ) : (
          <button
            type="button"
            className="nm-card__icon"
            aria-label={isFavorited ? `Remove ${product.title} from saved` : `Save ${product.title}`}
            aria-pressed={isFavorited}
            onClick={stop(onFavoriteClick)}
          >
            <IonHeart filled={isFavorited} />
          </button>
        )}

        <a
          href={`/products/${product.id}`}
          onClick={stop(onProductClick)}
          className="block min-w-0"
          aria-label={`${product.title}, ${formatPrice(product.price)}`}
        >
          {/* the old-price line is always reserved so every card in a row lines up */}
          <span className="nm-card__preci nm-card__preci--before" style={showBefore ? undefined : { visibility: "hidden" }} aria-hidden={!showBefore}>
            {showBefore ? formatPrice(product.originalPrice) : "–"}
          </span>
          <span className="nm-card__preci nm-card__preci--now">{formatPrice(product.price)}</span>
        </a>

        {ownerMode ? (
          <button type="button" className="nm-card__icon" aria-label={`Delete ${product.title}`} onClick={stop(onDeleteClick as () => void)}>
            <Icon name="trash" />
          </button>
        ) : (
          <button type="button" className="nm-card__icon" aria-label={`Message the seller about ${product.title}`} onClick={stop(onMessageClick)}>
            <IonCart />
          </button>
        )}
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="nm-card animate-pulse" aria-hidden="true">
      <div className="nm-card__img">
        <div className="aspect-square w-full rounded-lg bg-white/60" />
      </div>
      <div className="flex w-full justify-center">
        <div className="h-4 w-16 rounded bg-white/70" />
      </div>
    </div>
  )
}
