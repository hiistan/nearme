"use client"

import React, { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Textarea } from './ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { PhotoUpload } from './photo-upload';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import {
  Send, 
  User,
  MoreVertical,
  Search,
  ArrowLeft,
  Camera,
  MessageCircle,
  Download,
  FileText,
  Home
} from 'lucide-react';
import { format } from 'date-fns';
import { formatTimestamp } from '@/lib/timestamp-utils';
import { 
  createConversation, 
  getUserConversations, 
  subscribeToConversations,
  subscribeToMessages,
  sendMessage,
  markMessagesAsRead,
  type Conversation,
  type Message 
} from '@/lib/firebase-utils';
import { getUserProfile, type UserProfile } from '@/lib/user-utils';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/app/firebase';
import { formatPrice, initials } from '@/lib/constants';

interface ChatInterfaceProps {
  currentUserId: string;
  currentUserName: string;
  isOpen: boolean;
  onClose: () => void;
  initialConversationId?: string;
  initialRecipientId?: string;
  initialRecipientName?: string;
  productId?: string;
  productTitle?: string;
  /** Called with true when a single chat fills the phone screen (so the page can hide its tab bar) */
  onThreadOpenChange?: (open: boolean) => void;
}

export function ChatInterface({
  currentUserId,
  currentUserName,
  isOpen,
  onClose,
  initialConversationId,
  initialRecipientId,
  initialRecipientName,
  productId,
  productTitle,
  onThreadOpenChange
}: ChatInterfaceProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showConversationsList, setShowConversationsList] = useState(true);
  const [userProfiles, setUserProfiles] = useState<{[userId: string]: UserProfile}>({});
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
      if (window.innerWidth >= 768) {
        setShowConversationsList(true);
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Auto hide conversations list on mobile when conversation is selected
  useEffect(() => {
    if (isMobile && selectedConversation) {
      setShowConversationsList(false);
    }
  }, [isMobile, selectedConversation]);

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  };

  // Alternative scroll method for better compatibility
  const scrollToBottomForce = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  // Initialize conversation if recipient is provided
  useEffect(() => {
    const initializeConversation = async () => {
      if (initialRecipientId && initialRecipientName && !initialConversationId) {
        try {
          const conversation = await createConversation(
            [currentUserId, initialRecipientId],
            {
              [currentUserId]: currentUserName,
              [initialRecipientId]: initialRecipientName
            },
            productId,
            productTitle
          );
          setSelectedConversation(conversation.id);
        } catch (error) {
          console.error('Failed to create conversation:', error);
        }
      }
    };

    if (isOpen) {
      initializeConversation();
    }
  }, [initialRecipientId, initialRecipientName, currentUserId, currentUserName, productId, productTitle, initialConversationId, isOpen]);

  // Subscribe to conversations
  useEffect(() => {
    if (!isOpen || !currentUserId) return;

    const unsubscribe = subscribeToConversations(currentUserId, (conversations) => {
      setConversations(conversations);
      
      // Load user profiles for participants
      const userIds = new Set<string>();
      conversations.forEach(conv => {
        conv.participants.forEach(id => {
          if (id !== currentUserId) {
            userIds.add(id);
          }
        });
      });

      // Load profiles for users we don't have yet
      Array.from(userIds).forEach(async (userId) => {
        if (!userProfiles[userId]) {
          try {
            // We need to get user profile somehow - for now we'll use participant names from conversation
            // In a real app, you'd have a users collection or get this from auth
          } catch (error) {
            console.error('Failed to load user profile:', error);
          }
        }
      });
    });

    return unsubscribe;
  }, [isOpen, currentUserId, userProfiles]);

  // Subscribe to messages for selected conversation
  useEffect(() => {
    if (!selectedConversation) return;

    const unsubscribe = subscribeToMessages(selectedConversation, (messages) => {
      setMessages(messages);
      // Use setTimeout to ensure DOM has updated before scrolling
      setTimeout(() => {
        scrollToBottom();
        scrollToBottomForce();
      }, 100);
      
      // Mark messages as read
      markMessagesAsRead(selectedConversation, currentUserId);
    });

    return unsubscribe;
  }, [selectedConversation, currentUserId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        scrollToBottom();
        scrollToBottomForce();
      }, 100);
    }
  }, [messages.length]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    setLoading(true);
    try {
      await sendMessage(
        selectedConversation,
        currentUserId,
        currentUserName,
        newMessage.trim()
      );
      setNewMessage('');
      // Scroll after sending message
      setTimeout(() => {
        scrollToBottom();
        scrollToBottomForce();
      }, 100);
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoto = async (photos: any[]) => {
    if (photos.length === 0 || !selectedConversation) return;

    setLoading(true);
    try {
      for (const photo of photos) {
        await sendMessage(
          selectedConversation,
          currentUserId,
          currentUserName,
          'Photo',
          'image',
          photo.url
        );
      }
      setShowPhotoUpload(false);
      // Scroll after sending photos
      setTimeout(() => {
        scrollToBottom();
        scrollToBottomForce();
      }, 100);
    } catch (error) {
      console.error('Failed to send photo:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };
  
  // Function to export chat as text file for proof
  const exportChatAsText = () => {
    if (!selectedConversation || messages.length === 0) return;
    
    // Get conversation details
    const conv = conversations.find(c => c.id === selectedConversation);
    if (!conv) return;
    
    const otherParticipantName = Object.entries(conv.participantNames)
      .find(([id]) => id !== currentUserId)?.[1] || 'Unknown';
    
    // Format the chat content
    let content = `Chat with ${otherParticipantName}\n`;
    content += `Exported on ${new Date().toLocaleString()}\n`;
    if (conv.productTitle) {
      content += `About: ${conv.productTitle}\n`;
    }
    content += `\n----- CONVERSATION -----\n\n`;
    
    // Add messages
    messages.forEach(msg => {
      const sender = msg.senderId === currentUserId ? 'You' : otherParticipantName;
      let timestamp = 'Unknown time';
      try {
        if (msg.timestamp) {
          timestamp = formatTimestamp(msg.timestamp, 'MMM d, yyyy h:mm a');
        }
      } catch (error) {
        console.warn('Error formatting timestamp for export', error);
      }
      
      content += `[${timestamp}] ${sender}: `;
      
      if (msg.type === 'image') {
        content += `[PHOTO: ${msg.photoUrl || 'No URL'}]`;
        if (msg.content !== 'Photo') {
          content += ` - ${msg.content}`;
        }
      } else {
        content += msg.content;
      }
      
      content += '\n';
    });
    
    // Create and download the file
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-${otherParticipantName.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleBackToConversations = () => {
    setShowConversationsList(true);
    if (isMobile) {
      setSelectedConversation(null);
    }
  };

  const handleSelectConversation = (conversationId: string) => {
    setSelectedConversation(conversationId);
    if (isMobile) {
      setShowConversationsList(false);
    }
  };

  const filteredConversations = conversations.filter(conv => {
    if (!searchTerm) return true;
    const otherParticipantName = Object.entries(conv.participantNames)
      .find(([id]) => id !== currentUserId)?.[1] || '';
    return (
      otherParticipantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.productTitle?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.lastMessage?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const selectedConv = conversations.find(conv => conv.id === selectedConversation);
  const otherParticipant = selectedConv ? 
    Object.entries(selectedConv.participantNames).find(([id]) => id !== currentUserId) : null;

  // Listing the conversation is about (shown as a strip above the messages)
  const [threadProduct, setThreadProduct] = useState<{ id: string; title: string; price?: number; originalPrice?: number; image?: string } | null>(null);
  useEffect(() => {
    const pid = selectedConv?.productId;
    if (!pid) {
      setThreadProduct(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'products', pid))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const d = snap.data() as any;
        setThreadProduct({
          id: snap.id,
          title: d.title,
          price: d.price,
          originalPrice: d.originalPrice,
          image: d.images?.[0] || d.image || d.photos?.[0]?.url,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedConv?.productId]);

  const threadOpen = !!selectedConversation && (!isMobile || !showConversationsList);
  useEffect(() => {
    onThreadOpenChange?.(isMobile && threadOpen);
  }, [isMobile, threadOpen, onThreadOpenChange]);

  if (!isOpen) return null;

  const otherName = (conv: Conversation) =>
    Object.entries(conv.participantNames).find(([id]) => id !== currentUserId)?.[1] || 'Unknown';

  const AVATAR_BG = ['var(--nm-peach)', 'var(--nm-sky)', 'var(--nm-mint)'];

  const list = (
    <div className={`flex min-h-0 flex-col ${isMobile ? 'w-full' : 'w-[280px] shrink-0 border-r border-nm-line xl:w-[340px]'}`}>
      <div className="flex flex-col gap-3 px-4 pb-3 pt-5">
        <h1 className="nm-title nm-title--sm">Chats</h1>
        <label className="nm-search h-11">
          <Search className="h-[18px] w-[18px] text-nm-muted" aria-hidden="true" />
          <span className="sr-only">Search chats</span>
          <input type="search" placeholder="Search chats" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="px-4 py-10 text-nm-muted">
            <p className="font-bold text-nm-ink">{searchTerm ? 'No chats match your search' : 'No chats yet'}</p>
            <p className="mt-1 text-sm">{searchTerm ? 'Try a name or an item.' : 'Message a seller from any listing and the chat will appear here.'}</p>
          </div>
        ) : (
          filteredConversations.map((conversation, i) => {
            const name = otherName(conversation);
            const unreadCount = conversation.unreadCount?.[currentUserId] || 0;
            const active = selectedConversation === conversation.id;
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => handleSelectConversation(conversation.id)}
                aria-current={active ? 'true' : undefined}
                className={`flex w-full items-center gap-3 border-b border-nm-line px-4 py-3.5 text-left ${active ? 'bg-nm-field' : 'hover:bg-[#F8F9FB]'}`}
              >
                <span
                  className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full text-sm font-bold"
                  style={{ backgroundColor: AVATAR_BG[i % 3] }}
                >
                  {initials(name)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex justify-between gap-2">
                    <span className="truncate font-bold">{name}</span>
                    {conversation.lastMessageTime && (
                      <span className="shrink-0 text-xs text-nm-muted">{formatTimestamp(conversation.lastMessageTime, 'MMM d')}</span>
                    )}
                  </span>
                  {conversation.productTitle && <span className="truncate text-[13px] text-nm-muted">{conversation.productTitle}</span>}
                  <span className={`truncate text-sm ${unreadCount ? 'font-bold' : ''}`}>{conversation.lastMessage || 'No messages yet'}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-nm-accent px-1.5 text-[11px] font-bold text-white">
                    <span className="sr-only">Unread: </span>
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  const thread = selectedConv ? (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-nm-line px-4 py-3">
        {isMobile && (
          <button type="button" onClick={handleBackToConversations} aria-label="Back to chats" className="-ml-2 flex h-11 w-11 items-center justify-center">
            <ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
        )}
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-nm-peach text-sm font-bold">
          {initials(otherParticipant?.[1])}
        </span>
        <span className="min-w-0 flex-1 truncate font-bold">{otherParticipant?.[1] || 'Unknown'}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Chat options" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-nm-field">
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={exportChatAsText}>
              <Download className="mr-2 h-4 w-4" /> Save chat as a text file
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {(threadProduct || selectedConv.productTitle) && (
        <a
          href={selectedConv.productId ? `/products/${selectedConv.productId}` : undefined}
          className="mx-4 mt-3 flex items-center gap-3 rounded-[14px] bg-nm-mint p-2.5"
        >
          <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-white p-1">
            {threadProduct?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={threadProduct.image} alt="" className="h-full w-full object-contain mix-blend-multiply" />
            ) : (
              <MessageCircle className="h-5 w-5 text-nm-muted" aria-hidden="true" />
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-bold">{threadProduct?.title || selectedConv.productTitle}</span>
            {typeof threadProduct?.price === 'number' && (
              <span className="text-sm">
                {typeof threadProduct.originalPrice === 'number' && threadProduct.originalPrice > threadProduct.price && (
                  <span className="mr-1.5 text-nm-accent">{formatPrice(threadProduct.originalPrice)}</span>
                )}
                <b>{formatPrice(threadProduct.price)}</b>
              </span>
            )}
          </span>
        </a>
      )}

      <div ref={messagesContainerRef} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-5" aria-live="polite">
        {messages.length === 0 && (
          <p className="m-auto max-w-xs text-center text-sm text-nm-muted">Say hello and ask anything about the item. Agree on a safe, public place to meet.</p>
        )}
        {messages.map((message) => {
          const mine = message.senderId === currentUserId;
          return (
            <div
              key={message.id}
              className={`max-w-[78%] px-3.5 py-2.5 leading-[1.45] ${
                mine ? 'self-end rounded-[16px_16px_4px_16px] bg-nm-ink text-white' : 'self-start rounded-[16px_16px_16px_4px] bg-nm-sky text-nm-ink'
              }`}
            >
              {message.type === 'image' && message.photoUrl ? (
                <button type="button" onClick={() => window.open(message.photoUrl, '_blank')} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={message.photoUrl} alt="Photo sent in chat" className="max-h-64 rounded-xl object-cover" />
                </button>
              ) : (
                <span className="whitespace-pre-wrap break-words">{message.content}</span>
              )}
              <span className="mt-1 block text-[11px] opacity-70">{message.timestamp ? formatTimestamp(message.timestamp, 'h:mm a') : 'Sending…'}</span>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex items-end gap-2.5 border-t border-nm-line px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <button type="button" onClick={() => setShowPhotoUpload(true)} aria-label="Send a photo" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl hover:bg-nm-field">
          <Camera className="h-[22px] w-[22px]" aria-hidden="true" />
        </button>
        <label className="flex min-h-12 flex-1 items-center rounded-xl bg-nm-field px-3.5">
          <span className="sr-only">Write a message</span>
          <textarea
            rows={1}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Write a message"
            className="max-h-32 w-full resize-none bg-transparent py-3 text-base outline-none"
          />
        </label>
        <button
          type="button"
          onClick={handleSendMessage}
          disabled={!newMessage.trim() || loading}
          aria-label="Send"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-nm-ink text-white disabled:opacity-40"
        >
          <Send className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  ) : (
    <div className="hidden flex-1 flex-col items-center justify-center gap-2 px-6 text-center md:flex">
      <p className="text-lg font-bold">Pick a chat</p>
      <p className="max-w-xs text-nm-muted">Choose a conversation on the left, or message a seller from any listing.</p>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 w-full bg-white">
      {(!isMobile || showConversationsList || !selectedConversation) && list}
      {(!isMobile || (selectedConversation && !showConversationsList)) && thread}

      <Dialog open={showPhotoUpload} onOpenChange={setShowPhotoUpload}>
        <DialogContent className="w-[90vw] max-w-md">
          <DialogHeader>
            <DialogTitle>Send photos</DialogTitle>
          </DialogHeader>
          <PhotoUpload onPhotosUploaded={handleSendPhoto} userId={currentUserId} maxFiles={5} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
