"use client"

import { useCallback, useEffect, useState } from "react"

// Saved listings, kept on this device per signed-in user.
// (A Firestore "favorites" collection can replace this later without changing the hook's API.)

const EVENT = "nearme:favorites"
const key = (uid?: string | null) => `nearme:favorites:${uid || "guest"}`

function read(uid?: string | null): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(key(uid))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : []
  } catch {
    return []
  }
}

function write(uid: string | null | undefined, ids: string[]) {
  try {
    window.localStorage.setItem(key(uid), JSON.stringify(ids))
  } catch {
    /* storage full or blocked: keep it in memory for this session */
  }
  window.dispatchEvent(new CustomEvent(EVENT))
}

export function useFavorites(uid?: string | null) {
  const [ids, setIds] = useState<string[]>([])

  useEffect(() => {
    setIds(read(uid))
    const sync = () => setIds(read(uid))
    window.addEventListener(EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [uid])

  const isFavorite = useCallback((id: string) => ids.includes(id), [ids])

  const toggle = useCallback(
    (id: string) => {
      const current = read(uid)
      const next = current.includes(id) ? current.filter((x) => x !== id) : [id, ...current]
      write(uid, next)
      setIds(next)
      return next.includes(id)
    },
    [uid]
  )

  return { ids, isFavorite, toggle }
}
