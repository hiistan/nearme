"use client"

import { ParcelAuth } from "@/components/parcel-auth"
import { sendReset } from "@/lib/auth-actions"

export default function ForgotPasswordPage() {
  return <ParcelAuth mode="reset" onReset={sendReset} />
}
