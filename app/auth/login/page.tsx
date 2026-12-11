"use client"

import type React from "react"
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth"
import { auth } from "@/app/firebase" // Make sure this file exists and is correctly configured
import { createNotification } from "@/lib/firebase-utils"

import { useState } from "react"
import { AuthLayout, GoogleMark, OrDivider } from "@/components/auth-layout"
import { Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    try {
      const result = await signInWithEmailAndPassword(auth, email, password)
      setIsLoading(false)
      
      // Create welcome notification with proper error handling
      if (result.user) {
        try {
          await createNotification({
            type: 'system',
            title: 'Welcome back!',
            message: `Welcome to Near Me, ${result.user.email || 'User'}!`,
            userId: result.user.uid
          })
          console.log('Welcome notification created for login user');
        } catch (notificationError) {
          // Don't fail login if notification creation fails
          console.error('Failed to create welcome notification:', notificationError);
          // Continue with login flow
        }
      }
      
      router.push("/")
    } catch (err) {
      setIsLoading(false);
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        typeof (err as { code: unknown }).code === "string"
      ) {
        const code = (err as { code: string; message?: string }).code;
        if (
          code === "auth/wrong-password" ||
          code === "auth/invalid-credential" ||
          code === "auth/user-not-found"
        ) {
          setError("Incorrect email or password.");
        } else if (code === "auth/invalid-email") {
          setError("Please enter a valid email address.");
        } else if (code === "auth/user-disabled") {
          setError("This account has been disabled.");
        } else {
          setError("Login failed. An unknown error occurred.");
        }
      } else {
        setError("Login failed. " + ((err as { message?: string }).message || ""));
      }
    }
  }

  const handleGoogleLogin = async () => {
    setIsLoading(true)
    setError("")
    try {
      const provider = new GoogleAuthProvider()
      const result = await signInWithPopup(auth, provider)
      localStorage.setItem("isLoggedIn", "true")
      
      // Create welcome notification with proper error handling
      if (result.user) {
        try {
          await createNotification({
            type: 'system',
            title: 'Welcome back!',
            message: `Welcome to Near Me, ${result.user.displayName || 'User'}!`,
            userId: result.user.uid
          })
          console.log('Welcome notification created for Google login user');
        } catch (notificationError) {
          // Don't fail login if notification creation fails
          console.error('Failed to create welcome notification:', notificationError);
          // Continue with login flow
        }
      }
      
      router.push("/")
    } catch (err) {
      setIsLoading(false)
      console.error('Google login error:', err)
      if (err instanceof Error) {
        setError(`Google sign-in failed: ${err.message}`)
      } else {
        setError("Google sign-in failed. Unknown error occurred.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthLayout title="Sign in" intro="Buy and sell with people near you in North Cyprus.">
      <form onSubmit={handleLogin} className="flex flex-col gap-[18px]" noValidate>
        <label className="nm-field">
          Email
          <input className="nm-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <div className="nm-field">
          <span className="flex items-center justify-between">
            <label htmlFor="password">Password</label>
            <Link href="/auth/forgotpassword" className="font-normal underline">
              Forgot password?
            </Link>
          </span>
          <div className="relative">
            <input
              id="password"
              className="nm-input pr-12"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-nm-muted"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {error && (
          <p className="nm-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="nm-btn nm-btn--dark" disabled={isLoading || !email || !password}>
          {isLoading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <OrDivider />
      <button type="button" className="nm-btn nm-btn--line" onClick={handleGoogleLogin} disabled={isLoading}>
        <GoogleMark />
        Continue with Google
      </button>
      <p className="mt-1 text-[15px]">
        New here?{" "}
        <Link href="/auth/signup" className="font-bold underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
