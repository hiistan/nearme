"use client"

import React, { useEffect, useState } from "react"

/** Dark picture banner over the feed. It steps through photos from the listings in view every 2.5 seconds. */
export function CategoryBanner({ images, eyebrow, title, count }: { images: string[]; eyebrow: string; title: string; count: string }) {
  const [index, setIndex] = useState(0)
  const key = images.join("|")

  useEffect(() => {
    setIndex(0)
    if (images.length < 2) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const t = setInterval(() => setIndex((i) => (i + 1) % images.length), 2500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <section className="relative h-56 overflow-hidden rounded-3xl border border-pa-line/40 bg-pa-inverse md:h-80">
      {images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          loading={i === 0 ? "eager" : "lazy"}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ opacity: i === index ? 0.85 : 0 }}
        />
      ))}
      <div className="absolute inset-0 flex flex-col items-start justify-end gap-3 bg-gradient-to-r from-pa-inverse/90 via-pa-inverse/55 to-transparent px-6 pb-6 sm:flex-row sm:items-center sm:justify-between sm:pb-0">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="t-label-sm text-pa-inverse-primary">{eyebrow}</span>
          <h1 className="t-headline-lg text-balance text-pa-inverse-on">{title}</h1>
        </div>
        <span className="t-body-sm rounded-full bg-pa-inverse/70 px-4 py-1.5 tabular-nums text-pa-inverse-on" aria-live="polite">
          {count}
        </span>
      </div>
    </section>
  )
}
