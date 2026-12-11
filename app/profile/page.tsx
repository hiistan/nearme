"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { onAuthStateChanged, updatePassword, type User } from "firebase/auth"
import { collection, deleteDoc, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { getUserDisplayName, getUserProfile, updateUserProfile, type UserProfile } from "@/lib/user-utils"
import { LOCATION_NAMES, initials } from "@/lib/constants"
import { useFavorites } from "@/lib/favorites"
import { AppShell } from "@/components/app-shell"
import { Icon } from "@/components/nm-icons"
import { ProductCard, ProductCardSkeleton, type ProductCardProduct } from "@/components/product-card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Tab = "listings" | "saved" | "settings"

function ProfileContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialTab = (searchParams.get("tab") as Tab) || "listings"
  const [tab, setTab] = useState<Tab>(["listings", "saved", "settings"].includes(initialTab) ? initialTab : "listings")

  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [listings, setListings] = useState<ProductCardProduct[]>([])
  const [saved, setSaved] = useState<ProductCardProduct[]>([])
  const [savedLoading, setSavedLoading] = useState(false)
  const favorites = useFavorites(user?.uid)

  // edit profile
  const [editOpen, setEditOpen] = useState(false)
  const [edit, setEdit] = useState({ displayName: "", username: "", location: "", bio: "" })
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState("")

  // password
  const [newPassword, setNewPassword] = useState("")
  const [passwordMsg, setPasswordMsg] = useState("")
  const [passwordLoading, setPasswordLoading] = useState(false)

  useEffect(() => {
    setTab(((searchParams.get("tab") as Tab) || "listings") as Tab)
  }, [searchParams])

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.push("/auth/login")
        return
      }
      setUser(u)
      try {
        const [p, snap] = await Promise.all([
          getUserProfile(u),
          getDocs(query(collection(db, "products"), where("userId", "==", u.uid))),
        ])
        setProfile(p)
        setListings(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProductCardProduct))
      } finally {
        setLoading(false)
      }
    })
  }, [router])

  // Load saved listings whenever the saved ids change
  const savedKey = favorites.ids.join(",")
  useEffect(() => {
    if (!user) return
    const ids = favorites.ids.slice(0, 40)
    if (ids.length === 0) {
      setSaved([])
      return
    }
    let cancelled = false
    setSavedLoading(true)
    Promise.all(ids.map((id) => getDoc(doc(db, "products", id)).catch(() => null)))
      .then((snaps) => {
        if (cancelled) return
        setSaved(snaps.filter((s) => s && s.exists()).map((s) => ({ id: s!.id, ...s!.data() }) as ProductCardProduct))
      })
      .finally(() => !cancelled && setSavedLoading(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, savedKey])

  const name = getUserDisplayName(user, profile)

  const selectTab = (t: Tab) => {
    setTab(t)
    router.replace(t === "listings" ? "/profile" : `/profile?tab=${t}`, { scroll: false })
  }

  const openEdit = () => {
    setEdit({
      displayName: profile?.displayName || user?.displayName || "",
      username: profile?.username || "",
      location: profile?.location || "",
      bio: profile?.bio || "",
    })
    setEditError("")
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
    } else {
      setEditError("Your profile wasn’t saved. Try again in a moment.")
    }
  }

  const deleteListing = async (id: string) => {
    if (!confirm("Delete this listing? This can’t be undone.")) return
    try {
      await deleteDoc(doc(db, "products", id))
      setListings((prev) => prev.filter((x) => x.id !== id))
    } catch {
      alert("The listing wasn’t deleted. Try again.")
    }
  }

  const changePassword = async () => {
    if (!auth.currentUser || newPassword.length < 6) {
      setPasswordMsg("Use at least 6 characters.")
      return
    }
    setPasswordLoading(true)
    setPasswordMsg("")
    try {
      await updatePassword(auth.currentUser, newPassword)
      setPasswordMsg("Password changed.")
      setNewPassword("")
    } catch (err: any) {
      setPasswordMsg(
        err?.code === "auth/requires-recent-login"
          ? "For your security, sign out and sign in again, then change your password."
          : "Your password wasn’t changed. Try again."
      )
    } finally {
      setPasswordLoading(false)
    }
  }

  const signOut = async () => {
    await auth.signOut()
    router.push("/auth/login")
  }

  const joined = profile?.joinedAt ? new Date(profile.joinedAt as any) : null
  const joinedText = joined && !isNaN(joined.getTime()) ? joined.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : null

  const cardHandlers = (p: ProductCardProduct) => ({
    onProductClick: () => router.push(`/products/${p.id}`),
    onFavoriteClick: () => favorites.toggle(p.id),
    onMessageClick: () => router.push(`/products/${p.id}`),
    onDeleteClick: () => deleteListing(p.id),
    onUserClick: () => router.push(`/user/${p.userId}`),
    isLoggedIn: true,
    userProfile: null,
  })

  const grid = (items: ProductCardProduct[], owner: boolean, emptyTitle: string, emptyText: string, cta?: React.ReactNode) =>
    items.length === 0 ? (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-nm-sky px-6 py-10">
        <h2 className="text-lg font-bold">{emptyTitle}</h2>
        <p className="max-w-prose text-nm-muted">{emptyText}</p>
        {cta}
      </div>
    ) : (
      <div className="nm-grid">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} {...cardHandlers(p)} isOwner={owner} isFavorited={favorites.isFavorite(p.id)} />
        ))}
      </div>
    )

  return (
    <AppShell active={tab === "saved" ? "saved" : "you"}>
      <div className="mx-auto max-w-[1200px] px-4 pb-12 pt-4 md:px-7 md:pt-7 xl:box-content xl:px-10 xl:pt-10">
        {/* Header */}
        <div className="flex flex-col items-start gap-4 rounded-[20px] bg-nm-peach p-4 md:flex-row md:items-center md:gap-6 md:p-7 xl:p-10">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-nm-ink text-[26px] font-bold text-white md:h-24 md:w-24 md:text-[32px] xl:h-28 xl:w-28 xl:text-[37px]">
            {profile?.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              initials(name)
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="flex items-center gap-2 text-[22px] font-bold md:text-[28px]">
              {loading ? <span className="h-7 w-40 animate-pulse rounded bg-white/60" /> : name}
              {profile?.verified && (
                <span title="Verified" className="text-nm-ink">
                  <Icon name="check" size={22} />
                  <span className="sr-only">Verified</span>
                </span>
              )}
            </h1>
            <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-nm-muted">
              <Icon name="pin" size={16} />
              {profile?.location || "Add your area"}
              {joinedText && <span>· On Near Me since {joinedText}</span>}
            </span>
            {profile?.bio && <p className="max-w-prose text-[15px]">{profile.bio}</p>}
            <div className="mt-2 flex gap-7">
              <div className="flex flex-col">
                <span className="text-lg font-bold md:text-[22px]">{listings.length}</span>
                <span className="text-[13px] text-nm-muted">Listings</span>
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold md:text-[22px]">{favorites.ids.length}</span>
                <span className="text-[13px] text-nm-muted">Saved</span>
              </div>
            </div>
          </div>
          <button type="button" className="nm-btn nm-btn--line self-stretch md:self-auto" onClick={openEdit}>
            Edit profile
          </button>
        </div>

        {/* Tabs */}
        <div className="nm-tabs mb-6 mt-5 md:mb-8 md:mt-7" role="tablist" aria-label="Profile">
          {(
            [
              ["listings", `My listings (${listings.length})`],
              ["saved", `Saved (${favorites.ids.length})`],
              ["settings", "Settings"],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className="nm-tab" onClick={() => selectTab(t)}>
              {label}
            </button>
          ))}
        </div>

        {tab === "listings" &&
          (loading ? (
            <div className="nm-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            grid(
              listings,
              true,
              "You haven’t listed anything yet",
              "Clear out the things you don’t use. Buyers nearby see new listings first.",
              <button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push("/sell")}>
                <Icon name="plus" size={18} strokeWidth={2.6} /> Sell an item
              </button>
            )
          ))}

        {tab === "saved" &&
          (savedLoading ? (
            <div className="nm-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            grid(
              saved,
              false,
              "Nothing saved yet",
              "Tap the heart on any card to keep it here for later.",
              <button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push("/")}>
                Browse listings
              </button>
            )
          ))}

        {tab === "settings" && (
          <div className="flex max-w-[560px] flex-col gap-8">
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-bold">Account</h2>
              <p className="text-nm-muted">Signed in as {user?.email}</p>
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-bold">Change password</h2>
              <label className="nm-field">
                New password
                <input className="nm-input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              {passwordMsg && (
                <p className="text-sm font-semibold" role="status">
                  {passwordMsg}
                </p>
              )}
              <button type="button" className="nm-btn nm-btn--dark self-start" disabled={passwordLoading || !newPassword} onClick={changePassword}>
                {passwordLoading ? "Changing…" : "Change password"}
              </button>
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-bold">Sign out</h2>
              <button type="button" className="nm-btn nm-btn--line self-start" onClick={signOut}>
                <Icon name="logout" size={20} /> Sign out
              </button>
            </section>
          </div>
        )}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="nm-title nm-title--sm text-left">Edit profile</DialogTitle>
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
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className="nm-btn nm-btn--line" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="button" className="nm-btn nm-btn--dark" disabled={saving} onClick={saveProfile}>
              {saving ? "Saving…" : "Save profile"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  )
}
