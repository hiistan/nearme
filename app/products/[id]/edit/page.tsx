"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { deleteField, doc, getDoc, updateDoc } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { LOCATION_NAMES, MARKETPLACE_CATEGORIES, SHORT_NAME_MAX, cardShortName } from "@/lib/constants"
import { AppShell, PhoneBackHeader, SectionTitle } from "@/components/app-shell"

const categories = MARKETPLACE_CATEGORIES.filter((c) => c !== "All")
const conditions = ["New", "Like New", "Good", "Fair", "Poor"]
const locations = LOCATION_NAMES.filter((l) => l !== "All Locations")

export default function EditProductPage() {
  const router = useRouter()
  const params = useParams()
  const productId = params?.id as string
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [startPrice, setStartPrice] = useState<number | null>(null)
  const [form, setForm] = useState({
    title: "",
    shortName: "",
    price: "",
    originalPrice: "",
    description: "",
    category: "",
    condition: "",
    location: "",
    isNegotiable: false,
  })
  const [error, setError] = useState("")
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!productId) return
    ;(async () => {
      try {
        const snap = await getDoc(doc(db, "products", productId))
        if (!snap.exists()) {
          setNotFound(true)
          return
        }
        const d = snap.data()
        if (d.userId && auth.currentUser && d.userId !== auth.currentUser.uid) {
          setNotFound(true)
          return
        }
        setStartPrice(typeof d.price === "number" ? d.price : null)
        setForm({
          title: d.title || "",
          shortName: d.shortName || "",
          price: d.price?.toString() || "",
          originalPrice: d.originalPrice?.toString() || "",
          description: d.description || "",
          category: d.category || "",
          condition: d.condition || "",
          location: d.location || "",
          isNegotiable: !!d.isNegotiable,
        })
      } catch {
        setError("We couldn’t load this listing. Try again in a moment.")
      } finally {
        setLoading(false)
      }
    })()
  }, [productId])

  const set = (field: keyof typeof form, value: string | boolean) => setForm((prev) => ({ ...prev, [field]: value }))

  const price = parseFloat(form.price)
  const original = parseFloat(form.originalPrice)
  const originalError = form.originalPrice && !(original > price) ? "Must be higher than your price, or leave it empty." : ""
  const priceDropped = startPrice !== null && price > 0 && price < startPrice

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(price > 0) || originalError) return
    setSaving(true)
    setError("")
    try {
      await updateDoc(doc(db, "products", productId), {
        title: form.title.trim(),
        shortName: cardShortName(form.title, form.shortName),
        price,
        originalPrice: original > price ? original : deleteField(),
        description: form.description.trim(),
        category: form.category,
        condition: form.condition,
        location: form.location,
        isNegotiable: form.isNegotiable,
      })
      router.push(`/products/${productId}`)
    } catch {
      setError("Your changes weren’t saved. Check your connection and try again.")
      setSaving(false)
    }
  }

  return (
    <AppShell active="none" hidePhoneTabs phoneHeader={<PhoneBackHeader onBack={() => router.back()} title={<h1 className="nm-title text-[22px]">Edit listing</h1>} />}>
      <div className="mx-auto max-w-[720px] px-4 pb-12 pt-4 md:px-7 md:pt-7 xl:pt-10">
        <SectionTitle className="mb-8 hidden md:inline-block">Edit listing</SectionTitle>

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-nm-field" />
            ))}
          </div>
        ) : notFound ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-nm-muted">This listing doesn’t exist, or it isn’t yours to edit.</p>
            <button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push("/")}>
              Back to listings
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-[22px]" noValidate>
            <label className="nm-field">
              Title
              <input className="nm-input" value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={100} />
            </label>
            <label className="nm-field">
              Short name for your card
              <input className="nm-input uppercase" value={form.shortName} maxLength={SHORT_NAME_MAX} placeholder={cardShortName(form.title)} onChange={(e) => set("shortName", e.target.value.slice(0, SHORT_NAME_MAX))} />
              <span className="nm-hint">Up to {SHORT_NAME_MAX} characters. Leave empty to use your title.</span>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="nm-field">
                Price (₺)
                <input
                  className="nm-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={form.price}
                  onChange={(e) => {
                    const next = e.target.value
                    set("price", next)
                    // Lowering the price? Show the old one in red, unless the seller already set one
                    if (startPrice && parseFloat(next) < startPrice && !form.originalPrice) set("originalPrice", String(startPrice))
                  }}
                  required
                />
              </label>
              <label className="nm-field">
                Original price (₺)
                <input className="nm-input" type="number" inputMode="decimal" min="0" value={form.originalPrice} placeholder="Optional" onChange={(e) => set("originalPrice", e.target.value)} aria-invalid={!!originalError} />
                {originalError ? (
                  <span className="nm-error">{originalError}</span>
                ) : (
                  <span className="nm-hint">{priceDropped ? "Your old price will show in red." : "Shown in red above your price."}</span>
                )}
              </label>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" className="h-5 w-5 accent-[#161616]" checked={form.isNegotiable} onChange={(e) => set("isNegotiable", e.target.checked)} />
              Open to offers
            </label>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="nm-field">
                Category
                <select className="nm-input" value={form.category} onChange={(e) => set("category", e.target.value)}>
                  {!categories.includes(form.category) && <option value={form.category}>{form.category || "Choose"}</option>}
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="nm-field">
                Condition
                <select className="nm-input" value={form.condition} onChange={(e) => set("condition", e.target.value)}>
                  {!conditions.includes(form.condition) && <option value={form.condition}>{form.condition || "Choose"}</option>}
                  {conditions.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="nm-field">
                Area
                <select className="nm-input" value={form.location} onChange={(e) => set("location", e.target.value)}>
                  {!locations.includes(form.location) && <option value={form.location}>{form.location || "Choose"}</option>}
                  {locations.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="nm-field">
              Description
              <textarea className="nm-input" value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
            </label>
            {error && (
              <p className="nm-error" role="alert">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="nm-btn nm-btn--dark flex-1 md:flex-none" disabled={saving || !(price > 0) || !!originalError}>
                {saving ? "Saving…" : "Save changes"}
              </button>
              <button type="button" className="nm-btn nm-btn--line flex-1 md:flex-none" onClick={() => router.back()}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  )
}
