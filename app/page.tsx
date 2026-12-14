"use client"

import React, { Suspense, useState, useEffect, useRef } from "react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { useRouter, useSearchParams } from "next/navigation"

import { auth } from "@/app/firebase"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/app-shell"
import { useFavorites } from "@/lib/favorites"
import { Icon } from "@/components/nm-icons"
import { ItemQuickView } from "@/components/item-quick-view"
import { useToast } from "@/components/toast"

// Import hooks and utilities
import { useSocket } from "@/hooks/use-socket"
import { subscribeToProducts as subscribeToRealProducts, deleteProduct } from "@/lib/firebase-utils"
import { subscribeMockProducts } from "@/lib/mock-data-utils"
import { getUserProfile, updateUserProfile, getCurrentLocation, findClosestLocation, getLocationErrorMessage, type UserProfile } from "@/lib/user-utils"


// Import components
import { ProductCard, ProductCardSkeleton, getProductImages, type ProductCardProduct } from "@/components/product-card"
import { CategoryCart } from "@/components/category-cart"
import { CategoryBanner } from "@/components/category-banner"
import { LocationPopup } from "@/components/location-popup"

// Location data with coordinates (lat, lng)
const locationData = [
	{ name: "Lefkosa", lat: 35.1856, lng: 33.3823, region: "Central" },
	{ name: "Girne", lat: 35.3414, lng: 33.3152, region: "Northern" },
	{ name: "Famagusta", lat: 35.1264, lng: 33.9378, region: "Eastern" },
	{ name: "Iskele", lat: 35.2833, lng: 33.9167, region: "Eastern" },
	{ name: "Guzelyurt", lat: 35.2042, lng: 33.0292, region: "Western" },
	{ name: "Lapta", lat: 35.3333, lng: 33.1833, region: "Northern" },
	{ name: "Alsancak", lat: 35.3167, lng: 33.2167, region: "Northern" },
	{ name: "Catalkoy", lat: 35.35, lng: 33.3833, region: "Northern" },
	{ name: "Esentepe", lat: 35.3667, lng: 33.5167, region: "Northern" },
	{ name: "Bogaz", lat: 35.3833, lng: 33.6167, region: "Northern" },
	{ name: "Dipkarpaz", lat: 35.6, lng: 34.3833, region: "Karpaz" },
	{ name: "Yeni Iskele", lat: 35.2667, lng: 33.9333, region: "Eastern" },
]

import { LOCATION_NAMES, MARKETPLACE_CATEGORIES, formatPrice } from "@/lib/constants"

// Upper end of the price filter; at this value the filter means "any price"
const PRICE_MAX = 50000

export default function MarketplacePage() {
	return (
		<Suspense fallback={null}>
			<MarketplaceContent />
		</Suspense>
	)
}

