"use client"

/*
 * Sign in / sign up: "Pickup intro & 3D package".
 * Phase 1: a short intro (someone leaves their building and walks over to pick up a parcel).
 * Phase 2: a kraft package that tilts in 3D as the mouse moves; clicking the white label printed on it
 * opens the Log in / Sign up forms. All Firebase logic lives in the page files and is passed in as handlers.
 */

import React, { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { fraunces, jakarta, plexMono } from "@/lib/fonts"
import { LOCATION_NAMES } from "@/lib/constants"
import "@/app/auth/parcel-auth.css"
import { bootIntro } from "@/lib/boot-intro"
import { NearMeSplash } from "@/components/near-me-splash"


export type AuthMode = "login" | "signup" | "reset"

export interface LoginValues {
  email: string
  password: string
}
export interface SignupValues {
  fullName: string
  area: string
  email: string
  password: string
}

interface ParcelAuthProps {
  mode: AuthMode
  onLogin?: (v: LoginValues) => Promise<void>
  onSignup?: (v: SignupValues) => Promise<void>
  onGoogle?: () => Promise<void>
  onReset?: (email: string) => Promise<void>
}

const AREAS = LOCATION_NAMES.filter((l) => l !== "All Locations")

/* ---------- small inline icons (Material Symbols look-alikes) ---------- */
type IconProps = { className?: string }
const I = {
  nearMe: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="currentColor">
      <path d="M21 3 3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
    </svg>
  ),
  arrow: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
  unfold: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 9l5-5 5 5M7 15l5 5 5-5" />
    </svg>
  ),
  login: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
    </svg>
  ),
  closeFull: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
    </svg>
  ),
  mail: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  ),
  lock: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  ),
  eye: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  eyeOff: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  ),
  turn: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="12" rx="9" ry="4" />
      <path d="M16 18.5l-1.5-2.3 2.6-.8" />
    </svg>
  ),
  hand: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 10V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3.6 15a1.5 1.5 0 0 1 2.4-1.8L9 16V11" />
    </svg>
  ),
  replay: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" />
    </svg>
  ),
  check: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12l3 3 5-6" />
    </svg>
  ),
  alert: (p: IconProps) => (
    <svg viewBox="0 0 24 24" className={p.className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5v.5" />
    </svg>
  ),
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/* ---------- shared field styles (design tokens from the supplied page) ---------- */
const inputCls =
  "w-full rounded-md bg-white border border-[#E3BDBF] py-2.5 font-[family-name:var(--pa-body)] text-[15px] leading-[22px] text-[#1C1C18] placeholder:text-[#5B4041]/60 focus:border-[#95002A] focus:ring-2 focus:ring-[#95002A]/20 focus:outline-none"
const labelText = "text-[14px] leading-5 font-semibold tracking-[0.1px] text-[#1C1C18]"
const primaryBtn =
  "w-full mt-1 inline-flex min-h-11 items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#95002A] text-white text-[14px] font-semibold tracking-[0.1px] hover:bg-[#BE123C] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
const secondaryBtn =
  "w-full inline-flex min-h-11 items-center justify-center gap-2 px-6 py-2 rounded-full bg-white text-[#1C1C18] border border-[#E3BDBF] text-[14px] font-semibold tracking-[0.1px] hover:bg-[#F7F3ED] transition-colors disabled:opacity-60"
const monoLabel = "font-[family-name:var(--pa-mono)] text-[11px] leading-4 font-medium tracking-[0.5px] uppercase"

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  withIcon,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  autoComplete: string
  withIcon?: boolean
}) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative flex items-center">
      {withIcon && <I.lock className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#5B4041]" />}
      <input
        id={id}
        type={shown ? "text" : "password"}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${inputCls} ${withIcon ? "pl-9" : "pl-2"} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#5B4041] hover:bg-[#F1EDE7]"
      >
        {shown ? <I.eyeOff className="h-[18px] w-[18px]" /> : <I.eye className="h-[18px] w-[18px]" />}
      </button>
    </div>
  )
}

/* ---------- the intro illustration (ported 1:1 from the design) ---------- */
function useNarrow() {
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)")
    const set = () => setNarrow(mq.matches)
    set()
    mq.addEventListener?.("change", set)
    return () => mq.removeEventListener?.("change", set)
  }, [])
  return narrow
}

