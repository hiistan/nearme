"use client"

import React, { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { onAuthStateChanged, type User } from "firebase/auth"
import { doc, getDoc, collection, query, where, orderBy, getDocs, addDoc, serverTimestamp } from "firebase/firestore"
import { ArrowLeft, MapPin, Star, MessageCircle, Shield } from "lucide-react"
import { formatDistanceToNow } from 'date-fns'
import { formatRelativeTime, toDate } from '@/lib/timestamp-utils'

import { auth, db } from "@/app/firebase"
import { ProductCard } from "@/components/product-card"
import { AppShell } from "@/components/app-shell"
import { initials } from "@/lib/constants"
import { getUserProducts, type Product } from "@/lib/firebase-utils"

interface UserProfile {
  id: string
  uid: string
  displayName: string
  email: string
  bio?: string
  avatar?: string
  verified: boolean
  joinedAt: Date
  location?: string
  responseTime?: string
  rating?: number
  reviewCount?: number
}

interface Review {
  id: string
  reviewerId: string
  reviewerName: string
  reviewerAvatar?: string
  rating: number
  comment: string
  createdAt: any // Firestore timestamp or Date
}

export default function UserProfilePage() {
  const params = useParams()
  const router = useRouter()
  const userId = params.id as string

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [submittingReview, setSubmittingReview] = useState(false)

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setCurrentUser(firebaseUser)
    })
    return () => unsubscribe()
  }, [])

  // Fetch user profile, products, and reviews
  useEffect(() => {
    const fetchUserData = async () => {
      if (!userId) return

      try {
        setLoading(true)
        setError(null)
        
        // Fetch user profile
        const profileRef = doc(db, 'userProfiles', userId)
        const profileSnap = await getDoc(profileRef)
        
        if (!profileSnap.exists()) {
          setError('User not found')
          return
        }
        
        const profileSnapData = profileSnap.data()
        const profileData: UserProfile = {
          id: userId,
          uid: userId,
          displayName: profileSnapData?.displayName || 'Unknown User',
          email: profileSnapData?.email || '',
          bio: profileSnapData?.bio,
          avatar: profileSnapData?.avatar,
          verified: profileSnapData?.verified || false,
          joinedAt: toDate(profileSnapData?.joinedAt) || new Date(),
          location: profileSnapData?.location,
          responseTime: profileSnapData?.responseTime,
          rating: profileSnapData?.rating || 0,
          reviewCount: profileSnapData?.reviewCount || 0
        }
        
        setProfile(profileData)
        
        // Fetch user's products with error handling
        try {
          const userProducts = await getUserProducts(userId)
          setProducts(userProducts)
        } catch (productError) {
          console.error('Error fetching user products:', productError)
          // Continue without products rather than failing entirely
          setProducts([])
        }
        
        // Fetch reviews with error handling
        try {
          const reviewsQuery = query(
            collection(db, 'userReviews'),
            where('userId', '==', userId),
            orderBy('createdAt', 'desc')
          )
          
          const reviewsSnap = await getDocs(reviewsQuery)
          const reviewsData = reviewsSnap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
          } as Review))
          
          setReviews(reviewsData)
        } catch (reviewError) {
          console.error('Error fetching reviews:', reviewError)
          // Continue without reviews rather than failing entirely
          setReviews([])
        }
        
      } catch (error: any) {
        console.error('Error fetching user data:', error)
        setError('Failed to load user profile')
      } finally {
        setLoading(false)
      }
    }

    fetchUserData()
  }, [userId])

  const handleGoBack = () => {
    router.back()
  }

  const handleMessageUser = () => {
    if (!currentUser) {
      router.push('/auth/login')
      return
    }
    
    const qp = new URLSearchParams({ recipientId: userId, recipientName: profile?.displayName || "Seller" })
    router.push(`/messages?${qp.toString()}`)
  }

  const handleProductClick = (productId: string) => {
    router.push(`/products/${productId}`)
  }

  const calculateAverageRating = (): number => {
    if (reviews.length === 0) return 0
    const total = reviews.reduce((sum, review) => sum + review.rating, 0)
    return Number((total / reviews.length).toFixed(1))
  }

  const handleSubmitReview = async () => {
    if (!currentUser || !rating || !comment.trim()) {
      return
    }

    if (currentUser.uid === userId) {
      console.log("You can't review yourself!")
      return
    }

    try {
      setSubmittingReview(true)
      
      await addDoc(collection(db, 'userReviews'), {
        userId: userId,
        reviewerId: currentUser.uid,
        reviewerName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Anonymous',
        reviewerAvatar: currentUser.photoURL || '',
        rating: rating,
        comment: comment.trim(),
        createdAt: serverTimestamp()
      })

      // Refresh reviews
      const reviewsQuery = query(
        collection(db, 'userReviews'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      )
      
      const reviewsSnap = await getDocs(reviewsQuery)
      const reviewsData = reviewsSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      } as Review))
      
      setReviews(reviewsData)
      
      // Reset form
      setRating(0)
      setComment("")
      setShowReviewForm(false)
      
    } catch (error) {
      console.error('Error submitting review:', error)
      setError('Failed to submit review. Please try again.')
    } finally {
      setSubmittingReview(false)
    }
  }

  const StarRating = ({
    rating: currentRating,
    onRatingChange,
    readOnly = false,
    size = 20,
  }: {
    rating: number
    onRatingChange?: (rating: number) => void
    readOnly?: boolean
    size?: number
  }) => (
    <div className="flex items-center gap-0.5" role={readOnly ? "img" : "radiogroup"} aria-label={readOnly ? `${currentRating} out of 5 stars` : "Your rating"}>
      {[1, 2, 3, 4, 5].map((star) =>
        readOnly ? (
          <Star key={star} width={size} height={size} className={star <= currentRating ? "fill-nm-ink text-nm-ink" : "text-[#CDD2DA]"} aria-hidden="true" />
        ) : (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === currentRating}
            aria-label={`${star} star${star > 1 ? "s" : ""}`}
            onClick={() => onRatingChange?.(star)}
            className="flex h-11 w-11 items-center justify-center"
          >
            <Star width={size} height={size} className={star <= currentRating ? "fill-nm-ink text-nm-ink" : "text-[#CDD2DA]"} aria-hidden="true" />
          </button>
        )
      )}
    </div>
  )

  if (loading) {
    return (
      <AppShell active="none">
        <div className="mx-auto max-w-[1200px] px-4 py-6 md:px-7 xl:box-content xl:px-10 xl:py-10">
          <div className="h-[200px] animate-pulse rounded-[20px] bg-nm-mint" />
        </div>
      </AppShell>
    )
  }

  if (error || !profile) {
    return (
      <AppShell active="none">
        <div className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-16">
          <h1 className="nm-title nm-title--sm">Not found</h1>
          <p className="text-nm-muted">{error || "This seller’s profile doesn’t exist."}</p>
          <button type="button" className="nm-btn nm-btn--dark" onClick={handleGoBack}>
            Go back
          </button>
        </div>
      </AppShell>
    )
  }

  const averageRating = calculateAverageRating()
  const isOwnProfile = currentUser?.uid === userId
  const joined = toDate(profile.joinedAt)

  return (
    <AppShell active={isOwnProfile ? "you" : "none"}>
      <div className="mx-auto max-w-[1200px] px-4 pb-12 pt-4 md:px-7 md:pt-7 xl:box-content xl:px-10 xl:pt-10">
        <button type="button" onClick={handleGoBack} className="mb-4 hidden min-h-11 items-center gap-1 font-bold md:flex">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Back
        </button>

        <div className="flex flex-col items-start gap-4 rounded-[20px] bg-nm-mint p-4 md:flex-row md:items-center md:gap-6 md:p-7 xl:p-10">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-nm-ink text-[26px] font-bold text-white md:h-24 md:w-24 xl:h-28 xl:w-28">
            {profile.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              initials(profile.displayName)
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="flex items-center gap-2 text-[22px] font-bold md:text-[28px]">
              {profile.displayName}
              {profile.verified && <Shield className="h-5 w-5" aria-label="Verified seller" />}
            </h1>
            <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-nm-muted">
              {profile.location && (
                <>
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  {profile.location}
                </>
              )}
              {joined && <span>{profile.location ? "· " : ""}On Near Me since {joined.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</span>}
            </span>
            {profile.bio && <p className="max-w-prose text-[15px]">{profile.bio}</p>}
            <div className="mt-2 flex gap-7">
              <div className="flex flex-col">
                <span className="text-lg font-bold md:text-[22px]">{products.length}</span>
                <span className="text-[13px] text-nm-muted">Listings</span>
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-bold md:text-[22px]">{reviews.length ? averageRating : "–"}</span>
                <span className="text-[13px] text-nm-muted">
                  Rating{reviews.length ? ` (${reviews.length})` : ""}
                </span>
              </div>
            </div>
          </div>
          {!isOwnProfile && (
            <button type="button" className="nm-btn nm-btn--dark self-stretch md:self-auto" onClick={handleMessageUser}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" /> Message
            </button>
          )}
        </div>

        <section className="mt-10">
          <h2 className="nm-title nm-title--sm mb-6 md:mb-8">Listings</h2>
          {products.length === 0 ? (
            <p className="text-nm-muted">{isOwnProfile ? "You have no listings yet." : "Nothing for sale right now."}</p>
          ) : (
            <div className="nm-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product as any}
                  onProductClick={() => handleProductClick(product.id)}
                  onFavoriteClick={() => {}}
                  onMessageClick={handleMessageUser}
                  onDeleteClick={() => {}}
                  onUserClick={() => {}}
                  isOwner={isOwnProfile}
                  isLoggedIn={!!currentUser}
                  userProfile={null}
                />
              ))}
            </div>
          )}
        </section>

        <section className="mt-12 max-w-[760px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="nm-title nm-title--sm">Reviews</h2>
            {currentUser && !isOwnProfile && !showReviewForm && (
              <button type="button" className="nm-btn nm-btn--line" onClick={() => setShowReviewForm(true)}>
                Write a review
              </button>
            )}
          </div>

          {showReviewForm && (
            <div className="mb-6 flex flex-col gap-4 rounded-2xl bg-nm-field p-5">
              <div className="nm-field">
                <span>Your rating</span>
                <StarRating rating={rating} onRatingChange={setRating} size={26} />
              </div>
              <label className="nm-field">
                What was it like buying from {profile.displayName}?
                <textarea className="nm-input" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
              </label>
              <div className="flex gap-3">
                <button type="button" className="nm-btn nm-btn--dark" disabled={!rating || !comment.trim() || submittingReview} onClick={handleSubmitReview}>
                  {submittingReview ? "Posting…" : "Post review"}
                </button>
                <button type="button" className="nm-btn nm-btn--line" onClick={() => setShowReviewForm(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {reviews.length === 0 ? (
            <p className="text-nm-muted">No reviews yet.</p>
          ) : (
            <ul className="flex flex-col">
              {reviews.map((review) => (
                <li key={review.id} className="flex gap-3.5 border-b border-nm-line py-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-nm-peach text-sm font-bold">{initials(review.reviewerName)}</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{review.reviewerName}</span>
                      <span className="text-xs text-nm-muted">{formatRelativeTime(review.createdAt)}</span>
                    </div>
                    <StarRating rating={review.rating} readOnly size={16} />
                    <p className="text-[15px]">{review.comment}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  )
}
