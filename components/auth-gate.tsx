"use client"

import React, { useCallback, useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { onAuthStateChanged, type User } from "firebase/auth"
import { auth } from "@/app/firebase"
import { BootIntro } from "@/components/parcel-auth"
import { bootIntro } from "@/lib/boot-intro"

const AUTH_ROUTE_PREFIX = "/auth"

function isAuthRoute(pathname: string): boolean {
  return pathname === AUTH_ROUTE_PREFIX || pathname.startsWith(`${AUTH_ROUTE_PREFIX}/`)
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [isReady, setIsReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  // Load screen on every full page load: the pickup walk when signed out, the wordmark when signed in
  const [booting, setBooting] = useState(() => !bootIntro.isDone())
  const endBoot = useCallback(() => setBooting(false), [])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setIsReady(true)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (!isReady) return

    // Allow all auth pages without redirect
    if (isAuthRoute(pathname)) {
      if (user) {
        setRedirecting(true)
        router.replace("/")
      } else {
        setRedirecting(false)
      }
      return
    }

    // For non-auth pages, require authentication
    if (!user) {
      setRedirecting(true)
      router.replace("/auth/login")
      return
    }

    setRedirecting(false)
  }, [isReady, user, pathname, router])

  return (
    <>
      <GateContent isReady={isReady} redirecting={redirecting} user={user} pathname={pathname}>
        {children}
      </GateContent>
      {booting && <BootIntro access={!isReady ? "checking" : user ? "signed-in" : "signed-out"} onDone={endBoot} />}
    </>
  )
}

function GateContent({
  isReady,
  redirecting,
  user,
  pathname,
  children,
}: {
  isReady: boolean
  redirecting: boolean
  user: User | null
  pathname: string
  children: React.ReactNode
}) {
  // Prevent flashing content while auth state is resolving or redirecting
  if (!isReady || redirecting) {
    return (
      // Same cream as the pickup intro, so a signed-out load flows straight into the animation
      <div className="min-h-[100dvh] bg-[#FDF9F3]" role="status" aria-label="Loading" />
    )
  }

  // If on auth route, or authenticated, render children
  // Note: When unauthenticated on protected routes, router.replace will trigger; we still render nothing to avoid flash
  if (!user && !isAuthRoute(pathname)) {
    return null
  }

  return <>{children}</>
}
