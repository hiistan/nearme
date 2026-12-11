"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { onAuthStateChanged, type User } from "firebase/auth"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { initials } from "@/lib/constants"
import { Icon } from "@/components/nm-icons"

export type ShellSection = "home" | "saved" | "sell" | "chats" | "you" | "none"

interface AppShellProps {
  active?: ShellSection
  children: React.ReactNode
  /** Show the search field in the top bar (desktop and tablet) */
  searchValue?: string
  onSearch?: (value: string) => void
  /** Location shown in the top bar; clicking it calls onLocationClick */
  location?: string
  onLocationClick?: () => void
  /** Hide the phone bottom tab bar (chat thread, sell form) */
  hidePhoneTabs?: boolean
  /** Replace the phone top bar with your own (e.g. back button + title) */
  phoneHeader?: React.ReactNode
}

function useCurrentUser() {
  const [user, setUser] = useState<User | null>(auth.currentUser)
  useEffect(() => onAuthStateChanged(auth, setUser), [])
  return user
}

function useUnreadNotifications(userId?: string) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!userId) return
    const q = query(collection(db, "notifications"), where("userId", "==", userId), where("read", "==", false))
    return onSnapshot(q, (snap) => setCount(snap.size), () => setCount(0))
  }, [userId])
  return count
}

const NAV: { key: ShellSection; label: string; href: string; icon: Parameters<typeof Icon>[0]["name"] }[] = [
  { key: "home", label: "Home", href: "/", icon: "home" },
  { key: "saved", label: "Saved", href: "/profile?tab=saved", icon: "heart" },
  { key: "chats", label: "Chats", href: "/messages", icon: "chat" },
  { key: "you", label: "You", href: "/profile", icon: "user" },
]

function Avatar({ user, size = 44 }: { user: User | null; size?: number }) {
  const name = user?.displayName || user?.email
  return (
    <Link
      href="/profile"
      aria-label="Your profile"
      className="flex items-center justify-center rounded-full bg-nm-peach font-bold text-nm-ink overflow-hidden shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {user?.photoURL ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
      ) : (
        initials(name)
      )}
    </Link>
  )
}

function Bell({ count }: { count: number }) {
  return (
    <Link
      href="/notifications"
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
      className="relative flex h-11 w-11 items-center justify-center text-nm-ink"
    >
      <Icon name="bell" />
      {count > 0 && <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-nm-accent" />}
    </Link>
  )
}

export function AppShell({
  active = "none",
  children,
  searchValue,
  onSearch,
  location,
  onLocationClick,
  hidePhoneTabs = false,
  phoneHeader,
}: AppShellProps) {
  const user = useCurrentUser()
  const unread = useUnreadNotifications(user?.uid)

  const locationButton = location ? (
    <button
      type="button"
      onClick={onLocationClick}
      className="flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-nm-ink"
    >
      <Icon name="pin" size={18} />
      <span className="max-w-[180px] truncate">{location}</span>
      <Icon name="down" size={16} />
    </button>
  ) : null

  return (
    <div className="min-h-screen bg-white text-nm-ink md:pl-16 xl:pl-[72px]">
      {/* Left rail: tablet and desktop */}
      <nav
        aria-label="Main"
        className="fixed inset-y-0 left-0 z-40 hidden w-16 flex-col items-center gap-3.5 bg-nm-ink py-5 md:flex xl:w-[72px]"
      >
        <Link
          href="/"
          className="pb-4 pt-2 text-[15px] font-bold tracking-[0.08em] text-white [transform:rotate(180deg)] [writing-mode:vertical-rl]"
        >
          NEAR ME
        </Link>
        {NAV.map((item) => {
          const isActive = item.key === active
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              title={item.label}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                isActive ? "bg-white text-nm-ink" : "text-white hover:bg-white/10"
              }`}
            >
              <Icon name={item.icon} />
            </Link>
          )
        })}
        <Link
          href="/sell"
          aria-label="Sell an item"
          title="Sell an item"
          className="mt-auto flex h-11 w-11 items-center justify-center rounded-full bg-nm-accent text-white"
        >
          <Icon name="plus" strokeWidth={2.6} />
        </Link>
      </nav>

      {/* Top bar: tablet and desktop */}
      <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-nm-line bg-white px-7 py-4 md:flex xl:px-10">
        {onSearch ? (
          <label className="nm-search w-[300px] xl:w-[440px]">
            <Icon name="search" size={20} className="text-nm-muted" />
            <span className="sr-only">Search Near Me</span>
            <input
              type="search"
              placeholder="Search Near Me"
              value={searchValue ?? ""}
              onChange={(e) => onSearch(e.target.value)}
            />
          </label>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-3">
          {locationButton}
          <Bell count={unread} />
          <Link href="/sell" className="nm-btn nm-btn--dark hidden xl:inline-flex">
            <Icon name="plus" size={18} strokeWidth={2.6} />
            Sell an item
          </Link>
          <Avatar user={user} />
        </div>
      </header>

      {/* Top bar: phone */}
      <div className="md:hidden">
        {phoneHeader ?? (
          <header className="flex items-center justify-between px-4 pt-3.5">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold">
              NEAR ME
              <span aria-hidden="true" className="h-0.5 w-7 bg-nm-ink" />
            </Link>
            <div className="flex items-center gap-1">
              <Bell count={unread} />
              <Avatar user={user} size={40} />
            </div>
          </header>
        )}
        {(onSearch || location) && !phoneHeader && (
          <div className="flex flex-col gap-2.5 px-4 pt-3">
            {onSearch && (
              <label className="nm-search">
                <Icon name="search" size={20} className="text-nm-muted" />
                <span className="sr-only">Search Near Me</span>
                <input
                  type="search"
                  placeholder="Search Near Me"
                  value={searchValue ?? ""}
                  onChange={(e) => onSearch(e.target.value)}
                />
              </label>
            )}
            {locationButton}
          </div>
        )}
      </div>

      <main className={hidePhoneTabs ? "" : "pb-24 md:pb-0"}>{children}</main>

      {/* Bottom tab bar: phone */}
      {!hidePhoneTabs && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-40 grid h-[76px] grid-cols-5 items-center bg-nm-ink pb-[max(10px,env(safe-area-inset-bottom))] md:hidden"
        >
          {[NAV[0], NAV[1]].map((item) => (
            <PhoneTab key={item.key} item={item} active={active === item.key} />
          ))}
          <Link
            href="/sell"
            aria-label="Sell an item"
            className="-mt-[22px] flex h-[52px] w-[52px] items-center justify-center justify-self-center rounded-full border-4 border-white bg-nm-accent text-white"
          >
            <Icon name="plus" size={24} strokeWidth={2.6} />
          </Link>
          {[NAV[2], NAV[3]].map((item) => (
            <PhoneTab key={item.key} item={item} active={active === item.key} />
          ))}
        </nav>
      )}
    </div>
  )
}

function PhoneTab({ item, active }: { item: (typeof NAV)[number]; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center gap-[3px] text-[11px] font-bold ${active ? "text-white" : "text-[#A9AEB8]"}`}
    >
      <Icon name={item.icon} />
      {item.label}
    </Link>
  )
}

/** Section heading in the design's style: bold uppercase with a short rule after it */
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

/** Back button used in phone headers */
export function PhoneBackHeader({ title, onBack, right }: { title?: React.ReactNode; onBack: () => void; right?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-2 pt-3">
      <button type="button" onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center">
        <Icon name="back" />
      </button>
      <div className="min-w-0 flex-1">{title}</div>
      {right}
    </header>
  )
}