function NeighbourhoodScene() {
  // On phones, frame the end of the walk: the pickup building and the parcel
  const narrow = useNarrow()
  return (
      <svg viewBox={narrow ? "640 190 420 350" : "0 0 1280 540"} preserveAspectRatio={narrow ? "xMidYMax meet" : "xMidYMax slice"} className="h-auto max-h-[82vh] w-full" role="img" aria-label="Person leaving a building and walking to pick up a kraft package">
      <defs>
      <linearGradient id="skyWarm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FDF9F3"/>
      <stop offset="100%" stopColor="#F7F3ED"/>
      </linearGradient>
      <linearGradient id="pouchKraft" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#EDD5B6"/>
      <stop offset="100%" stopColor="#C9A57B"/>
      </linearGradient>
      <radialGradient id="porchGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor="#FD8A42" stopOpacity="0.38"/>
      <stop offset="100%" stopColor="#FD8A42" stopOpacity="0"/>
      </radialGradient>
      </defs>

      {/* Full-Page Warm Ivory Sky */}
      <rect width="1280" height="540" fill="url(#skyWarm)"/>

      {/* Subtle Centered Background Silhouettes */}
      <g opacity="0.4" fill="#EBE8E2">
      <path d="M555 440 L555 365 L615 325 L675 365 L675 440 Z"/>
      <rect x="1030" y="345" width="110" height="95" rx="6"/>
      <path d="M100 440 L100 365 L155 325 L210 365 L210 440 Z"/>
      </g>

      {/* ORIGIN BUILDING (Left-Center, Centered Pair) */}
      <g>
      <rect x="260" y="315" width="165" height="125" rx="4" fill="#F1EDE7" stroke="#C9A57B" strokeWidth="1.5" strokeOpacity="0.5"/>
      <path d="M245 318 L342.5 252 L440 318 Z" fill="#DDDAD4" stroke="#C9A57B" strokeWidth="1.5" strokeOpacity="0.5"/>
      <rect x="285" y="345" width="42" height="38" rx="4" fill="#FDF9F3" stroke="#C9A57B" strokeWidth="1.5" strokeOpacity="0.6"/>
      <line x1="306" y1="345" x2="306" y2="383" stroke="#C9A57B" strokeWidth="1.2" strokeOpacity="0.5"/>
      <line x1="285" y1="364" x2="327" y2="364" stroke="#C9A57B" strokeWidth="1.2" strokeOpacity="0.5"/>
      <rect x="355" y="352" width="40" height="88" rx="3" fill="#31302D"/>
      <rect x="355" y="352" width="40" height="88" rx="3" fill="#9B4500" opacity="0.85" className="origin-door"/>
      <rect x="345" y="432" width="60" height="8" rx="2" fill="#DDDAD4"/>
      </g>

      {/* PICKUP SPOT BUILDING (Right-Center, Centered Pair) */}
      <g>
      <rect x="835" y="305" width="175" height="135" rx="4" fill="#F1EDE7" stroke="#C9A57B" strokeWidth="1.5" strokeOpacity="0.5"/>
      <path d="M820 308 L922.5 242 L1025 308 Z" fill="#DDDAD4" stroke="#C9A57B" strokeWidth="1.5" strokeOpacity="0.5"/>
      <path d="M855 342 L990 342 L998 360 L847 360 Z" fill="#BE123C" opacity="0.85"/>
      </g>

      {/* Pine Teal Trees */}
      <g>
      <rect x="190" y="392" width="9" height="48" rx="3" fill="#9B4500" opacity="0.45"/>
      <circle cx="194" cy="368" r="32" fill="#00524B" opacity="0.22"/>
      <circle cx="182" cy="378" r="22" fill="#00524B" opacity="0.32"/>

      <rect x="1080" y="382" width="10" height="58" rx="3" fill="#9B4500" opacity="0.5"/>
      <circle cx="1085" cy="356" r="36" fill="#00524B" opacity="0.25"/>
      <circle cx="1101" cy="366" r="26" fill="#00524B" opacity="0.35"/>
      </g>

      {/* Base Sidewalk & Porch Step */}
      <rect x="0" y="440" width="1280" height="100" fill="#EBE8E2"/>
      <line x1="0" y1="440" x2="1280" y2="440" stroke="#C9A57B" strokeWidth="2" opacity="0.55"/>
      <rect x="865" y="414" width="120" height="26" rx="4" fill="#DDDAD4" stroke="#C9A57B" strokeOpacity="0.4"/>

      {/* Warm Pickup Halo around Package */}
      <circle cx="925" cy="384" r="64" fill="url(#porchGlow)" className="pickup-halo"/>

      {/* THE PACKAGE WAITING ON THE PORCH */}
      <g className="ground-parcel">
      <ellipse cx="925" cy="412" rx="26" ry="5.5" fill="#1C1C18" opacity="0.14"/>
      <path d="M903 360 L947 360 L952 410 L898 410 Z" fill="url(#pouchKraft)" stroke="#9B4500" strokeWidth="1.2" strokeOpacity="0.45"/>
      <rect x="901" y="356" width="48" height="7" rx="2.5" fill="#C9A57B"/>
      <rect x="909" y="361" width="32" height="24" rx="2" fill="#FFFFFF"/>
      <line x1="914" y1="369" x2="936" y2="369" stroke="#BE123C" strokeWidth="2.2" strokeLinecap="round"/>
      <line x1="914" y1="376" x2="930" y2="376" stroke="#5B4041" strokeWidth="1.6" strokeLinecap="round" opacity="0.5"/>
      </g>

      {/* WALKING CHARACTER (Exits doorway at x=375, stops cleanly at x=835 before picking up) */}
      <g transform="translate(835, 190)">
      <g className="walker-group">
      <ellipse cx="0" cy="252" rx="26" ry="5" fill="#1C1C18" opacity="0.14"/>

      <g className="leg-back">
      <path d="M-4 196 L-12 246" stroke="#1C1C18" strokeWidth="11" strokeLinecap="round"/>
      <path d="M-15 247 L-2 247" stroke="#95002A" strokeWidth="6" strokeLinecap="round"/>
      </g>

      <g className="arm-back">
      <path d="M-2 146 L-18 182" stroke="#95002A" strokeWidth="9" strokeLinecap="round"/>
      </g>

      <g className="walker-body">
      <g className="leg-front">
      <path d="M4 196 L14 246" stroke="#31302D" strokeWidth="11" strokeLinecap="round"/>
      <path d="M11 247 L25 247" stroke="#95002A" strokeWidth="6" strokeLinecap="round"/>
      </g>

      <path d="M-15 138 C-15 130 15 130 16 140 L18 198 L-16 198 Z" fill="#BE123C"/>
      <path d="M-10 136 L14 188" stroke="#FD8A42" strokeWidth="3.5" strokeLinecap="round"/>

      <circle cx="2" cy="114" r="15" fill="#E6CBA8"/>
      <path d="M-13 112 C-14 96 14 94 17 110 C12 104 -4 104 -13 112 Z" fill="#1C1C18"/>

      <g className="arm-front">
      <path d="M8 144 L26 178" stroke="#95002A" strokeWidth="9" strokeLinecap="round"/>
      <circle cx="27" cy="180" r="4.5" fill="#E6CBA8"/>
      </g>
      </g>
      </g>
      </g>
      </svg>
  )
}

