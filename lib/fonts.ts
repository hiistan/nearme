import { Fraunces, IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google"

// Near Me type system: Fraunces for headlines, Plus Jakarta Sans for body, IBM Plex Mono for small labels
export const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], weight: ["600", "700"], variable: "--pa-display", display: "swap" })
export const jakarta = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--pa-body", display: "swap" })
export const plexMono = IBM_Plex_Mono({ subsets: ["latin", "latin-ext"], weight: ["500"], variable: "--pa-mono", display: "swap" })

export const fontVariables = `${fraunces.variable} ${jakarta.variable} ${plexMono.variable}`