function MarketplaceContent() {
	const searchParams = useSearchParams()
	const savedOnly = searchParams.get("saved") === "1"
	const toast = useToast()
	const [quickId, setQuickId] = useState<string | null>(null)
	const [user, setUser] = useState<User | null>(null)
	const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)
	const [isMobile, setIsMobile] = useState(false)
	const [sidebarOpen, setSidebarOpen] = useState(false)
	const [showPriceFilter, setShowPriceFilter] = useState(false)
	const [isChatOpen, setIsChatOpen] = useState(false)
	const [showLocationPopup, setShowLocationPopup] = useState(false)

	// Filter states
	const [selectedCategory, setSelectedCategory] = useState("All")
	const [selectedLocation, setSelectedLocation] = useState(() => {
		// Initialize from localStorage if available, otherwise default to "All Locations"
		if (typeof window !== 'undefined') {
			return localStorage.getItem('selectedLocation') || "All Locations"
		}
		return "All Locations"
	})
	const [searchTerm, setSearchTerm] = useState("")
	const [priceRange, setPriceRange] = useState([0, PRICE_MAX])
	const [sortBy, setSortBy] = useState("recent")

	// Pagination states
	const [currentPage, setCurrentPage] = useState(1)
	const [totalPages, setTotalPages] = useState(1)
	const itemsPerPage = 20

	// Product states
	const [products, setProducts] = useState<ProductCardProduct[]>([])
	const [productsLoading, setProductsLoading] = useState(true)
	const hasInitializedLocationRef = useRef(false)

	const router = useRouter()
	
	// Initialize socket only after user is loaded (disabled for now)
	const { socket, isConnected } = useSocket(process.env.NEXT_PUBLIC_ENABLE_SOCKET === 'true' ? user : null)

	const isLoggedIn = !!user
	const favorites = useFavorites(user?.uid)

	// Check if user is authenticated
	useEffect(() => {
		const unsubscribe = onAuthStateChanged(auth, async (user) => {
			if (user) {
				setUser(user)
				try {
					const profile = await getUserProfile(user)
					setUserProfile(profile)
				} catch (error: unknown) {
					console.error('Failed to load user profile:', error)
				}
			} else {
				setUser(null)
				setUserProfile(null)
				// Reset location popup flag when user signs out so it shows again on next sign in
				localStorage.removeItem('hasSeenLocationPopup')
				// Keep the selected location preference even after sign out
			}
			setLoading(false)
		})

		return () => unsubscribe()
	}, [])

	// Show location popup after sign in
	useEffect(() => {
		// Only show popup if user is logged in and hasn't seen it yet
		if (user && !loading) {
			const hasSeenLocationPopup = localStorage.getItem('hasSeenLocationPopup')
			if (!hasSeenLocationPopup) {
				// Small delay to ensure the page is fully loaded after sign in
				const timer = setTimeout(() => {
					setShowLocationPopup(true)
				}, 1500)
				return () => clearTimeout(timer)
			}
		}
	}, [user, loading])

	// Persist selected location to localStorage
	useEffect(() => {
		if (typeof window !== 'undefined') {
			localStorage.setItem('selectedLocation', selectedLocation)
		}
	}, [selectedLocation])

	// Add utility function to window for testing (development only)
	useEffect(() => {
		if (process.env.NODE_ENV === 'development') {
			;(window as any).resetLocationPopup = () => {
				localStorage.removeItem('hasSeenLocationPopup')
				setShowLocationPopup(true)
			}
			;(window as any).simulateSignIn = () => {
				localStorage.removeItem('hasSeenLocationPopup')
				// This will trigger the popup after a simulated sign in
				setTimeout(() => {
					setShowLocationPopup(true)
				}, 1000)
			}
			;(window as any).resetLocation = () => {
				localStorage.removeItem('selectedLocation')
				setSelectedLocation("All Locations")
			}
		}
	}, [])

	// Check mobile screen size
	useEffect(() => {
		const checkMobile = () => {
			setIsMobile(window.innerWidth < 768)
		}

		checkMobile()
		window.addEventListener('resize', checkMobile)
		return () => window.removeEventListener('resize', checkMobile)
	}, [])

	// Helper function to transform mock products to match ProductCardProduct interface
	const transformMockProducts = (mockProducts: any[]): ProductCardProduct[] => {
		return mockProducts.map(product => ({
			...product,
			userId: product.sellerId || product.userId || 'mock-user-id', // Ensure userId is always present
			sellerId: product.sellerId || product.userId || 'mock-user-id',
		}))
	}

	// Subscribe to products
	useEffect(() => {
		let unsubscribe: (() => void) | undefined

		const subscribeToProducts = async () => {
			setProductsLoading(true)
			try {
				// Try to subscribe to real products first
				unsubscribe = subscribeToRealProducts(
					(products) => {
						setProducts(products)
						setProductsLoading(false)
					}
				)
			} catch (error: unknown) {
				console.error('Error subscribing to products:', error)
				// Check if it's a permission error
				if (error instanceof Error && error.message.includes('permission-denied')) {
					console.log('Permission denied, falling back to mock products')
				}
				// Fallback to mock products with type transformation
				subscribeMockProducts((mockProducts) => {
					const transformedProducts = transformMockProducts(mockProducts)
					setProducts(transformedProducts)
					setProductsLoading(false)
				})
			}
		}

		subscribeToProducts()

		return () => {
			if (unsubscribe) {
				unsubscribe()
			}
		}
	}, [])

	// Filter and sort products
	const filteredProducts = products.filter(product => {
		const matchesCategory = selectedCategory === "All" || product.category === selectedCategory
		const matchesLocation = savedOnly || selectedLocation === "All Locations" || product.location === selectedLocation
		if (savedOnly && !favorites.ids.includes(product.id)) return false
		const matchesSearch = !searchTerm || 
			product.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			product.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
			product.category.toLowerCase().includes(searchTerm.toLowerCase())
		const matchesPrice = product.price >= priceRange[0] && (priceRange[1] >= PRICE_MAX || product.price <= priceRange[1])

		return matchesCategory && matchesLocation && matchesSearch && matchesPrice
	})

	// Helper function to get timestamp from createdAt field
	const getTimestamp = (createdAt: any): number => {
		if (!createdAt) return 0
		
		// If it's a Firebase Timestamp with toMillis method
		if (typeof createdAt.toMillis === 'function') {
			return createdAt.toMillis()
		}
		
		// If it's a Date object
		if (createdAt instanceof Date) {
			return createdAt.getTime()
		}
		
		// If it's a string date
		if (typeof createdAt === 'string') {
			return new Date(createdAt).getTime()
		}
		
		// If it's already a number (timestamp)
		if (typeof createdAt === 'number') {
			return createdAt
		}
		
		// If it has a toDate method (Firebase Timestamp)
		if (typeof createdAt.toDate === 'function') {
			return createdAt.toDate().getTime()
		}
		
		return 0
	}

	// Sort products
	const sortedProducts = [...filteredProducts].sort((a, b) => {
		switch (sortBy) {
			case "price-low":
				return a.price - b.price
			case "price-high":
				return b.price - a.price
			case "recent":
				return getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
			case "popular":
				return (b.views || 0) - (a.views || 0)
			default:
				return getTimestamp(b.createdAt) - getTimestamp(a.createdAt)
		}
	})

	// Paginate products
	const startIndex = (currentPage - 1) * itemsPerPage
	const endIndex = startIndex + itemsPerPage
	const paginatedProducts = sortedProducts.slice(startIndex, endIndex)

	// Calculate total pages
	useEffect(() => {
		setTotalPages(Math.ceil(sortedProducts.length / itemsPerPage))
		if (currentPage > Math.ceil(sortedProducts.length / itemsPerPage)) {
			setCurrentPage(1)
		}
	}, [sortedProducts.length, currentPage])

	const handlePageChange = (page: number) => {
		setCurrentPage(page)
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}

	const handleProductClick = (productId: string) => {
		setQuickId(productId)
	}

	const handleFavoriteClick = (productId: string) => {
		if (!isLoggedIn) {
			router.push('/auth/login')
			return
		}
		const nowSaved = favorites.toggle(productId)
		toast(nowSaved ? "Saved to your list" : "Removed from saved")
	}

	const handleMessageClick = (productId: string) => {
		if (!isLoggedIn) {
			router.push('/auth/login')
			return
		}
		// Find the product to get seller information
		const product = products.find(p => p.id === productId)
		if (product && product.userId !== user?.uid) {
			// Navigate to messages with conversation context
			const sellerId = product.userId
			const sellerName = product.sellerProfile?.displayName || product.sellerName || product.seller || 'Anonymous'
			const queryParams = new URLSearchParams({
				recipientId: sellerId,
				recipientName: sellerName,
				productId: productId,
				productTitle: product.title
			})
			router.push(`/messages?${queryParams.toString()}`)
		}
	}

	const handleDeleteProduct = async (productId: string) => {
		if (!user) {
			console.error('User not authenticated')
			return
		}
		
		// IMPORTANT: Replaced window.confirm with a console log.
		// For a production app, you should implement a custom modal/dialog
		// for user confirmation instead of window.confirm/alert.
		console.log('Confirming deletion for product:', productId);
		
		// Simple confirmation using confirm - you can replace with a custom modal
		const confirmed = confirm('Are you sure you want to delete this listing?')
		if (!confirmed) {
			return
		}
		
		try {
			await deleteProduct(productId, user.uid)
			console.log('Product deleted successfully')
		} catch (error: unknown) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			console.error('Failed to delete product:', errorMessage)
			setError('Failed to delete listing: ' + errorMessage)
		}
	}

	const handleUserClick = (userId: string) => {
		router.push(`/user/${userId}`)
	}

	const handleCreateListing = () => {
		if (isLoggedIn) {
			router.push('/sell')
		} else {
			router.push('/auth/login')
		}
	}

	const handleOpenChat = () => {
		if (isLoggedIn) {
			setIsChatOpen(true)
			router.push('/messages')
		} else {
			router.push('/auth/login')
		}
	}

	const handleLocationDetect = () => {
		if (!navigator.geolocation) {
			toast("This browser can’t detect your location. Pick your area instead.")
			return
		}

		navigator.geolocation.getCurrentPosition(
			(position) => {
				const { latitude, longitude } = position.coords
				console.log("Detected location:", { latitude, longitude })
				
				const closestLocation = findClosestLocation(latitude, longitude, locationData)
				setSelectedLocation(closestLocation.name)
				localStorage.setItem('selectedLocation', closestLocation.name)
				toast(`Location detected: ${closestLocation.name}`)
			},
			(error) => {
				console.error("Location detection failed:", error)
				toast(getLocationErrorMessage(error))
			},
			{
				enableHighAccuracy: true,
				timeout: 10000,
				maximumAge: 300000 // 5 minutes
			}
		)
	}

	const handleLocationSelect = (location: string) => {
		setSelectedLocation(location)
		localStorage.setItem('hasSeenLocationPopup', 'true')
		setShowLocationPopup(false)
	}

	const handleLocationPopupClose = () => {
		localStorage.setItem('hasSeenLocationPopup', 'true')
		setShowLocationPopup(false)
		// Don't reset the location when popup is closed - keep user's current selection
	}

	// Reset to first page when filters change
	useEffect(() => {
		setCurrentPage(1)
	}, [selectedCategory, selectedLocation, searchTerm, priceRange, sortBy])

	const categoryLabel = (c: string) => (c === "All" ? "Everything" : c)
	const priceFilterActive = priceRange[0] > 0 || priceRange[1] < PRICE_MAX
	const quickProduct = quickId ? products.find((p) => p.id === quickId) || null : null
	const areaLabel = selectedLocation === "All Locations" ? "All of North Cyprus" : selectedLocation

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-pa-surface" role="status" aria-label="Loading">
				<span className="t-label-sm tracking-widest text-pa-variant">Near me</span>
			</div>
		)
	}

	if (error) {
		return (
			<AppShell active="home">
				<div className="mx-auto flex max-w-md flex-col items-start gap-4 px-8 py-16">
					<h1 className="t-headline-md">Something went wrong</h1>
					<p className="text-pa-variant">{error}</p>
					<button type="button" className="nm-btn nm-btn--dark" onClick={() => { setError(null); window.location.reload() }}>
						Try again
					</button>
				</div>
			</AppShell>
		)
	}

	const listingCount = productsLoading
		? "Loading listings…"
		: `${sortedProducts.length} ${sortedProducts.length === 1 ? "listing" : "listings"}${savedOnly ? " saved" : selectedLocation === "All Locations" ? " in North Cyprus" : ` in ${selectedLocation}`}`
	const bannerImages = Array.from(new Set(sortedProducts.flatMap((p) => getProductImages(p)))).slice(0, 8)

	return (
		<AppShell
			active={savedOnly ? "saved" : "home"}
			searchValue={searchTerm}
			onSearch={setSearchTerm}
			location={areaLabel}
			areas={LOCATION_NAMES}
			onAreaSelect={(a) => {
				setSelectedLocation(a)
				localStorage.setItem("selectedLocation", a)
			}}
			onRedetect={handleLocationDetect}
		>
			<main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-start gap-4 px-4 py-6 md:px-6 lg:ml-0 lg:grid-cols-[132px_1fr] lg:gap-5 lg:pl-3">
				<CategoryCart
					categories={MARKETPLACE_CATEGORIES.filter((c) => c !== "All")}
					selected={savedOnly ? "" : selectedCategory}
					onSelect={(c) => {
						if (savedOnly) router.push("/")
						setSelectedCategory(c)
					}}
					label={categoryLabel}
				/>

				<div className="flex min-w-0 flex-col gap-4">
					<CategoryBanner
						images={bannerImages}
						eyebrow={areaLabel}
						title={savedOnly ? "Saved" : selectedCategory === "All" ? "Everything" : categoryLabel(selectedCategory)}
						count={listingCount}
					/>

					<div className="flex items-center justify-end gap-2">
						<button
							type="button"
							onClick={() => setShowPriceFilter(true)}
							className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2 transition-colors hover:bg-pa-low ${priceFilterActive ? "text-pa-primary" : "text-pa-variant"}`}
						>
							<Icon name="filter" size={18} />
							<span className="t-label-lg">{priceFilterActive ? `${formatPrice(priceRange[0])} – ${formatPrice(priceRange[1])}` : "Price"}</span>
						</button>
						<label className="inline-flex items-center">
							<span className="sr-only">Sort by</span>
							<select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="t-label-lg min-h-10 cursor-pointer rounded-xl bg-transparent px-1 text-pa-variant outline-none hover:bg-pa-low">
								<option value="recent">Newest</option>
								<option value="price-low">Price: low to high</option>
								<option value="price-high">Price: high to low</option>
								<option value="popular">Most viewed</option>
							</select>
						</label>
					</div>

				<section aria-label={savedOnly ? "Saved listings" : "Nearby listings"}>
					{productsLoading ? (
						<div className="nm-grid">
							{Array.from({ length: 8 }).map((_, i) => (
								<ProductCardSkeleton key={i} />
							))}
						</div>
					) : paginatedProducts.length > 0 ? (
						<div className="nm-grid">
							{paginatedProducts.map((product) => (
								<ProductCard
									key={product.id}
									product={product}
									onProductClick={() => handleProductClick(product.id)}
									onFavoriteClick={() => handleFavoriteClick(product.id)}
									onMessageClick={() => handleMessageClick(product.id)}
									onDeleteClick={() => handleDeleteProduct(product.id)}
									onEditClick={() => router.push(`/products/${product.id}/edit`)}
									onUserClick={() => handleUserClick(product.userId)}
									isOwner={user?.uid === product.userId}
									isLoggedIn={isLoggedIn}
									userProfile={userProfile}
									isFavorited={favorites.isFavorite(product.id)}
								/>
							))}
						</div>
					) : (
						<div className="nm-panel nm-panel--low flex flex-col items-center gap-4 p-8 text-center">
							<span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-pa-container text-pa-variant">
								<Icon name={savedOnly ? "heart" : "compassOff"} size={24} />
							</span>
							<div className="flex max-w-md flex-col gap-1">
								<h2 className="t-headline-md text-balance">{savedOnly ? "Nothing saved yet" : "No listings here yet"}</h2>
								<p className="t-body-md text-pretty text-pa-variant">
									{savedOnly
										? "Tap the heart on any listing to keep it here for later."
										: "Try another category, clear your search, or switch to all of North Cyprus to see more."}
								</p>
							</div>
							{savedOnly ? (
								<button type="button" className="nm-btn nm-btn--dark" onClick={() => router.push("/")}>
									Browse listings
								</button>
							) : (
								<div className="flex flex-wrap justify-center gap-2">
									<button
										type="button"
										className="nm-btn nm-btn--dark"
										onClick={() => {
											setSearchTerm("")
											setSelectedCategory("All")
											setPriceRange([0, PRICE_MAX])
											setSelectedLocation("All Locations")
										}}
									>
										Show all of North Cyprus
									</button>
									<button type="button" className="nm-btn nm-btn--line" onClick={handleCreateListing}>
										Sell an item
									</button>
								</div>
							)}
						</div>
					)}

					{totalPages > 1 && (
						<nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-2">
							<button type="button" className="nm-btn nm-btn--soft nm-btn--icon" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => handlePageChange(currentPage - 1)}>
								<Icon name="back" />
							</button>
							<span className="t-label-lg px-3 tabular-nums">
								{currentPage} / {totalPages}
							</span>
							<button type="button" className="nm-btn nm-btn--soft nm-btn--icon" aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => handlePageChange(currentPage + 1)}>
								<Icon name="next" />
							</button>
						</nav>
					)}
				</section>
				</div>
			</main>

			<ItemQuickView
				product={quickProduct}
				onClose={() => setQuickId(null)}
				onMessage={(p) => {
					setQuickId(null)
					handleMessageClick(p.id)
				}}
				isSaved={quickProduct ? favorites.isFavorite(quickProduct.id) : false}
				onToggleSave={(p) => handleFavoriteClick(p.id)}
				isOwner={!!quickProduct && user?.uid === quickProduct.userId}
				onEdit={(p) => router.push(`/products/${p.id}/edit`)}
			/>

			{/* Price filter */}
			<Sheet open={showPriceFilter} onOpenChange={setShowPriceFilter}>
				<SheetContent className="bg-white">
					<SheetHeader>
						<SheetTitle className="t-headline-md text-left">Price</SheetTitle>
					</SheetHeader>
					<div className="space-y-4 py-8">
						<Label htmlFor="price-range" className="t-label-lg block">
							{formatPrice(priceRange[0])} to {priceRange[1] >= PRICE_MAX ? "any price" : formatPrice(priceRange[1])}
						</Label>
						<Slider id="price-range" value={priceRange} onValueChange={setPriceRange} min={0} max={PRICE_MAX} step={250} />
						<div className="t-label-sm flex justify-between text-pa-variant">
							<span>{formatPrice(0)}</span>
							<span>{formatPrice(PRICE_MAX)}+</span>
						</div>
					</div>
					<div className="flex gap-2">
						<button type="button" className="nm-btn nm-btn--line flex-1" onClick={() => { setPriceRange([0, PRICE_MAX]); setShowPriceFilter(false) }}>
							Reset
						</button>
						<button type="button" className="nm-btn nm-btn--dark flex-1" onClick={() => setShowPriceFilter(false)}>
							Show results
						</button>
					</div>
				</SheetContent>
			</Sheet>

			<LocationPopup
				isOpen={showLocationPopup}
				onClose={handleLocationPopupClose}
				onLocationSelect={handleLocationSelect}
				locationData={locationData}
			/>
		</AppShell>
	)
}
