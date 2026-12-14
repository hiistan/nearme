"use client"

import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { auth, db } from "@/app/firebase"
import { createNotification } from "@/lib/firebase-utils"
import type { LoginValues, SignupValues } from "@/components/parcel-auth"

// Turn Firebase error codes into sentences people can act on
function friendly(err: unknown, fallback: string): Error {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : ""
  const map: Record<string, string> = {
    "auth/invalid-credential": "That email and password don’t match. Check them and try again.",
    "auth/wrong-password": "That email and password don’t match. Check them and try again.",
    "auth/user-not-found": "There’s no account with that email. Switch to Sign up to create one.",
    "auth/invalid-email": "Enter a valid email address, like you@example.com.",
    "auth/user-disabled": "This account has been disabled. Contact support to restore it.",
    "auth/email-already-in-use": "There’s already an account with that email. Switch to Log in.",
    "auth/weak-password": "Use at least 8 characters for your password.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes, or reset your password.",
    "auth/network-request-failed": "You seem to be offline. Check your connection and try again.",
    "auth/popup-closed-by-user": "The Google window was closed before you finished signing in.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
    "auth/missing-email": "Enter your email address.",
  }
  return new Error(map[code] || fallback)
}

async function welcome(uid: string, title: string, message: string) {
  try {
    await createNotification({ type: "system", title, message, userId: uid })
  } catch {
    /* a missing welcome notification shouldn't block sign-in */
  }
}

export async function loginWithEmail({ email, password }: LoginValues) {
  if (!email || !password) throw new Error("Enter your email and password.")
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password)
    await welcome(user.uid, "Welcome back!", `Good to see you again${user.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}.`)
  } catch (err) {
    throw friendly(err, "We couldn’t sign you in. Try again.")
  }
}

export async function signupWithEmail({ fullName, area, email, password }: SignupValues) {
  if (!fullName || !area || !email) throw new Error("Fill in your name, area and email.")
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password)
    const [firstName, ...rest] = fullName.split(/\s+/)
    await updateProfile(user, { displayName: fullName }).catch(() => {})
    await setDoc(doc(db, "userProfiles", user.uid), {
      firstName,
      lastName: rest.join(" "),
      email,
      displayName: fullName,
      location: area,
      uid: user.uid,
      createdAt: serverTimestamp(),
    })
    await welcome(user.uid, "Welcome to Near Me!", `Your account is ready, ${firstName}. List something or start browsing near you.`)
  } catch (err) {
    throw friendly(err, "We couldn’t create your account. Try again.")
  }
}

export async function continueWithGoogle() {
  try {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider())
    const [firstName, ...rest] = (user.displayName || "").split(/\s+/)
    await setDoc(
      doc(db, "userProfiles", user.uid),
      {
        firstName: firstName || "",
        lastName: rest.join(" "),
        email: user.email,
        displayName: user.displayName || "Near Me user",
        uid: user.uid,
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    )
    await welcome(user.uid, "Welcome to Near Me!", `You’re signed in${firstName ? `, ${firstName}` : ""}.`)
  } catch (err) {
    throw friendly(err, "Google sign-in didn’t work. Try again, or use your email.")
  }
}

export async function sendReset(email: string) {
  if (!email) throw new Error("Enter your email address.")
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (err) {
    throw friendly(err, "We couldn’t send the reset email. Try again.")
  }
}
