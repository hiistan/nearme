"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { auth } from "@/app/firebase"
import { PhotoUpload } from "@/components/photo-upload"
import { type Photo, createProduct } from "@/lib/firebase-utils"
import { getUserProfile, getUserDisplayName, type UserProfile } from "@/lib/user-utils"
import { LOCATION_NAMES, MARKETPLACE_CATEGORIES, SHORT_NAME_MAX, cardShortName } from "@/lib/constants"
import { AppShell, PhoneBackHeader, SectionTitle } from "@/components/app-shell"
import { ProductCard } from "@/components/product-card"

export const dynamic = "force-dynamic"

const categories = MARKETPLACE_CATEGORIES.filter((c) => c !== "All")
const conditions = ["New", "Like New", "Good", "Fair", "Poor"]
const locations = LOCATION_NAMES.filter((l) => l !== "All Locations")

type FormState = {
  title: string
  shortName: string
  description: string
  price: string
  originalPrice: string
  category: string
  condition: string
  location: string
  isNegotiable: boolean
}

const EMPTY: FormState = {
  title: "",
  shortName: "",
  description: "",
  price: "",
  originalPrice: "",
  category: "",
  condition: "",
  location: "",
  isNegotiable: false,
}

export default function SellPage() {
  const [form, setForm] = useState<FormState>(EMPTY)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const router = useRouter()

  useEffect(() => {
    const user = auth.currentUser
    if (user) getUserProfile(user).then(setUserProfile).catch(() => {})
  }, [])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const price = parseFloat(form.price)
  const original = parseFloat(form.originalPrice)
  const originalError = form.originalPrice && !(original > price) ? "Must be higher than your price, or leave it empty." : ""

  const isFormValid =
    form.title.trim() &&
    form.description.trim() &&
    price > 0 &&
    form.category &&
    form.condition &&
    form.location &&
    !originalError

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isFormValid) return
    const user = auth.currentUser
    if (!user) {
      router.push("/auth/login")
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const productId = await createProduct({
        title: form.title.trim(),
        shortName: cardShortName(form.title, form.shortName),
        price,
        ...(original > price ? { originalPrice: original } : {}),
        description: form.description.trim(),
        category: form.category,
        condition: form.condition,
        location: form.location,
        isNegotiable: form.isNegotiable,
        image: photos[0]?.url || "/placeholder.svg",
        photos: photos.map((photo) => ({ id: photo.id, url: photo.url, filename: photo.filename })),
        userId: user.uid,
        seller: getUserDisplayName(user, userProfile),
        ...(userProfile && {
          sellerProfile: {
            uid: userProfile.uid,
            displayName: userProfile.displayName || "Anonymous User",
            ...(userProfile.username && { username: userProfile.username }),
            ...(userProfile.avatar && { avatar: userProfile.avatar }),
            verified: userProfile.verified || false,
          },
        }),
      })
      router.push(`/products/${productId}`)
    } catch (err) {
      console.error("Error adding product:", err)
      setError("Your listing wasn’t published. Check your connection and try again.")
      setIsLoading(false)
    }
  }

  const preview = (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-bold">How buyers will see it</span>
      <div className="w-[180px] md:w-[240px] xl:w-[260px]" aria-hidden="true">
        <ProductCard
          product={{
            id: "preview",
            title: form.title || "Your item",
            shortName: form.shortName,
            price: price > 0 ? price : NaN,
            originalPrice: original > price ? original : undefined,
            description: "",
            category: form.category,
            location: form.location,
            images: photos.map((p) => p.url),
            userId: "preview",
            createdAt: Date.now(),
          }}
          defaultOpen
          background="var(--nm-sky)"
          onProductClick={() => {}}
          onFavoriteClick={() => {}}
          onMessageClick={() => {}}
          onDeleteClick={() => {}}
          onUserClick={() => {}}
          isOwner={false}
          isLoggedIn
          userProfile={null}
        />
      </div>
      <span className="nm-hint max-w-[280px]">The black tab shows your short name. Your original price appears in red if you add one.</span>
    </div>
  )

  return (
    <AppShell
      active="sell"
      hidePhoneTabs
      phoneHeader={<PhoneBackHeader onBack={() => router.back()} title={<h1 className="nm-title text-[22px]">Sell an item</h1>} />}
    >
      <form onSubmit={handleSubmit} className="mx-auto max-w-[1200px] px-4 pb-12 pt-4 md:px-7 md:pt-7 xl:box-content xl:px-10 xl:pt-10" noValidate>
        <SectionTitle className="mb-8 hidden md:inline-block">Sell an item</SectionTitle>

        <div className="grid items-start gap-16 xl:grid-cols-[minmax(0,640px)_300px]">
          <div className="flex flex-col gap-[22px]">
            <div className="nm-field">
              <span>Photos</span>
              <span className="nm-hint">Add up to 10. The first one is your cover photo. A plain light background looks best on the card.</span>
              <div className="mt-1">
                <PhotoUpload onPhotosUploaded={(p) => setPhotos((prev) => [...prev, ...p])} userId={auth.currentUser?.uid || ""} maxFiles={10} className="w-full" enableLocation={false} />
              </div>
            </div>

            <div className="rounded-2xl bg-[#F7F8FA] p-5 xl:hidden">{preview}</div>

            <label className="nm-field">
              Title
              <input className="nm-input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Nike Air Zoom Pegasus 39, size 43" maxLength={100} required />
            </label>

            <label className="nm-field">
              Short name for your card
              <input
                className="nm-input uppercase"
                value={form.shortName}
                onChange={(e) => set("shortName", e.target.value.slice(0, SHORT_NAME_MAX))}
                placeholder={form.title ? cardShortName(form.title) : "AIR ZOOM PEGASUS"}
                maxLength={SHORT_NAME_MAX}
              />
              <span className="nm-hint">
                Shown on the black tab of your card. Up to {SHORT_NAME_MAX} characters ({SHORT_NAME_MAX - form.shortName.length} left). Leave empty to use your title.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-4">
              <label className="nm-field">
                Price (₺)
                <input className="nm-input" inputMode="decimal" type="number" min="0" step="1" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="2400" required />
              </label>
              <label className="nm-field">
                Original price (₺)
                <input className="nm-input" inputMode="decimal" type="number" min="0" step="1" value={form.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} placeholder="Optional" aria-invalid={!!originalError} />
                {originalError ? <span className="nm-error">{originalError}</span> : <span className="nm-hint">Shown in red above your price.</span>}
              </label>
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" className="h-5 w-5 accent-[#161616]" checked={form.isNegotiable} onChange={(e) => set("isNegotiable", e.target.checked)} />
              Open to offers
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="nm-field">
                Category
                <select className="nm-input" value={form.category} onChange={(e) => set("category", e.target.value)} required>
                  <option value="" disabled>
                    Choose a category
                  </option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="nm-field">
                Area
                <select className="nm-input" value={form.location} onChange={(e) => set("location", e.target.value)} required>
                  <option value="" disabled>
                    Where can buyers collect it?
                  </option>
                  {locations.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="nm-field">
              <legend className="mb-1.5">Condition</legend>
              <div className="flex flex-wrap gap-1 rounded-xl bg-nm-field p-1">
                {conditions.map((c) => (
                  <label
                    key={c}
                    className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] px-2 text-[14px] font-bold md:px-3 md:text-[15px] ${
                      form.condition === c ? "bg-nm-ink text-white" : "text-nm-ink"
                    }`}
                  >
                    <input type="radio" name="condition" value={c} className="sr-only" checked={form.condition === c} onChange={() => set("condition", c)} />
                    {c}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="nm-field">
              Description
              <textarea
                className="nm-input"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="What is it, how old is it, any marks or faults, and where you can meet."
                maxLength={2000}
                required
              />
            </label>

            {error && (
              <p className="nm-error" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button type="submit" className="nm-btn nm-btn--dark flex-1 md:flex-none" disabled={!isFormValid || isLoading}>
                {isLoading ? "Publishing…" : "Publish listing"}
              </button>
              <button type="button" className="nm-btn nm-btn--line flex-1 md:flex-none" onClick={() => router.back()}>
                Cancel
              </button>
            </div>
            {!isFormValid && <p className="nm-hint">Add a title, price, category, area, condition and description to publish.</p>}
          </div>

          <aside className="sticky top-28 hidden xl:block">{preview}</aside>
        </div>
      </form>
    </AppShell>
  )
}
