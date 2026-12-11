"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import { AuthLayout, GoogleMark, OrDivider } from "@/components/auth-layout"
import { Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { serverTimestamp } from "firebase/firestore";

// Import Firebase Auth & Firestore
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth"
import { setDoc, doc } from "firebase/firestore"
import { auth, db } from "@/app/firebase" // Adjust the path as needed
import { createNotification } from "@/lib/firebase-utils"

export default function SignupPage() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords don't match!")
      return
    }

    setIsLoading(true)
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      )
      // Save extra user info to Firestore
      await setDoc(doc(db, "userProfiles", userCredential.user.uid), {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        displayName: `${formData.firstName} ${formData.lastName}`,
        uid: userCredential.user.uid,
        createdAt: serverTimestamp()
      })

      // Create welcome notification with proper error handling
      try {
        await createNotification({
          type: 'system',
          title: 'Welcome to Near Me!',
          message: `Your account has been created successfully, ${formData.firstName}!`,
          userId: userCredential.user.uid
        })
        console.log('Welcome notification created for signup user');
      } catch (notificationError) {
        // Don't fail signup if notification creation fails
        console.error('Failed to create welcome notification:', notificationError);
        // Continue with signup flow
      }

      setIsLoading(false)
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
        if (code === "auth/invalid-email") {
          setError("Please enter a valid email address.");
        } else if (code === "auth/email-already-in-use") {
          setError("This email is already registered.");
        } else {
          setError((err as { message?: string }).message || "An error occurred.");
        }
      } else {
        setError("An unknown error occurred.");
      }
    }
  }

  const handleGoogleSignup = async () => {
    setIsLoading(true)
    setError("")
    try {
      const provider = new GoogleAuthProvider()
      const result = await signInWithPopup(auth, provider)
      if (result && result.user) {
        await setDoc(
          doc(db, "userProfiles", result.user.uid),
          {
            firstName: result.user.displayName?.split(" ")[0] || "",
            lastName: result.user.displayName?.split(" ")[1] || "",
            email: result.user.email,
            displayName: result.user.displayName || 'Anonymous User',
            uid: result.user.uid,
            createdAt: serverTimestamp()
          },
          { merge: true }
        )
        
        // Create welcome notification with proper error handling
        try {
          await createNotification({
            type: 'system',
            title: 'Welcome to Near Me!',
            message: `Your account has been created successfully, ${result.user.displayName || 'User'}!`,
            userId: result.user.uid
          })
          console.log('Welcome notification created for Google signup user');
        } catch (notificationError) {
          // Don't fail signup if notification creation fails
          console.error('Failed to create welcome notification:', notificationError);
          // Continue with signup flow
        }
      }
      setIsLoading(false)
      router.push("/")
    } catch (err) {
      setIsLoading(false)
      console.error('Google signup error:', err)
      if (err instanceof Error) {
        setError(`Google sign-up failed: ${err.message}`)
      } else {
        setError("An unexpected error occurred during Google sign-up.")
      }
    }
  }

  const pwField = (name: "password" | "confirmPassword", label: string, shown: boolean, toggle: () => void) => (
    <div className="nm-field">
      <label htmlFor={name}>{label}</label>
      <div className="relative">
        <input
          id={name}
          name={name}
          className="nm-input pr-12"
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          value={formData[name]}
          onChange={handleInputChange}
          required
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-nm-muted"
        >
          {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  )

  return (
    <AuthLayout title="Create account" intro="It takes a minute. Then you can sell, save and message sellers.">
      <form onSubmit={handleSignup} className="flex flex-col gap-[18px]" noValidate>
        <div className="grid grid-cols-2 gap-4">
          <label className="nm-field">
            First name
            <input className="nm-input" name="firstName" autoComplete="given-name" value={formData.firstName} onChange={handleInputChange} required />
          </label>
          <label className="nm-field">
            Last name
            <input className="nm-input" name="lastName" autoComplete="family-name" value={formData.lastName} onChange={handleInputChange} required />
          </label>
        </div>
        <label className="nm-field">
          Email
          <input className="nm-input" type="email" name="email" autoComplete="email" value={formData.email} onChange={handleInputChange} required />
        </label>
        {pwField("password", "Password", showPassword, () => setShowPassword(!showPassword))}
        {pwField("confirmPassword", "Confirm password", showConfirmPassword, () => setShowConfirmPassword(!showConfirmPassword))}
        {error && (
          <p className="nm-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="nm-btn nm-btn--dark" disabled={isLoading}>
          {isLoading ? "Creating your account…" : "Create account"}
        </button>
      </form>
      <OrDivider />
      <button type="button" className="nm-btn nm-btn--line" onClick={handleGoogleSignup} disabled={isLoading}>
        <GoogleMark />
        Continue with Google
      </button>
      <p className="mt-1 text-[15px]">
        Already have an account?{" "}
        <Link href="/auth/login" className="font-bold underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
