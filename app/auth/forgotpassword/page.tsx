"use client"

import { useState } from "react"
import { sendPasswordResetEmail } from "firebase/auth"
import { auth } from "@/app/firebase"
import { AuthLayout } from "@/components/auth-layout"
import Link from "next/link"


export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage("")
    setError("")
    setLoading(true)

    try {
      await sendPasswordResetEmail(auth, email)
      setMessage("Password reset email sent. Check your inbox.")
    } catch (err) {
      const errorCode = (err as { code?: string })?.code
      if (errorCode === "auth/user-not-found") {
        setError("No account found with this email.")
      } else if (errorCode === "auth/invalid-email") {
        setError("Please enter a valid email.")
      } else {
        setError("Failed to send reset email.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Reset password" intro="Enter the email you signed up with. We’ll send you a link to choose a new password.">
      <form onSubmit={handleReset} className="flex flex-col gap-[18px]" noValidate>
        <label className="nm-field">
          Email
          <input className="nm-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {message && (
          <p className="rounded-xl bg-nm-mint px-4 py-3 text-[15px] font-semibold" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="nm-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="nm-btn nm-btn--dark" disabled={loading || !email}>
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="text-[15px]">
        Remembered it?{" "}
        <Link href="/auth/login" className="font-bold underline">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
