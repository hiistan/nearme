import "./globals.css"
import { Open_Sans } from "next/font/google"
import type { Metadata, Viewport } from "next"
import { ThemeProvider } from "@components/theme-provider"
import { AuthGate } from "@/components/auth-gate"

const openSans = Open_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#161616",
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
    <html lang="en" className={openSans.variable} suppressHydrationWarning>
      <body className={openSans.className}>
        <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light" enableSystem={false}>
          <AuthGate>
            {children}
          </AuthGate>
        </ThemeProvider>
      </body>
    </html>
  )
}
