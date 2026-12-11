export const MARKETPLACE_CATEGORIES = [
  "All",
  "Electronics",
  "Furniture",
  "Sports",
  "Clothing",
  "Books",
  "Home & Garden",
  "Automotive",
  "Other",
]

export const LOCATION_NAMES = [
  "All Locations",
  "Lefkosa",
  "Girne",
  "Famagusta",
  "Iskele",
  "Guzelyurt",
  "Lapta",
  "Alsancak",
  "Catalkoy",
  "Esentepe",
  "Bogaz",
  "Dipkarpaz",
  "Yeni Iskele",
]



// Currency used across the app (North Cyprus trades in Turkish lira)
export const CURRENCY_SYMBOL = "₺"

export function formatPrice(value: number | string | undefined | null): string {
  const n = typeof value === "string" ? Number(value) : value
  if (n === undefined || n === null || Number.isNaN(n)) return ""
  return `${CURRENCY_SYMBOL}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
}

// Max length of the short name shown on the card's black vertical tab
export const SHORT_NAME_MAX = 18

// Short name for the card tab: the seller's own, or the title cut at a word boundary
export function cardShortName(title: string, shortName?: string): string {
  const source = (shortName || title || "").trim()
  if (source.length <= SHORT_NAME_MAX) return source.toUpperCase()
  const cut = source.slice(0, SHORT_NAME_MAX + 1)
  const lastSpace = cut.lastIndexOf(" ")
  const trimmed = lastSpace > 8 ? cut.slice(0, lastSpace) : source.slice(0, SHORT_NAME_MAX)
  return trimmed.replace(/[,\-–:;]+$/, "").toUpperCase()
}

export function initials(name?: string | null): string {
  if (!name) return "?"
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}
