"use client"

import React, { useEffect, useRef, useState } from "react"

/**
 * The feed's category browser: a shopping cart that rolls in on load and means "Everything".
 * Clicking it shows everything and opens a list of the other categories under it.
 * On desktop the cart leans toward the mouse, and the mouse wheel steps through the categories.
 */
export function CategoryCart({
  categories,
  selected,
  onSelect,
  label,
}: {
  /** Every category except "All" */
  categories: string[]
  /** "All" or one of the categories */
  selected: string
  onSelect: (category: string) => void
  label: (category: string) => string
}) {
  const [open, setOpen] = useState(selected !== "All")
  const [rolling, setRolling] = useState(true)
  const [lean, setLean] = useState({ x: 0, y: 0, r: 0, flip: false })
  const cartRef = useRef<HTMLButtonElement>(null)
  const rollerRef = useRef<HTMLDivElement>(null)
  const wheelLock = useRef(false)
  const selectedRef = useRef(selected)
  selectedRef.current = selected

  useEffect(() => {
    if (selected !== "All") setOpen(true)
  }, [selected])

  // The wheel steps through categories; needs a non-passive listener so the page doesn't scroll
  useEffect(() => {
    const el = rollerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024) return
      e.preventDefault()
      if (wheelLock.current || Math.abs(e.deltaY) < 8) return
      wheelLock.current = true
      setTimeout(() => (wheelLock.current = false), 140)
      const cur = categories.indexOf(selectedRef.current)
      const dir = e.deltaY > 0 ? 1 : -1
      const next = cur === -1 ? (dir > 0 ? 0 : categories.length - 1) : (cur + dir + categories.length) % categories.length
      onSelect(categories[next])
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [categories, onSelect, open])

  const onMouseMove = (e: React.MouseEvent) => {
    const r = cartRef.current?.getBoundingClientRect()
    if (!r) return
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    setLean((prev) => ({
      x: Math.max(-16, Math.min(16, dx * 0.14)),
      y: Math.max(-12, Math.min(12, dy * 0.12)),
      r: Math.max(-6, Math.min(6, dx * 0.04)),
      // Facing the mouse: the photo faces right, so mirror it when the mouse is on the left
      flip: Math.abs(dx) > 10 ? dx < 0 : prev.flip,
    }))
  }

  const toggle = () => {
    setRolling(false)
    onSelect("All")
    setOpen((o) => !o)
  }

  return (
    <aside
      aria-label="Categories"
      onMouseMove={onMouseMove}
      onMouseLeave={() => setLean({ x: 0, y: 0, r: 0, flip: false })}
      className="flex items-center gap-3 lg:sticky lg:top-20 lg:min-h-[440px] lg:flex-col lg:justify-center lg:gap-4 lg:self-start lg:pt-8"
    >
      <button
        ref={cartRef}
        type="button"
        aria-expanded={open}
        aria-controls="category-roller"
        aria-label={open ? "Everything. Hide categories" : "Everything. Show categories"}
        aria-pressed={selected === "All"}
        title="Everything · Click to browse categories"
        onClick={toggle}
        onAnimationEnd={() => setRolling(false)}
        className={`relative flex shrink-0 items-center justify-center rounded-full transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-pa-primary ${
          rolling ? "nm-cart-roll-in" : ""
        } ${open ? "h-16 w-16 lg:h-24 lg:w-24" : "h-20 w-20 lg:h-32 lg:w-32"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/feed/cart.webp"
          alt=""
          draggable={false}
          className={`pointer-events-none select-none object-contain drop-shadow-sm transition-all duration-200 ease-out ${open ? "h-14 w-14 lg:h-20 lg:w-20" : "h-[72px] w-[72px] lg:h-28 lg:w-28"}`}
          style={{ transform: `translate3d(${lean.x.toFixed(1)}px, ${lean.y.toFixed(1)}px, 0) rotate(${lean.r.toFixed(1)}deg) scaleX(${lean.flip ? -1 : 1})` }}
        />
      </button>

      <div
        id="category-roller"
        ref={rollerRef}
        hidden={!open}
        role="tablist"
        aria-label="Categories"
        aria-orientation="vertical"
        className="-mx-1 flex min-w-0 select-none items-center gap-1 overflow-x-auto px-1 lg:mx-0 lg:w-full lg:flex-col lg:overflow-visible lg:px-0"
      >
        {categories.map((c) => {
          const on = selected === c
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onSelect(c)}
              className={`shrink-0 whitespace-nowrap px-3 py-1 text-center font-[family-name:var(--pa-display)] text-[18px] leading-6 transition-colors duration-150 ${
                on ? "font-semibold text-pa-ink" : "text-pa-outline hover:text-pa-variant"
              }`}
            >
              {label(c)}
            </button>
          )
        })}
      </div>
    </aside>
  )
}
