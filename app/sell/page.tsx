"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { auth } from "@/app/firebase"
import { createProduct } from "@/lib/firebase-utils"
import { getUserDisplayName, getUserProfile, type UserProfile } from "@/lib/user-utils"
import { LOCATION_NAMES, MARKETPLACE_CATEGORIES, SHORT_NAME_MAX, cardShortName } from "@/lib/constants"
import { uploadImage } from "@/lib/upload"
import { AppShell, PhoneBackHeader } from "@/components/app-shell"
import { ProductCard } from "@/components/product-card"
import { Icon } from "@/components/nm-icons"
import { useToast } from "@/components/toast"

export const dynamic = "force-dynamic"

const categories = MARKETPLACE_CATEGORIES.filter((c) => c !== "All")
const conditions = ["Like New", "New", "Good", "Fair", "Poor"]
const locations = LOCATION_NAMES.filter((l) => l !== "All Locations")
const MAX_PHOTOS = 10
const DRAFT_KEY = "nearme:sell-draft"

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

type SellPhoto = { key: string; url?: string; preview: string; status: "uploading" | "done" | "error"; error?: string }

const EMPTY: FormState = {
  title: "",
  shortName: "",
  description: "",
  price: "",
  originalPrice: "",
  category: categories[0] || "",
  condition: conditions[0],
  location: "",
  isNegotiable: false,
}

