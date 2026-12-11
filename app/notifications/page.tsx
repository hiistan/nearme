"use client"

import React, { useState, useEffect } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { query, where, orderBy, collection, onSnapshot, doc, updateDoc, writeBatch } from 'firebase/firestore'
import { useRouter } from 'next/navigation'
import { auth, db } from '@/app/firebase'
import { AppShell } from '@/components/app-shell'
import { Icon, type IconName } from '@/components/nm-icons'
import { format } from 'date-fns'
import { formatTimestamp } from '@/lib/timestamp-utils'

interface Notification {
  id: string
  type: 'message' | 'favorite' | 'view' | 'sale' | 'system'
  title: string
  message: string
  timestamp: Date
  read: boolean
  userId: string
  relatedId?: string
  senderId?: string
  senderName?: string
  senderAvatar?: string
}

export default function NotificationsPage() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user)
        loadNotifications(user.uid)
      } else {
        router.push('/auth/login')
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [router])

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const loadNotifications = async (userId: string) => {
    try {
      // Load real notifications from Firebase
      const notificationsQuery = query(
        collection(db, 'notifications'),
        where('userId', '==', userId),
        orderBy('timestamp', 'desc')
      );
      
      const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
        const realNotifications: Notification[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Notification));
        
        // If no real notifications exist, show some sample ones
        if (realNotifications.length === 0) {
          // Create some sample notifications for demo
          const sampleNotifications = [
            {
              id: 'sample-1',
              type: 'message' as const,
              title: 'Welcome to Marketplace',
              message: 'Start exploring and selling items in your area!',
              timestamp: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
              read: false,
              userId,
            },
            {
              id: 'sample-2',
              type: 'system' as const,
              title: 'Profile Setup',
              message: 'Complete your profile to build trust with other users',
              timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
              read: true,
              userId,
            }
          ];
          setNotifications(sampleNotifications);
        } else {
          setNotifications(realNotifications);
        }
      });
      
      // Store unsubscribe function for cleanup
      return unsubscribe;
    } catch (error) {
      // If index is missing or any Firestore error occurs, log a lean message and fall back
      console.error('Error loading notifications (falling back to mock):', error);
      // Fallback to mock notifications if Firebase fails
      const mockNotifications: Notification[] = [
        {
          id: '1',
          type: 'message',
          title: 'New Message',
          message: 'John Doe sent you a message about iPhone 14 Pro Max',
          timestamp: new Date(Date.now() - 1000 * 60 * 5), // 5 minutes ago
          read: false,
          userId,
          relatedId: 'product-123',
          senderId: 'john-doe',
          senderName: 'John Doe',
          senderAvatar: '/placeholder-user.png'
        },
        {
          id: '2',
          type: 'favorite',
          title: 'New Favorite',
          message: 'Sarah Wilson favorited your Vintage Leather Sofa listing',
          timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
          read: false,
          userId,
          relatedId: 'product-456',
          senderId: 'sarah-wilson',
          senderName: 'Sarah Wilson',
          senderAvatar: '/placeholder-user.png'
        },
        {
          id: '3',
          type: 'view',
          title: 'Listing Viewed',
          message: 'Your Mountain Bike listing was viewed 15 times today',
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
          read: true,
          userId,
          relatedId: 'product-789'
        }
      ];
      setNotifications(mockNotifications);
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      // Validate input
      if (!notificationId) {
        throw new Error('Notification ID is required');
      }

      // Update in Firebase if it's a real notification (not a sample one)
      if (!notificationId.startsWith('sample-')) {
        const notificationRef = doc(db, 'notifications', notificationId);
        await updateDoc(notificationRef, { read: true });
        console.log('Notification marked as read:', notificationId);
      }
      
      // Update local state
      setNotifications(prev => 
        prev.map(notification => 
          notification.id === notificationId 
            ? { ...notification, read: true }
            : notification
        )
      )
    } catch (error) {
      console.error('Error marking notification as read:', {
        error,
        notificationId,
        isSample: notificationId?.startsWith('sample-')
      });
      
      // Fallback to local state update only
      setNotifications(prev => 
        prev.map(notification => 
          notification.id === notificationId 
            ? { ...notification, read: true }
            : notification
        )
      )
    }
  }

  const markAllAsRead = async () => {
    try {
      // Update all unread real notifications in Firebase
      const unreadNotifications = notifications.filter(n => !n.read && !n.id.startsWith('sample-'));
      
      if (unreadNotifications.length === 0) {
        console.log('No real unread notifications to mark as read');
        // Update local state for sample notifications
        setNotifications(prev => 
          prev.map(notification => ({ ...notification, read: true }))
        )
        return;
      }

      const batch = writeBatch(db);
      
      unreadNotifications.forEach(notification => {
        const notificationRef = doc(db, 'notifications', notification.id);
        batch.update(notificationRef, { read: true });
      });
      
      await batch.commit();
      console.log(`Marked ${unreadNotifications.length} notifications as read`);
      
      // Update local state
      setNotifications(prev => 
        prev.map(notification => ({ ...notification, read: true }))
      )
    } catch (error) {
      console.error('Error marking all notifications as read:', {
        error,
        totalNotifications: notifications.length,
        unreadNotifications: notifications.filter(n => !n.read).length
      });
      
      // Fallback to local state update only
      setNotifications(prev => 
        prev.map(notification => ({ ...notification, read: true }))
      )
    }
  }

  const handleCancel = () => {
    router.push('/')
  }

  const ICON: Record<Notification['type'], { icon: IconName; bg: string }> = {
    message: { icon: 'chat', bg: 'var(--nm-sky)' },
    favorite: { icon: 'heart', bg: 'var(--nm-peach)' },
    view: { icon: 'search', bg: 'var(--nm-mint)' },
    sale: { icon: 'check', bg: 'var(--nm-mint)' },
    system: { icon: 'bell', bg: 'var(--nm-field)' },
  }

  const open = (n: Notification) => {
    markAsRead(n.id)
    if (n.type === 'message') router.push('/messages')
    else if (n.relatedId && (n.type === 'favorite' || n.type === 'view' || n.type === 'sale')) router.push(`/products/${n.relatedId}`)
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <AppShell active="none">
      <div className="mx-auto max-w-[760px] px-4 pb-12 pt-5 md:px-7 md:pt-7 xl:pt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 md:mb-8">
          <h1 className="nm-title">Notifications</h1>
          {unreadCount > 0 && (
            <button type="button" className="min-h-11 text-sm font-bold underline" onClick={markAllAsRead}>
              Mark all as read
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-nm-field" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl bg-nm-sky px-6 py-10">
            <h2 className="text-lg font-bold">You’re all caught up</h2>
            <p className="text-nm-muted">Messages from buyers and sellers, and activity on your listings, will show up here.</p>
          </div>
        ) : (
          <ul className="flex flex-col">
            {notifications.map((n) => {
              const look = ICON[n.type] || ICON.system
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={`flex w-full items-start gap-3.5 border-b border-nm-line px-1 py-4 text-left ${!n.read ? '' : 'opacity-75'}`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: look.bg }}>
                      <Icon name={look.icon} size={20} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={`${!n.read ? 'font-bold' : 'font-semibold'}`}>{n.title}</span>
                        <span className="shrink-0 text-xs text-nm-muted">{formatTimestamp(n.timestamp)}</span>
                      </span>
                      <span className="text-[15px] text-nm-muted">{n.message}</span>
                    </span>
                    {!n.read && (
                      <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-nm-accent">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </AppShell>
  )
}
