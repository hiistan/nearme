import React from "react"
import Link from "next/link"
import { IonCart, IonHeart } from "@/components/nm-icons"

const COLLAGE = [
  { img: "/nm/shoe.svg", tab: "AIR ZOOM PEGASUS", before: "₺4,990", now: "₺2,400", bg: "var(--nm-sky)", rotate: -8, open: true },
  { img: "/nm/chair.svg", tab: "VELVET ARMCHAIR", before: "₺6,000", now: "₺3,200", bg: "var(--nm-peach)", rotate: 6, open: false },
  { img: "/nm/phones.svg", tab: "SONY WH-1000XM4", before: "₺9,500", now: "₺5,800", bg: "var(--nm-sky)", rotate: 4, open: false },
]

function DemoCard({ c, className = "" }: { c: (typeof COLLAGE)[number]; className?: string }) {
  return (
    <div className={`absolute ${className}`} style={{ transform: `rotate(${c.rotate}deg)` }} aria-hidden="true">
      <div className={`nm-card ${c.open ? "is-open" : ""}`} style={{ backgroundColor: c.bg, cursor: "default" }}>
        <div className="nm-card__img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.img} alt="" style={{ aspectRatio: "auto" }} />
        </div>
        <div className="nm-card__name">{c.tab}</div>
        <div className="nm-card__precis">
          <span className="nm-card__icon">
            <IonHeart />
          </span>
          <span>
            <span className="nm-card__preci nm-card__preci--before">{c.before}</span>
            <span className="nm-card__preci nm-card__preci--now">{c.now}</span>
          </span>
          <span className="nm-card__icon">
            <IonCart />
          </span>
        </div>
      </div>
    </div>
  )
}

export function AuthLayout({
  title,
  intro,
  children,
}: {
  title: string
  intro?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-white text-nm-ink xl:grid xl:grid-cols-2">
      {/* Card collage */}
      <div className="relative h-[260px] overflow-hidden bg-nm-mint md:h-[330px] xl:h-auto xl:min-h-screen">
        <Link href="/auth/login" className="absolute left-4 top-4 z-10 text-lg font-bold md:left-7 md:top-6 md:text-[22px] xl:left-10 xl:top-9">
          NEAR ME
        </Link>
        <DemoCard c={COLLAGE[0]} className="left-[30px] top-[36px] w-[160px] md:left-[80px] md:top-[40px] md:w-[220px] xl:left-[8%] xl:top-[12%] xl:w-[250px]" />
        <DemoCard c={COLLAGE[1]} className="left-[200px] top-[56px] w-[160px] md:left-[310px] md:top-[70px] md:w-[220px] xl:left-[52%] xl:top-[22%] xl:w-[250px]" />
        <DemoCard c={COLLAGE[2]} className="hidden md:block md:left-[540px] md:top-[40px] md:w-[220px] xl:left-[12%] xl:top-[56%] xl:w-[250px]" />
      </div>

      {/* Form */}
      <div className="flex justify-center px-4 py-6 md:px-7 md:py-10 xl:items-center xl:px-12">
        <div className="flex w-full max-w-[400px] flex-col gap-[18px]">
          <div className="flex flex-col gap-2">
            <h1 className="nm-title">{title}</h1>
            {intro && <p className="text-nm-muted">{intro}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-sm text-nm-muted">
      <span className="h-px flex-1 bg-nm-line" />
      or
      <span className="h-px flex-1 bg-nm-line" />
    </div>
  )
}

export function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
