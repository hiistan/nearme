"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { onAuthStateChanged, signOut, updatePassword, type User } from "firebase/auth"
import { collection, deleteDoc, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { getUserDisplayName, getUserProfile, updateUserProfile, type UserProfile } from "@/lib/user-utils"
import { LOCATION_NAMES, initials } from "@/lib/constants"
import { useFavorites } from "@/lib/favorites"
import { AppShell } from "@/components/app-shell"
import { Icon } from "@/components/nm-icons"
import { ProductCard, ProductCardSkeleton, type ProductCardProduct } from "@/components/product-card"
import { ItemQuickView } from "@/components/item-quick-view"
import { useToast } from "@/components/toast"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Tab = "listings" | "saved"

function ProfileContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>(searchParams.get("tab") === "saved" ? "saved" : "listings")

  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [listings, setListings] = useState<ProductCardProduct[]>([])
  const [saved, setSaved] = useState<ProductCardProduct[]>([])
  const [savedLoading, setSavedLoading] = useState(false)
  const [rating, setRating] = useState<{ avg: number; count: number } | null>(null)
  const [quickId, setQuickId] = useState<string | null>(null)
  const favorites = useFavorites(user?.uid)

  // edit profile + password
  const [editOpen, setEditOpen] = useState(false)
  const [edit, setEdit] = useState({ displayName: "", username: "", location: "", bio: "" })
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [passwordMsg, setPasswordMsg] = useState("")
  const [passwordLoading, setPasswordLoading] = useState(false)

  useEffect(() => {
    setTab(searchParams.get("tab") === "saved" ? "saved" : "listings")
  }, [searchParams])

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.push("/auth/login")
        return
      }
      setUser(u)
      try {
        const [p, snap] = await Promise.all([getUserProfile(u), getDocs(query(collection(db, "products"), where("userId", "==", u.uid)))])
        setProfile(p)
        setListings(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProductCardProduct))
      } finally {
        setLoading(false)
      }
      // Rating from reviews other people left
      getDocs(query(collection(db, "userReviews"), where("userId", "==", u.uid)))
        .then((r) => {
          const scores = r.docs.map((d) => Number(d.data().rating)).filter((n) => n > 0)
          setRating(scores.length ? { avg: scores.reduce((a, b) => a + b, 0) / scores.length, count: scores.length } : null)
        })
        .catch(() => setRating(null))
    })
  }, [router])

  // Saved listings follow the saved ids
  const savedKey = favorites.ids.join(",")
  useEffect(() => {
    if (!user) return
    const ids = favorites.ids.slice(0, 40)
    if (!ids.length) {
      setSaved([])
      return
    }
    let cancelled = false
    setSavedLoading(true)
    Promise.all(ids.map((id) => getDoc(doc(db, "products", id)).catch(() => null)))
      .then((snaps) => {
        if (!cancelled) setSaved(snaps.filter((s) => s && s.exists()).map((s) => ({ id: s!.id, ...s!.data() }) as ProductCardProduct))
      })
      .finally(() => !cancelled && setSavedLoading(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, savedKey])

  const name = getUserDisplayName(user, profile)
  const joined = profile?.joinedAt ? new Date(profile.joinedAt as never) : null
  const joinedText = joined && !isNaN(joined.getTime()) ? joined.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : null
  const items = tab === "saved" ? saved : listings
  const quickProduct = quickId ? [...listings, ...saved].find((p) => p.id === quickId) || null : null

  const selectTab = (t: Tab) => {
    setTab(t)
    router.replace(t === "listings" ? "/profile" : "/profile?tab=saved", { scroll: false })
  }

  const openEdit = () => {
    setEdit({
      displayName: profile?.displayName || user?.displayName || "",
      username: profile?.username || "",
      location: profile?.location || "",
      bio: profile?.bio || "",
    })
    setEditError("")
    setPasswordMsg("")
    setNewPassword("")
    setEditOpen(true)
  }

  const saveProfile = async () => {
    if (!user) return
    setSaving(true)
    setEditError("")
    const ok = await updateUserProfile(user.uid, edit)
    setSaving(false)
    if (ok) {
      setProfile((p) => (p ? { ...p, ...edit } : p))
      setEditOpen(false)
      toast("Profile saved")
    } else {
      setEditError("Your profile wasn’t saved. Try again in a moment.")
    }
  }

  const changePassword = async () => {
    if (!auth.currentUser || newPassword.length < 8) {
      setPasswordMsg("Use at least 8 characters.")
      return
    }
    setPasswordLoading(true)
    setPasswordMsg("")
    try {
      await updatePassword(auth.currentUser, newPassword)
      setPasswordMsg("Password changed.")
      setNewPassword("")
    } catch (err: unknown) {
      const code = typeof err === "object" && err && "code" in err ? (err as { code: string }).code : ""
      setPasswordMsg(code === "auth/requires-recent-login" ? "For your security, log out and log in again, then change your password." : "Your password wasn’t changed. Try again.")
    } finally {
      setPasswordLoading(false)
    }
  }

  const deleteListing = async (id: string) => {
    if (!confirm("Delete this listing? This can’t be undone.")) return
    try {
      await deleteDoc(doc(db, "products", id))
      setListings((prev) => prev.filter((x) => x.id !== id))
      setQuickId(null)
      toast("Listing deleted")
    } catch {
      toast("The listing wasn’t deleted. Try again.")
    }
  }

  const logOut = async () => {
    await signOut(auth)
    router.push("/auth/login")
  }

  return (
    <AppShell active={tab === "saved" ? "saved" : "you"}>
      <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-8">
        {/* Header card */}
        <div className="nm-panel flex flex-wrap items-center justify-between gap-6 p-4 md:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="t-headline-md inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pa-kraft">
              {profile?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                initials(name)
              )}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="t-headline-md flex items-center gap-2">
                {loading ? <span className="inline-block h-7 w-40 animate-pulse rounded bg-pa-high" /> : name}
                {profile?.verified && <Icon name="checkCircle" size={20} className="text-pa-tertiary" />}
              </h1>
              <p className="t-body-sm text-pa-variant">
                {profile?.location || "Add your area"}
                {joinedText ? ` · On Near Me since ${joinedText}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 md:gap-8">
            <Stat value={String(listings.length)} label="Listings" />
            <Stat value={String(favorites.ids.length)} label="Saved" />
            <Stat value={rating ? rating.avg.toFixed(1) : "–"} label={rating ? `Rating (${rating.count})` : "Rating"} />
            <button type="button" onClick={openEdit} className="nm-btn nm-btn--soft min-h-10 px-4 py-2">
              Edit profile
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="nm-tabs" role="tablist" aria-label="Your listings">
          <button type="button" role="tab" aria-selected={tab === "listings"} className="nm-tab" onClick={() => selectTab("listings")}>
            My listings ({listings.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === "saved"} className="nm-tab" onClick={() => selectTab("saved")}>
            Saved
          </button>
        </div>

        {loading || (tab === "saved" && savedLoading) ? (
          <div className="nm-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="nm-panel nm-panel--low flex flex-col items-center gap-4 p-8 text-center">
            <h2 className="t-headline-md">{tab === "saved" ? "Nothing saved yet" : "You haven’t listed anything yet"}</h2>
            <p className="t-body-md max-w-md text-pa-variant">
              {tab === "saved" ? "Tap the heart on any listing to keep it here." : "Clear out what you don’t use. Neighbours see new listings first."}
            </p>
            <button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push(tab === "saved" ? "/" : "/sell")}>
              {tab === "saved" ? "Browse listings" : "Sell an item"}
            </button>
          </div>
        ) : (
          <div className="nm-grid">
            {items.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                variant="compact"
                onProductClick={() => setQuickId(p.id)}
                onFavoriteClick={() => favorites.toggle(p.id)}
                onMessageClick={() => setQuickId(p.id)}
                onDeleteClick={() => deleteListing(p.id)}
                onUserClick={() => router.push(`/user/${p.userId}`)}
                isOwner={p.userId === user?.uid}
                isLoggedIn
                userProfile={null}
              />
            ))}
          </div>
        )}

        <button type="button" onClick={logOut} className="t-label-lg inline-flex min-h-10 items-center gap-2 self-start text-pa-primary md:hidden">
          <Icon name="logout" size={18} /> Log out
        </button>
      </section>

      <ItemQuickView
        product={quickProduct}
        onClose={() => setQuickId(null)}
        onMessage={(p) => {
          const qp = new URLSearchParams({ recipientId: p.userId, recipientName: p.sellerProfile?.displayName || p.seller || "Seller", productId: p.id, productTitle: p.title })
          router.push(`/messages?${qp.toString()}`)
        }}
        isSaved={quickProduct ? favorites.isFavorite(quickProduct.id) : false}
        onToggleSave={(p) => {
          const on = favorites.toggle(p.id)
          toast(on ? "Saved to your list" : "Removed from saved")
        }}
        isOwner={!!quickProduct && quickProduct.userId === user?.uid}
        onEdit={(p) => router.push(`/products/${p.id}/edit`)}
      />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="t-headline-md text-left">Edit profile</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <label className="nm-field">
              Name
              <input className="nm-input" value={edit.displayName} onChange={(e) => setEdit({ ...edit, displayName: e.target.value })} />
            </label>
            <label className="nm-field">
              Username
              <input className="nm-input" value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} />
              <span className="nm-hint">Shown to buyers instead of your name, if you add one.</span>
            </label>
            <label className="nm-field">
              Area
              <select className="nm-input" value={edit.location} onChange={(e) => setEdit({ ...edit, location: e.target.value })}>
                <option value="">Choose your area</option>
                {LOCATION_NAMES.filter((l) => l !== "All Locations").map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="nm-field">
              About you
              <textarea className="nm-input" maxLength={300} value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} />
            </label>
            {editError && <p className="nm-error">{editError}</p>}

            <div className="flex flex-col gap-2 border-t border-pa-line/50 pt-4">
              <label className="nm-field">
                New password
                <input className="nm-input" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              {passwordMsg && (
                <p className="t-body-sm" role="status">
                  {passwordMsg}
                </p>
              )}
              <button type="button" className="nm-btn nm-btn--line self-start" disabled={passwordLoading || !newPassword} onClick={changePassword}>
                {passwordLoading ? "Changing…" : "Change password"}
              </button>
            </div>
          </div>
          <DialogFooter className="flex-row flex-wrap justify-between gap-2 sm:justify-between">
            <button type="button" onClick={logOut} className="t-label-lg inline-flex min-h-10 items-center gap-2 text-pa-primary">
              <Icon name="logout" size={18} /> Log out
            </button>
            <div className="flex gap-2">
              <button type="button" className="nm-btn nm-btn--line" onClick={() => setEditOpen(false)}>
                Cancel
              </button>
              <button type="button" className="nm-btn nm-btn--dark" disabled={saving} onClick={saveProfile}>
                {saving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="t-headline-md tabular-nums">{value}</span>
      <span className="t-body-sm text-pa-variant">{label}</span>
    </div>
  )
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  )
}