export default function SellPage() {
  const [form, setForm] = useState<FormState>(EMPTY)
  const [photos, setPhotos] = useState<SellPhoto[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const toast = useToast()

  // Load the user's profile (seller name, area) and any saved draft
  useEffect(() => {
    const user = auth.currentUser
    if (user)
      getUserProfile(user)
        .then((p) => {
          setUserProfile(p)
          if (p?.location && locations.includes(p.location)) setForm((f) => (f.location ? f : { ...f, location: p.location! }))
        })
        .catch(() => {})
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) {
        const d = JSON.parse(raw) as { form: FormState; photos: string[] }
        setForm((f) => ({ ...f, ...d.form }))
        setPhotos((d.photos || []).map((url, i) => ({ key: `draft-${i}`, url, preview: url, status: "done" })))
      }
    } catch {}
  }, [])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const room = MAX_PHOTOS - photos.length
    const chosen = Array.from(files).slice(0, Math.max(0, room))
    if (files.length > room) toast(`You can add up to ${MAX_PHOTOS} photos`)
    chosen.forEach((file) => {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`
      const preview = URL.createObjectURL(file)
      setPhotos((p) => [...p, { key, preview, status: "uploading" }])
      uploadImage(file)
        .then((url) => setPhotos((p) => p.map((x) => (x.key === key ? { ...x, url, status: "done" } : x))))
        .catch((e: Error) => setPhotos((p) => p.map((x) => (x.key === key ? { ...x, status: "error", error: e.message } : x))))
    })
  }

  const removePhoto = (key: string) => setPhotos((p) => p.filter((x) => x.key !== key))

  const price = parseFloat(form.price)
  const original = parseFloat(form.originalPrice)
  const originalError = form.originalPrice && !(original > price) ? "Must be higher than your price, or leave it empty." : ""
  const uploading = photos.some((p) => p.status === "uploading")
  const readyPhotos = photos.filter((p) => p.status === "done" && p.url).map((p) => p.url!)

  const missing = [
    !form.title.trim() && "a title",
    !(price > 0) && "a price",
    !form.location && "your area",
    !form.description.trim() && "a description",
  ].filter(Boolean) as string[]
  const isFormValid = missing.length === 0 && !originalError && !uploading

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, photos: readyPhotos }))
      toast("Draft saved")
    } catch {
      toast("Couldn’t save the draft on this device")
    }
  }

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
        images: readyPhotos,
        image: readyPhotos[0] || "/placeholder.svg",
        photos: readyPhotos.map((url, i) => ({ id: `p${i}`, url, filename: `photo-${i + 1}` })),
        userId: user.uid,
        seller: getUserDisplayName(user, userProfile),
        ...(userProfile && {
          sellerProfile: {
            uid: userProfile.uid,
            displayName: userProfile.displayName || "Near Me user",
            ...(userProfile.username && { username: userProfile.username }),
            ...(userProfile.avatar && { avatar: userProfile.avatar }),
            verified: userProfile.verified || false,
          },
        }),
      })
      try {
        localStorage.removeItem(DRAFT_KEY)
      } catch {}
      toast("Listing published")
      router.push(`/products/${productId}`)
    } catch (err) {
      console.error("Error adding product:", err)
      setError("Your listing wasn’t published. Check your connection and try again.")
      setIsLoading(false)
    }
  }

  return (
    <AppShell
      active="sell"
      hidePhoneTabs
      phoneHeader={<PhoneBackHeader onBack={() => router.back()} title={<span className="t-headline-md">Sell an item</span>} />}
    >
      <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6 md:px-8">
        <div className="hidden items-center justify-between gap-4 md:flex">
          <h1 className="nm-title">Sell an item</h1>
          <button type="button" onClick={() => router.push("/")} className="nm-btn nm-btn--soft min-h-10 px-4 py-1.5">
            <Icon name="back" size={18} />
            Back to feed
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Form */}
          <div className="nm-panel flex flex-col gap-4 p-4 md:p-6 lg:col-span-8">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="t-label-lg">Photos</span>
                <span className="t-label-sm text-pa-tertiary">
                  {photos.length} / {MAX_PHOTOS} added
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-20 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-pa-line bg-pa-low text-pa-variant transition-colors hover:border-pa-primary"
                  >
                    <Icon name="addPhoto" size={20} />
                    <span className="t-label-sm">Add photos</span>
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = "" }} />
                {photos.map((p, i) => (
                  <div key={p.key} className={`relative h-20 w-24 overflow-hidden rounded-xl border bg-pa-container ${p.status === "error" ? "border-pa-error" : "border-pa-line"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.preview} alt={`Photo ${i + 1}${i === 0 ? ", cover" : ""}`} className={`h-full w-full object-cover ${p.status === "uploading" ? "opacity-50" : ""}`} />
                    {p.status === "uploading" && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-pa-primary border-t-transparent" aria-label="Uploading" />
                      </span>
                    )}
                    {p.status === "error" && <span className="t-label-sm absolute inset-x-0 bottom-0 bg-pa-error-c px-1 text-center text-[#93000A]">Failed</span>}
                    {i === 0 && p.status === "done" && <span className="t-label-sm absolute bottom-1 left-1 rounded bg-pa-inverse/85 px-1 text-pa-inverse-on">Cover</span>}
                    <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => removePhoto(p.key)} className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-pa-inverse/80 text-pa-inverse-on">
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <span className="nm-hint">The first photo is the cover. Add 2 or more so buyers can swipe through them.</span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="nm-field">
                Title
                <input className="nm-input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Nike Air Zoom Pegasus 39, size 43" maxLength={100} required />
              </label>
              <label className="nm-field">
                Short card tab name
                <input
                  className="nm-input uppercase"
                  value={form.shortName}
                  maxLength={SHORT_NAME_MAX}
                  placeholder={form.title ? cardShortName(form.title) : "AIR ZOOM PEGASUS"}
                  onChange={(e) => set("shortName", e.target.value.slice(0, SHORT_NAME_MAX))}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <label className="nm-field">
                Price (₺)
                <input className="nm-input" type="number" inputMode="decimal" min="1" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="2400" required />
              </label>
              <label className="nm-field">
                Original (₺)
                <input className="nm-input" type="number" inputMode="decimal" min="1" value={form.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} placeholder="Optional" aria-invalid={!!originalError} />
              </label>
              <label className="nm-field">
                Category
                <select className="nm-input" value={form.category} onChange={(e) => set("category", e.target.value)}>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="nm-field">
                Condition
                <select className="nm-input" value={form.condition} onChange={(e) => set("condition", e.target.value)}>
                  {conditions.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            {originalError && <p className="nm-error -mt-2">{originalError}</p>}

            <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-2">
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
              <label className="t-body-md flex min-h-[42px] cursor-pointer items-center gap-2">
                <input type="checkbox" className="h-5 w-5 rounded accent-[#95002A]" checked={form.isNegotiable} onChange={(e) => set("isNegotiable", e.target.checked)} />
                Open to offers
              </label>
            </div>

            <label className="nm-field">
              Description
              <textarea
                className="nm-input"
                rows={3}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="What it is, how old it is, any marks or faults, and where you can meet."
                maxLength={2000}
              />
            </label>

            {error && (
              <p className="nm-error" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button type="submit" className="nm-btn nm-btn--dark" disabled={!isFormValid || isLoading}>
                {isLoading ? "Publishing…" : "Publish listing"}
              </button>
              <button type="button" className="nm-btn nm-btn--line" onClick={saveDraft}>
                Save draft
              </button>
              {!isFormValid && !isLoading && (
                <span className="nm-hint">{uploading ? "Waiting for photos to finish uploading…" : missing.length ? `Add ${missing.join(", ")} to publish.` : ""}</span>
              )}
            </div>
          </div>

          {/* Live preview */}
          <div className="flex flex-col gap-2 lg:col-span-4 lg:sticky lg:top-24">
            <span className="t-label-lg">How buyers will see it</span>
            <div className="max-w-[320px]" aria-hidden="true">
              <ProductCard
                product={{
                  id: "preview",
                  title: form.title || "Your item",
                  shortName: form.shortName,
                  price: price > 0 ? price : 0,
                  originalPrice: original > price ? original : undefined,
                  description: "",
                  category: form.category,
                  location: form.location,
                  images: photos.map((p) => p.url || p.preview),
                  userId: "preview",
                  createdAt: Date.now(),
                }}
                background="#F7F3ED"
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
            <p className="t-body-sm text-pretty text-pa-variant">
              Buyers in {form.location || "your area"} see your item on their home feed first and can swipe through all your photos.
            </p>
          </div>
        </form>
      </section>
    </AppShell>
  )
}