const PHOTO_FRONT = "/auth/package-front.webp"
const PHOTO_RIGHT = "/auth/package-angle-right.webp"
const PHOTO_LEFT = "/auth/package-angle-left.webp"
// He lifts the parcel at 3.55s and the lift ends at 4.35s; the package page comes up right then
const INTRO_MS = 4350

/** The walking-to-pickup scene: wordmark on top, the street grounded at the bottom */
function PickupIntroScene({ hidden = false }: { hidden?: boolean }) {
  return (
    <section
      aria-label="Walking to pick up a package"
      className={`intro-scene is-playing ${hidden ? "is-hidden" : ""} absolute inset-0 z-30 flex flex-col items-center justify-between overflow-hidden bg-[#FDF9F3]`}
    >
      <div className="relative z-10 flex items-center justify-center gap-2 pt-6 sm:pt-8">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#95002A] text-white shadow-sm">
          <I.nearMe className="h-5 w-5" />
        </span>
        <span className="font-[family-name:var(--pa-display)] text-[24px] font-semibold leading-[30px] tracking-[-0.15px]">near me</span>
      </div>
      <div className="flex w-full items-end justify-center pb-4 sm:pb-0">
        <NeighbourhoodScene />
      </div>
    </section>
  )
}

/**
 * The site's load screen on every full page load (refresh).
 * Signed out ("before you access the site"): the pickup walk plays, then the package page comes up.
 * Signed in: just the quick "near me" wordmark.
 * While sign-in state is still being checked, the wordmark shows.
 */
