"use client"

import React, { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { onAuthStateChanged, signOut, type User } from "firebase/auth"
import { collection, doc, limit, onSnapshot, orderBy, query, where, writeBatch } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { initials } from "@/lib/constants"
import { formatTimestamp } from "@/lib/timestamp-utils"
import { Icon } from "@/components/nm-icons"
import { useToast } from "@/components/toast"

export type ShellSection = "home" | "saved" | "sell" | "chats" | "you" | "none"

interface AppShellProps {
  active?: ShellSection
  children: React.ReactNode
  /** Search field in the top bar */
  searchValue?: string
  onSearch?: (value: string) => void
  /** Current area shown in the location pill; the pill opens the area switcher */
  location?: string
  areas?: string[]
  onAreaSelect?: (area: string) => void
  onRedetect?: () => void
  /** Content under the top bar inside the sticky header (e.g. category tabs) */
  subheader?: React.ReactNode
  /** Hide the phone bottom tab bar (chat thread, forms) */
  hidePhoneTabs?: boolean
  /** Replace the phone top bar */
  phoneHeader?: React.ReactNode
}

interface Update {
  id: string
  title: string
  message?: string
  read: boolean
  timestamp?: unknown
  type?: string
  relatedId?: string
}

function useCurrentUser() {
  const [user, setUser] = useState<User | null>(auth.currentUser)
  useEffect(() => onAuthStateChanged(auth, setUser), [])
  return user
}

/** Latest updates for the bell popover */
function useUpdates(userId?: string) {
  const [items, setItems] = useState<Update[]>([])
  useEffect(() => {
    if (!userId) return
    const q = query(collection(db, "notifications"), where("userId", "==", userId), orderBy("timestamp", "desc"), limit(6))
    return onSnapshot(
      q,
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Update, "id">) }))),
      () => setItems([])
    )
  }, [userId])
  return items
}

/** Whether any conversation has unread messages for this user */
function useUnreadChats(userId?: string) {
  const [unread, setUnread] = useState(false)
  useEffect(() => {
    if (!userId) return
    const q = query(collection(db, "conversations"), where("participants", "array-contains", userId))
    return onSnapshot(
      q,
      (snap) => setUnread(snap.docs.some((d) => ((d.data().unreadCount || {})[userId] || 0) > 0)),
      () => setUnread(false)
    )
  }, [userId])
  return unread
}

/** Close a popover on outside click or Escape */
function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("pointerdown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])
  return { open, setOpen, ref }
}

const RAIL: { key: ShellSection; label: string; href: string; icon: "home" | "heart" | "chat" }[] = [
  { key: "home", label: "Home feed", href: "/", icon: "home" },
  { key: "saved", label: "Saved items", href: "/?saved=1", icon: "heart" },
  { key: "chats", label: "Messages", href: "/messages", icon: "chat" },
]

