"use client"

import React, { Suspense, useEffect, useState } from "react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { useRouter, useSearchParams } from "next/navigation"
import { auth } from "@/app/firebase"
import { ChatInterface } from "@/components/chat-interface"
import { AppShell } from "@/components/app-shell"

function MessagesContent() {
  const [user, setUser] = useState<User | null>(auth.currentUser)
  const [loading, setLoading] = useState(!auth.currentUser)
  const [threadFullScreen, setThreadFullScreen] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()

  const recipientId = searchParams.get("recipientId")
  const recipientName = searchParams.get("recipientName")
  const productId = searchParams.get("productId")
  const productTitle = searchParams.get("productTitle")

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      if (u) setUser(u)
      else router.push("/auth/login")
      setLoading(false)
    })
  }, [router])

  return (
    <AppShell active="chats" hidePhoneTabs={threadFullScreen} phoneHeader={threadFullScreen ? <span /> : undefined}>
      {/* Fill the screen under the top bar so the chat scrolls inside itself */}
      <div className={`flex ${threadFullScreen ? "h-[100dvh]" : "h-[calc(100dvh-58px-96px)]"} md:h-[calc(100vh-81px)]`}>
        {loading || !user ? (
          <div className="flex flex-1 items-center justify-center text-nm-muted">Loading chats…</div>
        ) : (
          <ChatInterface
            currentUserId={user.uid}
            currentUserName={user.displayName || user.email || "User"}
            isOpen
            onClose={() => router.push("/")}
            initialRecipientId={recipientId || undefined}
            initialRecipientName={recipientName || undefined}
            productId={productId || undefined}
            productTitle={productTitle || undefined}
            onThreadOpenChange={setThreadFullScreen}
          />
        )}
      </div>
    </AppShell>
  )
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesContent />
    </Suspense>
  )
}