export function BootIntro({ access, onDone }: { access: "checking" | "signed-in" | "signed-out"; onDone: () => void }) {
  const [hidden, setHidden] = useState(false)
  const shownAt = useRef(Date.now())

  useEffect(() => {
    if (access === "checking") return
    const walk = access === "signed-out"
    // Wordmark: stay at least ~0.7s so it reads, then fade
    const wait = walk ? INTRO_MS : Math.max(0, 700 - (Date.now() - shownAt.current))
    const fade = setTimeout(() => {
      setHidden(true)
      bootIntro.finish()
    }, wait)
    const end = setTimeout(onDone, wait + (walk ? 480 : 320))
    return () => {
      clearTimeout(fade)
      clearTimeout(end)
    }
  }, [access, onDone])

  if (access !== "signed-out") return <NearMeSplash hidden={hidden} />
  return (
    <div className={`pa-root ${fraunces.variable} ${jakarta.variable} ${plexMono.variable} fixed inset-0 z-[100] font-[family-name:var(--pa-body)] text-[#1C1C18] antialiased`} role="status" aria-label="Loading Near Me">
      <PickupIntroScene hidden={hidden} />
    </div>
  )
}

export function ParcelAuth({ mode, onLogin, onSignup, onGoogle, onReset }: ParcelAuthProps) {
  const [phase, setPhase] = useState<"waiting" | "intro" | "package">(() => (mode === "reset" || bootIntro.isDone() ? "package" : "waiting"))
  const [introRun, setIntroRun] = useState(0)
  const [formOpen, setFormOpen] = useState(mode !== "login")
  const [tab, setTab] = useState<"login" | "signup">(mode === "signup" ? "signup" : "login")
  const [tilt, setTilt] = useState({ x: 0, y: 0 })

  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const [login, setLogin] = useState<LoginValues>({ email: "", password: "" })
  const [signup, setSignup] = useState<SignupValues>({ fullName: "", area: "", email: "", password: "" })
  const [resetEmail, setResetEmail] = useState("")

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const reveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    setPhase("package")
  }, [])

  const startIntro = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    setTilt({ x: 0, y: 0 })
    setFormOpen(false)
    setPhase("intro")
    setIntroRun((n) => n + 1) // remounts the scene so the CSS animations restart
    timer.current = setTimeout(reveal, INTRO_MS)
  }, [reveal])

  // The pickup intro itself plays as the site's load screen (see BootIntro in the auth gate).
  // The package rises as soon as that intro finishes.
  useEffect(() => {
    if (phase !== "waiting") return
    if (bootIntro.isDone()) {
      setPhase("package")
      return
    }
    return bootIntro.subscribe(() => setPhase("package"))
  }, [phase])

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  // Focus the first field when the label opens
  useEffect(() => {
    if (formOpen && phase === "package") {
      setTilt({ x: 0, y: 0 })
      const t = setTimeout(() => sheetRef.current?.querySelector<HTMLInputElement>("input, select")?.focus(), 220)
      return () => clearTimeout(t)
    }
  }, [formOpen, phase, tab])

  // Mouse-follow tilt (mouse only; touch screens just tap the label)
  const onMouseMove = (e: React.MouseEvent) => {
    if (formOpen || phase !== "package" || !stageRef.current) return
    const r = stageRef.current.getBoundingClientRect()
    const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.55)))
    const ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.55)))
    setTilt({ x: nx, y: ny })
  }
  const resetTilt = () => setTilt({ x: 0, y: 0 })

  const rotY = tilt.x * 14
  const rotX = -tilt.y * 9
  // Tilted far enough to either side: switch to that side's angled photo
  const view: "front" | "right" | "left" = formOpen || Math.abs(tilt.x) < 0.42 ? "front" : tilt.x > 0 ? "right" : "left"

  const run = async (fn: () => Promise<void>, okText: string) => {
    setBusy(true)
    setFeedback(null)
    try {
      await fn()
      setFeedback({ kind: "ok", text: okText })
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong. Try again." })
    } finally {
      setBusy(false)
    }
  }

  const switchTab = (next: "login" | "signup") => {
    setTab(next)
    setFeedback(null)
  }

  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      const next = tab === "login" ? "signup" : "login"
      switchTab(next)
      document.getElementById(`tab-${next}`)?.focus()
    }
  }

  const openLabel = () => {
    setTilt({ x: 0, y: 0 })
    setFormOpen(true)
  }
  const closeLabel = () => {
    setFormOpen(false)
    setFeedback(null)
    setTimeout(() => triggerRef.current?.focus(), 50)
  }

  // Close the open label with Escape
  useEffect(() => {
    if (!formOpen || mode === "reset") return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeLabel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [formOpen, mode])

  const tabBtn = (active: boolean) =>
    `min-h-10 py-1.5 px-4 rounded-full text-[14px] font-semibold tracking-[0.1px] transition-colors duration-150 ease-out ${
      active ? "bg-white text-[#1C1C18] shadow-sm" : "text-[#5B4041] hover:text-[#1C1C18]"
    }`

  const feedbackBanner = feedback && (
    <div
      role={feedback.kind === "error" ? "alert" : "status"}
      className={`mt-2 flex items-start gap-1.5 rounded-md border p-2 ${
        feedback.kind === "ok" ? "border-[#00524B]/30 bg-[#F1EDE7]" : "border-[#BA1A1A]/30 bg-[#FFDAD6]"
      }`}
    >
      {feedback.kind === "ok" ? <I.check className="mt-px h-[18px] w-[18px] shrink-0 text-[#00524B]" /> : <I.alert className="mt-px h-[18px] w-[18px] shrink-0 text-[#93000A]" />}
      <span className={`text-[13px] leading-[18px] ${feedback.kind === "ok" ? "text-[#1C1C18]" : "text-[#93000A]"}`}>{feedback.text}</span>
    </div>
  )

  const tall = formOpen && (tab === "signup" || mode === "reset")

  return (
    <div className={`pa-root ${fraunces.variable} ${jakarta.variable} ${plexMono.variable} font-[family-name:var(--pa-body)] bg-[#FDF9F3] text-[#1C1C18] antialiased selection:bg-[#FFDADB]`}>
      <main className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden">
        {/* PHASE 1: walking-to-pickup intro, grounded at the bottom of the screen */}
        {phase === "intro" && (
          <PickupIntroScene key={introRun} />
        )}

        {/* PHASE 2: one tilting 3D package with the white label */}
        <section
          className={`package-experience flex w-full flex-col items-center justify-center px-4 py-4 sm:px-8 sm:py-6 ${phase === "package" ? "is-ready" : "is-waiting"}`}
          aria-hidden={phase !== "package"}
          onMouseMove={onMouseMove}
          onMouseLeave={resetTilt}
        >
          <div
            ref={stageRef}
            data-form-open={formOpen}
            className={`package-stage relative flex w-full max-w-2xl select-none flex-col items-center justify-center transition-[min-height] duration-300 ${
              tall ? "min-h-[600px]" : "min-h-[360px] sm:min-h-[460px] md:min-h-[520px]"
            }`}
          >
            {/* Package photos. On phones the photo is wider than the screen so the bag stays a good size. */}
            <div
              className="package-rotor flex w-full items-center justify-center"
              style={{ transform: `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)` }}
            >
              <div className="relative aspect-[16/9] w-[640px] max-w-none shrink-0 md:w-full md:max-w-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PHOTO_FRONT} alt="Near Me welcome package, front view" draggable={false} className="package-photo absolute inset-0 h-full w-full object-contain" style={{ opacity: view === "front" ? 1 : 0 }} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PHOTO_RIGHT} alt="" draggable={false} className="package-photo pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ opacity: view === "right" ? 1 : 0 }} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PHOTO_LEFT} alt="" draggable={false} className="package-photo pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ opacity: view === "left" ? 1 : 0 }} />

                {/* Invisible button lined up with the white label printed on the package */}
                {mode !== "reset" && (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-expanded={formOpen}
                    aria-controls="label-open-sheet"
                    aria-label="Open label to log in or sign up"
                    tabIndex={formOpen ? -1 : 0}
                    onClick={(e) => {
                      e.stopPropagation()
                      openLabel()
                    }}
                    className="absolute z-20 cursor-pointer rounded-md bg-transparent transition-colors hover:bg-[#95002A]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#95002A]"
                    style={{ left: "38.5%", top: "4.5%", width: "23%", height: "35%" }}
                  />
                )}
              </div>
            </div>

            {/* The opened label: log in / sign up form */}
            <div
              id="label-open-sheet"
              ref={sheetRef}
              aria-hidden={!formOpen}
              className="label-open-sheet absolute z-30 w-full max-w-[calc(100vw-2rem)] rounded-lg border border-[#E3BDBF]/60 bg-white p-4 shadow-xl sm:max-w-sm sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className={`${monoLabel} text-[#5B4041]`}>Near me • parcel #NM-4092</span>
                {mode !== "reset" ? (
                  <button
                    type="button"
                    onClick={closeLabel}
                    tabIndex={formOpen ? 0 : -1}
                    className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full bg-[#F1EDE7] px-3 py-1 text-[13px] text-[#1C1C18] transition-colors hover:bg-[#EBE8E2]"
                  >
                    <I.closeFull className="h-4 w-4" />
                    Close
                  </button>
                ) : (
                  <Link href="/auth/login" className="inline-flex min-h-9 items-center rounded-full bg-[#F1EDE7] px-3 py-1 text-[13px] hover:bg-[#EBE8E2]">
                    Back to log in
                  </Link>
                )}
              </div>

              {mode === "reset" ? (
                <form
                  className="flex flex-col gap-2"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (onReset) run(() => onReset(resetEmail.trim()), "Check your inbox for a link to choose a new password.")
                  }}
                >
                  <h1 className="font-[family-name:var(--pa-display)] text-[24px] font-semibold leading-[30px]">Reset your password</h1>
                  <p className="mb-2 text-[13px] leading-[18px] text-[#5B4041]">Enter the email you signed up with and we’ll send you a link.</p>
                  <label className="flex w-full flex-col gap-1">
                    <span className={labelText}>Email address</span>
                    <div className="relative flex items-center">
                      <I.mail className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#5B4041]" />
                      <input type="email" required inputMode="email" autoComplete="email" placeholder="you@example.com" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} className={`${inputCls} pl-9 pr-4`} />
                    </div>
                  </label>
                  <button type="submit" className={primaryBtn} disabled={busy || !resetEmail}>
                    {busy ? "Sending…" : "Send reset link"}
                  </button>
                  {feedbackBanner}
                </form>
              ) : (
                <div className="w-full">
                  <div role="tablist" aria-label="Account access" className="mb-4 grid grid-cols-2 rounded-full bg-[#EBE8E2] p-1">
                    <button role="tab" id="tab-login" aria-selected={tab === "login"} aria-controls="panel-login" tabIndex={formOpen && tab === "login" ? 0 : -1} type="button" onKeyDown={onTabKey} onClick={() => switchTab("login")} className={tabBtn(tab === "login")}>
                      Log in
                    </button>
                    <button role="tab" id="tab-signup" aria-selected={tab === "signup"} aria-controls="panel-signup" tabIndex={formOpen && tab === "signup" ? 0 : -1} type="button" onKeyDown={onTabKey} onClick={() => switchTab("signup")} className={tabBtn(tab === "signup")}>
                      Sign up
                    </button>
                  </div>

                  {tab === "login" ? (
                    <div role="tabpanel" id="panel-login" aria-labelledby="tab-login">
                      <h1 className="sr-only">Sign in</h1>
                      <form
                        className="flex flex-col gap-2"
                        noValidate
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (onLogin) run(() => onLogin({ email: login.email.trim(), password: login.password }), "Signed in! Opening your Near Me marketplace…")
                        }}
                      >
                        <label className="flex w-full flex-col gap-1">
                          <span className={labelText}>Email address</span>
                          <div className="relative flex items-center">
                            <I.mail className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#5B4041]" />
                            <input type="email" required inputMode="email" autoComplete="email" placeholder="you@example.com" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} className={`${inputCls} pl-9 pr-4`} />
                          </div>
                        </label>
                        <div className="flex w-full flex-col gap-1">
                          <div className="flex items-center justify-between">
                            <label htmlFor="login-password" className={labelText}>
                              Password
                            </label>
                            <Link href="/auth/forgotpassword" className="text-[13px] leading-[18px] text-[#95002A] hover:underline">
                              Forgot?
                            </Link>
                          </div>
                          <PasswordInput id="login-password" value={login.password} onChange={(v) => setLogin({ ...login, password: v })} placeholder="Enter password" autoComplete="current-password" withIcon />
                        </div>
                        <button type="submit" className={primaryBtn} disabled={busy || !login.email || !login.password}>
                          {busy ? "Signing in…" : "Sign in"}
                        </button>
                        <button type="button" className={secondaryBtn} disabled={busy} onClick={() => onGoogle && run(onGoogle, "Signed in! Opening your Near Me marketplace…")}>
                          <GoogleMark />
                          Continue with Google
                        </button>
                        {feedbackBanner}
                      </form>
                    </div>
                  ) : (
                    <div role="tabpanel" id="panel-signup" aria-labelledby="tab-signup">
                      <h1 className="sr-only">Create a Near Me account</h1>
                      <form
                        className="flex flex-col gap-2"
                        noValidate
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (signup.password.length < 8) {
                            setFeedback({ kind: "error", text: "Use at least 8 characters for your password." })
                            return
                          }
                          if (onSignup)
                            run(
                              () => onSignup({ ...signup, fullName: signup.fullName.trim(), email: signup.email.trim() }),
                              "Account created! Your Near Me shop is ready."
                            )
                        }}
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex w-full flex-col gap-1">
                            <span className={labelText}>Full name</span>
                            <input type="text" required autoComplete="name" placeholder="Deniz Kaya" value={signup.fullName} onChange={(e) => setSignup({ ...signup, fullName: e.target.value })} className={`${inputCls} px-2`} />
                          </label>
                          <label className="flex w-full flex-col gap-1">
                            <span className={labelText}>Area</span>
                            <select required value={signup.area} onChange={(e) => setSignup({ ...signup, area: e.target.value })} className={`${inputCls} px-2 ${signup.area ? "" : "text-[#5B4041]/70"}`}>
                              <option value="" disabled>
                                Choose
                              </option>
                              {AREAS.map((a) => (
                                <option key={a} value={a}>
                                  {a}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <label className="flex w-full flex-col gap-1">
                          <span className={labelText}>Email address</span>
                          <input type="email" required inputMode="email" autoComplete="email" placeholder="you@example.com" value={signup.email} onChange={(e) => setSignup({ ...signup, email: e.target.value })} className={`${inputCls} px-2`} />
                        </label>
                        <div className="flex w-full flex-col gap-1">
                          <label htmlFor="signup-password" className={labelText}>
                            Create password
                          </label>
                          <PasswordInput id="signup-password" value={signup.password} onChange={(v) => setSignup({ ...signup, password: v })} placeholder="At least 8 characters" autoComplete="new-password" />
                        </div>
                        <button type="submit" className={primaryBtn} disabled={busy || !signup.fullName || !signup.area || !signup.email || !signup.password}>
                          {busy ? "Creating your account…" : "Create your account"}
                        </button>
                        <button type="button" className={secondaryBtn} disabled={busy} onClick={() => onGoogle && run(onGoogle, "Account ready! Opening your Near Me marketplace…")}>
                          <GoogleMark />
                          Sign up with Google
                        </button>
                        {feedbackBanner}
                      </form>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Replay the intro */}
          {mode !== "reset" && (
            <div className="mt-4 flex items-center justify-center">
              <button
                type="button"
                onClick={startIntro}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#F1EDE7] px-3 py-1 text-[13px] text-[#1C1C18] transition-colors hover:bg-[#EBE8E2]"
              >
                <I.replay className="h-[15px] w-[15px]" />
                Replay pickup intro
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