export function AppShell({
  active = "none",
  children,
  searchValue,
  onSearch,
  location,
  areas,
  onAreaSelect,
  onRedetect,
  subheader,
  hidePhoneTabs = false,
  phoneHeader,
}: AppShellProps) {
  const user = useCurrentUser()
  const updates = useUpdates(user?.uid)
  const unreadChats = useUnreadChats(user?.uid)
  const router = useRouter()
  const toast = useToast()
  const loc = usePopover()
  const bell = usePopover()
  const hasUnreadUpdates = updates.some((u) => !u.read)

  const markAllRead = async () => {
    const unread = updates.filter((u) => !u.read)
    bell.setOpen(false)
    if (!unread.length) return
    try {
      const batch = writeBatch(db)
      unread.forEach((u) => batch.update(doc(db, "notifications", u.id), { read: true }))
      await batch.commit()
      toast("All updates marked as read")
    } catch {
      toast("Couldn’t mark updates as read. Try again.")
    }
  }

  const openUpdate = (u: Update) => {
    bell.setOpen(false)
    if (u.type === "message") router.push("/messages")
    else if (u.relatedId) router.push(`/products/${u.relatedId}`)
    else router.push("/notifications")
  }

  const logOut = async () => {
    await signOut(auth)
    router.push("/auth/login")
  }

  const searchField = onSearch && (
    <label className="nm-search">
      <Icon name="search" size={20} />
      <span className="sr-only">Search Near Me</span>
      <input type="search" placeholder="Search Near Me" value={searchValue ?? ""} onChange={(e) => onSearch(e.target.value)} />
    </label>
  )

  const locationControl = location && (
    <div className="relative" ref={loc.ref}>
      <button
        type="button"
        aria-expanded={loc.open}
        aria-controls="location-popover"
        onClick={() => {
          bell.setOpen(false)
          loc.setOpen((o) => !o)
        }}
        className="inline-flex min-h-10 items-center gap-1 rounded-xl px-2 py-1.5 transition-colors hover:bg-pa-low"
      >
        <Icon name="pin" size={18} className="text-pa-tertiary" />
        <span className="t-label-lg max-w-[170px] truncate">{location}</span>
        <Icon name="down" size={18} className="text-pa-variant" />
      </button>
      {loc.open && (
        <div id="location-popover" className="absolute right-0 z-40 mt-2 w-[min(320px,calc(100vw-32px))] rounded-2xl border border-pa-line bg-white p-4 shadow-lg">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="t-title-md">Your area</span>
            {onRedetect && (
              <button
                type="button"
                onClick={() => {
                  loc.setOpen(false)
                  onRedetect()
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-pa-container px-2 py-1 text-pa-tertiary transition-colors hover:bg-pa-high"
              >
                <Icon name="gps" size={16} />
                <span className="t-label-sm">Re-detect</span>
              </button>
            )}
          </div>
          <span className="t-body-sm text-pa-variant">Switch area</span>
          <div className="mt-2 grid max-h-[280px] grid-cols-2 gap-1 overflow-y-auto">
            {(areas || []).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  onAreaSelect?.(a)
                  loc.setOpen(false)
                  toast(`Showing listings in ${a === "All Locations" ? "all of North Cyprus" : a}`)
                }}
                className={`rounded-xl border bg-pa-low px-2 py-2 text-left transition-colors hover:bg-pa-container ${
                  (a === "All Locations" ? "All of North Cyprus" : a) === location ? "border-pa-primary/40" : "border-transparent"
                }`}
              >
                <span className="t-body-sm">{a === "All Locations" ? "All of North Cyprus" : a}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  const bellControl = (
    <div className="relative" ref={bell.ref}>
      <button
        type="button"
        aria-label={hasUnreadUpdates ? "Updates, some unread" : "Updates"}
        aria-expanded={bell.open}
        aria-controls="updates-popover"
        onClick={() => {
          loc.setOpen(false)
          bell.setOpen((o) => !o)
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-pa-low"
      >
        <Icon name="bell" size={20} />
        {hasUnreadUpdates && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-pa-primary" />}
      </button>
      {bell.open && (
        <div id="updates-popover" className="absolute right-0 z-40 mt-2 flex w-[min(288px,calc(100vw-32px))] flex-col gap-2 rounded-2xl border border-pa-line bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="t-title-md">Updates</span>
            {hasUnreadUpdates && (
              <button type="button" onClick={markAllRead} className="min-h-8 text-pa-primary hover:underline">
                <span className="t-label-sm">Mark read</span>
              </button>
            )}
          </div>
          {updates.length === 0 ? (
            <p className="t-body-sm py-2 text-pa-variant">Nothing new. Messages and activity on your listings show up here.</p>
          ) : (
            updates.slice(0, 4).map((u) => (
              <button key={u.id} type="button" onClick={() => openUpdate(u)} className="rounded-xl bg-pa-low p-2 text-left transition-colors hover:bg-pa-container">
                <p className={`t-body-sm ${u.read ? "" : "font-semibold"}`}>{u.title}</p>
                {u.timestamp ? <span className="t-label-sm text-pa-variant">{formatTimestamp(u.timestamp as never)}</span> : null}
              </button>
            ))
          )}
          <Link href="/notifications" onClick={() => bell.setOpen(false)} className="t-label-lg pt-1 text-center text-pa-primary hover:underline">
            See all updates
          </Link>
        </div>
      )}
    </div>
  )

  const avatar = (size: number) => (
    <div className="group/profile relative">
      <Link
        href="/profile"
        aria-label="Your profile"
        className="inline-flex items-center justify-center overflow-hidden rounded-full bg-pa-kraft text-pa-ink transition-colors hover:bg-pa-kraft-lid"
        style={{ width: size, height: size }}
      >
        {user?.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.photoURL} alt="" className="h-full w-full object-cover" />
        ) : user ? (
          <span className="t-label-lg">{initials(user.displayName || user.email)}</span>
        ) : (
          <Icon name="user" size={20} />
        )}
      </Link>
      {/* Log out appears under the avatar on hover or keyboard focus */}
      <div className="pointer-events-none absolute right-0 z-50 w-40 pt-1 opacity-0 transition-opacity group-focus-within/profile:pointer-events-auto group-focus-within/profile:opacity-100 group-hover/profile:pointer-events-auto group-hover/profile:opacity-100">
        <div className="flex flex-col gap-1 rounded-2xl border border-pa-line bg-white p-1 shadow-lg">
          <Link href="/profile" className="inline-flex min-h-10 w-full items-center gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-pa-low">
            <Icon name="user" size={18} />
            <span className="t-label-lg">Your profile</span>
          </Link>
          <button type="button" onClick={logOut} className="inline-flex min-h-10 w-full items-center gap-2 rounded-xl px-2 py-2 text-pa-primary transition-colors hover:bg-pa-surface-variant/40">
            <Icon name="logout" size={18} />
            <span className="t-label-lg">Log out</span>
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-pa-surface text-pa-ink">
      {/* Left vertical rail (tablet and desktop) */}
      <aside className="sticky top-0 z-40 hidden h-screen w-16 shrink-0 flex-col items-center gap-8 self-start bg-pa-inverse py-6 text-pa-inverse-on md:flex">
        <Link href="/" aria-label="Near Me home" className="rounded py-2">
          <span className="nm-vertical t-label-sm tracking-widest">Near me</span>
        </Link>
        <nav className="flex flex-1 flex-col items-center gap-4" aria-label="Primary navigation">
          {RAIL.map((item) => {
            const on = item.key === active
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-label={item.label}
                aria-current={on ? "page" : undefined}
                title={item.label}
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                  on ? "bg-white text-pa-ink shadow-sm" : "text-pa-inverse-on/75 hover:bg-pa-ink/20 hover:text-pa-inverse-on"
                }`}
              >
                <Icon name={item.icon} size={20} />
                {item.key === "chats" && unreadChats && !on && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-pa-primary-c" />}
              </Link>
            )
          })}
        </nav>

        {/* Profile at the foot of the rail; Log out opens beside it on hover or keyboard focus */}
        <div className="group/rail-profile relative mt-auto flex items-center">
          <Link
            href="/profile"
            aria-label="Your profile"
            aria-current={active === "you" ? "page" : undefined}
            title="Your profile"
            className={`inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl transition-colors ${
              active === "you" ? "bg-white text-pa-ink shadow-sm" : "text-pa-inverse-on/75 hover:bg-pa-ink/20 hover:text-pa-inverse-on"
            }`}
          >
            <Icon name="user" size={20} />
          </Link>
          <div className="pointer-events-none absolute bottom-0 left-full z-50 pl-2 opacity-0 transition-opacity group-focus-within/rail-profile:pointer-events-auto group-focus-within/rail-profile:opacity-100 group-hover/rail-profile:pointer-events-auto group-hover/rail-profile:opacity-100">
            <div className="w-32 rounded-2xl border border-pa-line bg-white p-1 shadow-lg">
              <button type="button" onClick={logOut} className="inline-flex min-h-10 w-full items-center gap-2 rounded-xl px-2 py-2 text-pa-primary transition-colors hover:bg-pa-surface-variant/40">
                <Icon name="logout" size={18} />
                <span className="t-label-lg">Log out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (tablet and desktop) */}
        <header className="sticky top-0 z-30 hidden border-b border-pa-line/50 bg-pa-surface md:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-8 py-2">
            <div className="min-w-64 max-w-md flex-1">{searchField}</div>
            <div className="flex items-center gap-4">
              {locationControl}
              {bellControl}
              <Link
                href="/sell"
                aria-label="Sell an item"
                title="Sell an item"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-pa-primary text-white transition-colors hover:bg-pa-primary-c active:scale-[0.98]"
              >
                <Icon name="plus" size={20} />
              </Link>
            </div>
          </div>
          {subheader && <div className="mx-auto max-w-7xl px-8">{subheader}</div>}
        </header>

        {/* Top bar (phone) */}
        <div className="sticky top-0 z-30 border-b border-pa-line/50 bg-pa-surface md:hidden">
          {phoneHeader ?? (
            <div className="flex flex-col gap-2 px-4 pb-2 pt-3">
              <div className="flex items-center justify-between gap-2">
                <Link href="/" className="t-label-sm tracking-widest">
                  Near me
                </Link>
                <div className="flex items-center gap-1">
                  {locationControl}
                  {bellControl}
                  {avatar(36)}
                </div>
              </div>
              {searchField}
            </div>
          )}
          {subheader && !phoneHeader && <div className="px-4">{subheader}</div>}
        </div>

        <div className={`flex flex-1 flex-col ${hidePhoneTabs ? "" : "pb-20 md:pb-0"}`}>{children}</div>
      </div>

      {/* Bottom tab bar (phone) */}
      {!hidePhoneTabs && (
        <nav
          aria-label="Primary navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid h-[68px] grid-cols-5 items-center bg-pa-inverse pb-[max(6px,env(safe-area-inset-bottom))] text-pa-inverse-on md:hidden"
        >
          <PhoneTab href="/" label="Home" icon="home" on={active === "home"} />
          <PhoneTab href="/?saved=1" label="Saved" icon="heart" on={active === "saved"} />
          <Link href="/sell" aria-label="Sell an item" className="inline-flex h-11 w-11 items-center justify-center justify-self-center rounded-full bg-pa-primary text-white">
            <Icon name="plus" size={22} />
          </Link>
          <PhoneTab href="/messages" label="Chats" icon="chat" on={active === "chats"} dot={unreadChats} />
          <PhoneTab href="/profile" label="You" icon="user" on={active === "you"} />
        </nav>
      )}
    </div>
  )
}

function PhoneTab({ href, label, icon, on, dot }: { href: string; label: string; icon: "home" | "heart" | "chat" | "user"; on: boolean; dot?: boolean }) {
  return (
    <Link href={href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 ${on ? "text-white" : "text-pa-inverse-on/70"}`}>
      <span className={`inline-flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-white/15" : ""}`}>
        <Icon name={icon} size={20} />
      </span>
      <span className="t-label-sm normal-case tracking-normal">{label}</span>
      {dot && !on && <span className="absolute right-[30%] top-0.5 h-2 w-2 rounded-full bg-pa-primary-c" />}
    </Link>
  )
}

/** Section heading: Fraunces, uppercase, with a short rule after it */
export function SectionTitle({
  children,
  as: Tag = "h1",
  small = false,
  className = "",
}: {
  children: React.ReactNode
  as?: "h1" | "h2" | "h3"
  small?: boolean
  className?: string
}) {
  return <Tag className={`nm-title ${small ? "nm-title--sm" : ""} ${className}`}>{children}</Tag>
}

/** Back button header used on phones */
export function PhoneBackHeader({ title, onBack, right }: { title?: React.ReactNode; onBack: () => void; right?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-2 py-2">
      <button type="button" onClick={onBack} aria-label="Back" className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-pa-low">
        <Icon name="back" />
      </button>
      <div className="min-w-0 flex-1">{title}</div>
      {right}
    </header>
  )
}
