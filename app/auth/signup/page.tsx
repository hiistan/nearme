"use client"

import { useRouter } from "next/navigation"
import { ParcelAuth } from "@/components/parcel-auth"
import { continueWithGoogle, loginWithEmail, signupWithEmail } from "@/lib/auth-actions"

export default function SignupPage() {
  const router = useRouter()
  const done = () => setTimeout(() => router.push("/"), 900)

  return (
    <ParcelAuth
      mode="signup"
      onLogin={async (v) => {
        await loginWithEmail(v)
        done()
      }}
      onSignup={async (v) => {
        await signupWithEmail(v)
        done()
      }}
      onGoogle={async () => {
        await continueWithGoogle()
        done()
      }}
    />
  )
}
