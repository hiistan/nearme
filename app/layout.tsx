import "./globals.css"
import { fontVariables, jakarta } from "@/lib/fonts"
import type { Metadata, Viewport } from "next"
import { ThemeProvider } from "@components/theme-provider"
import { AuthGate } from "@/components/auth-gate"
import { ToastProvider } from "@/components/toast"

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FDF9F3",
}

export const metadata: Metadata = {
  title: "Near Me",
  description: "Buy and sell with people near you in North Cyprus",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body className={`${jakarta.className} bg-[#FDF9F3] text-[#1C1C18] antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light" enableSystem={false}>
          <ToastProvider>
            <AuthGate>
              {children}
            </AuthGate>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
