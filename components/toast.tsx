"use client"

import React, { createContext, useCallback, useContext, useRef, useState } from "react"
import { Icon } from "@/components/nm-icons"

const ToastContext = createContext<(message: string) => void>(() => {})

/** Small confirmation pill in the bottom-right corner ("Saved to your list", "Draft saved"). */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = useCallback((msg: string) => {
    setMessage(msg)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(null), 2400)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-24 right-4 z-[60] md:bottom-6 md:right-6">
        {message && (
          <div className="inline-flex items-center gap-2 rounded-full bg-pa-inverse px-6 py-2.5 text-pa-inverse-on shadow-lg">
            <Icon name="checkCircle" size={18} className="text-pa-inverse-primary" />
            <span className="t-body-sm">{message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
