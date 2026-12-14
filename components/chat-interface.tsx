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
  Home,
  Copy,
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

  const sendText = async (text: string) => {
    if (!text.trim() || !selectedConversation) return;

    setLoading(true);
    try {
      await sendMessage(
        selectedConversation,
        currentUserId,
        currentUserName,
        text.trim()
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

  const handleSendMessage = () => sendText(newMessage);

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

  // Listing the conversation is about (shown in the thread header)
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
          image: d.images?.[0] || d.photos?.[0]?.url || (d.image && !String(d.image).includes('placeholder') ? d.image : undefined),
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

  // Export transcript dialog
  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const otherName = (conv: Conversation) =>
    Object.entries(conv.participantNames).find(([id]) => id !== currentUserId)?.[1] || 'Unknown';

  const transcript = (() => {
    if (!selectedConv) return '';
    const name = otherName(selectedConv);
    const lines = [
      'Near Me chat transcript',
      `Exported ${new Date().toLocaleString()}`,
      ...(threadProduct || selectedConv.productTitle
        ? [`Item: ${threadProduct?.title || selectedConv.productTitle}${typeof threadProduct?.price === 'number' ? ` (${formatPrice(threadProduct.price)})` : ''}`]
        : []),
      `With: ${name}`,
      '---',
      ...messages.map((m) => {
        let t = '';
        try {
          t = m.timestamp ? formatTimestamp(m.timestamp, 'MMM d, h:mm a') : '';
        } catch {}
        const who = m.senderId === currentUserId ? 'You' : name;
        const body = m.type === 'image' ? `[photo] ${m.photoUrl || ''}` : m.content;
        return `[${t}] ${who}: ${body}`;
      }),
    ];
    return lines.join('\n');
  })();

  const QUICK_REPLIES = ['Is this still available?', 'Can I pick up today?', 'Where should we meet?'];

  const list = (
    <div className={`nm-panel nm-panel--low flex min-h-0 flex-col gap-4 p-4 ${isMobile ? 'flex-1 rounded-none border-0 bg-pa-surface' : 'md:col-span-5 lg:col-span-4'}`}>
      <div className="flex items-center justify-between border-b border-pa-line/50 pb-2">
        <h1 className="nm-title nm-title--sm">Chats</h1>
        <span className="t-label-sm text-pa-variant">{conversations.length} active</span>
      </div>
      <label className="nm-search">
        <Search className="h-[18px] w-[18px]" aria-hidden="true" />
        <span className="sr-only">Search chats</span>
        <input type="search" placeholder="Search chats" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
      </label>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="px-2 py-8 text-pa-variant">
            <p className="t-label-lg text-pa-ink">{searchTerm ? 'No chats match your search' : 'No chats yet'}</p>
            <p className="t-body-sm mt-1">{searchTerm ? 'Try a name or an item.' : 'Message a seller from any listing and the chat appears here.'}</p>
          </div>
        ) : (
          filteredConversations.map((conversation) => {
            const name = otherName(conversation);
            const unreadCount = conversation.unreadCount?.[currentUserId] || 0;
            const active = selectedConversation === conversation.id;
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => handleSelectConversation(conversation.id)}
                aria-current={active ? 'true' : undefined}
                className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                  active ? 'border-pa-primary/40 bg-white shadow-sm' : 'border-transparent hover:bg-pa-container'
                }`}
              >
                <span className="t-label-lg inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pa-kraft">{initials(name)}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center justify-between gap-1">
                    <span className={`t-label-lg truncate ${unreadCount ? '' : 'font-semibold'}`}>{name}</span>
                    {conversation.lastMessageTime && <span className="t-label-sm shrink-0 text-pa-variant">{formatTimestamp(conversation.lastMessageTime, 'MMM d')}</span>}
                  </span>
                  {conversation.productTitle && <span className="t-body-sm truncate text-pa-tertiary">{conversation.productTitle}</span>}
                  <span className={`t-body-sm line-clamp-1 ${unreadCount ? 'font-semibold text-pa-ink' : 'text-pa-variant'}`}>{conversation.lastMessage || 'No messages yet'}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-pa-primary px-1.5 text-[11px] font-bold text-white">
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
    <div className={`flex min-h-0 flex-col justify-between overflow-hidden bg-white ${isMobile ? 'flex-1' : 'nm-panel md:col-span-7 lg:col-span-8'}`}>
      {/* Thread header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-pa-line/50 bg-pa-low/50 px-4 py-4 md:px-6">
        <div className="flex min-w-0 items-center gap-4">
          {isMobile && (
            <button type="button" onClick={handleBackToConversations} aria-label="Back to chats" className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-pa-container">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <span className="t-label-lg inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pa-kraft">{initials(otherParticipant?.[1])}</span>
          <div className="flex min-w-0 flex-col">
            <span className="t-title-md truncate">{otherParticipant?.[1] || 'Unknown'}</span>
            <span className="t-label-sm text-pa-tertiary">{selectedConv.productTitle ? 'About a listing' : 'Direct message'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(threadProduct || selectedConv.productTitle) && (
            <a
              href={selectedConv.productId ? `/products/${selectedConv.productId}` : undefined}
              className="inline-flex max-w-[260px] items-center gap-2 rounded-xl border border-pa-line/60 bg-white px-4 py-1.5 transition-colors hover:border-pa-primary/50"
            >
              {threadProduct?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={threadProduct.image} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
              ) : (
                <MessageCircle className="h-5 w-5 shrink-0 text-pa-variant" aria-hidden="true" />
              )}
              <span className="flex min-w-0 flex-col text-left">
                <span className="t-body-sm truncate">{threadProduct?.title || selectedConv.productTitle}</span>
                {typeof threadProduct?.price === 'number' && <span className="t-label-sm normal-case tabular-nums text-pa-primary">{formatPrice(threadProduct.price)}</span>}
              </span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            disabled={messages.length === 0}
            className="inline-flex min-h-10 items-center gap-1 rounded-full bg-pa-container px-4 py-2 transition-colors hover:bg-pa-high disabled:opacity-50"
          >
            <Download className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="t-label-lg">Export chat</span>
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4 md:p-6" aria-live="polite">
        {messages.length === 0 && (
          <p className="t-body-md m-auto max-w-xs text-center text-pa-variant">Say hello and ask anything about the item. Agree to meet somewhere public.</p>
        )}
        {messages.map((message) => {
          const mine = message.senderId === currentUserId;
          return (
            <div key={message.id} className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[min(28rem,85%)] rounded-2xl px-4 py-2 ${mine ? 'bg-pa-primary text-white' : 'bg-pa-container text-pa-ink'}`}>
                {message.type === 'image' && message.photoUrl ? (
                  <button type="button" onClick={() => window.open(message.photoUrl, '_blank')} className="block py-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={message.photoUrl} alt="Photo sent in chat" className="max-h-64 rounded-xl object-cover" />
                  </button>
                ) : (
                  <p className="t-body-md whitespace-pre-wrap break-words">{message.content}</p>
                )}
              </div>
              <span className="t-label-sm text-pa-variant">{message.timestamp ? formatTimestamp(message.timestamp, 'h:mm a') : 'Sending…'}</span>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick replies and composer */}
      <div className="flex flex-col gap-2 border-t border-pa-line/50 bg-pa-low/40 p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex flex-wrap items-center gap-1">
          {QUICK_REPLIES.map((q) => (
            <button key={q} type="button" disabled={loading} onClick={() => sendText(q)} className="t-body-sm min-h-8 rounded-full bg-pa-container px-2 py-1 text-pa-variant transition-colors hover:bg-pa-high hover:text-pa-ink disabled:opacity-50">
              {q}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <button type="button" onClick={() => setShowPhotoUpload(true)} aria-label="Send a photo" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-pa-variant transition-colors hover:bg-pa-container hover:text-pa-ink">
            <Camera className="h-5 w-5" aria-hidden="true" />
          </button>
          <label className="flex-1">
            <span className="sr-only">Write a message</span>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={`Write a message to ${otherParticipant?.[1]?.split(' ')[0] || 'your neighbour'}…`}
              className="t-body-md w-full rounded-full border border-pa-line bg-white px-4 py-2 text-pa-ink placeholder:text-pa-variant/60 focus:border-pa-primary focus:outline-none focus:ring-2 focus:ring-pa-primary/20"
            />
          </label>
          <button type="submit" disabled={!newMessage.trim() || loading} className="nm-btn nm-btn--dark shrink-0 px-4 md:px-6">
            <Send className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
            <span className="sr-only sm:hidden">Send</span>
          </button>
        </form>
      </div>
    </div>
  ) : (
    <div className="nm-panel hidden flex-col items-center justify-center gap-2 px-6 text-center md:col-span-7 md:flex lg:col-span-8">
      <p className="t-headline-md">Pick a chat</p>
      <p className="t-body-md max-w-xs text-pa-variant">Choose a conversation, or message a seller from any listing.</p>
    </div>
  );

  return (
    <div className={`h-full min-h-0 w-full ${isMobile ? 'flex flex-col' : 'grid grid-cols-1 items-stretch gap-6 md:grid-cols-12'}`}>
      {(!isMobile || showConversationsList || !selectedConversation) && list}
      {(!isMobile || (selectedConversation && !showConversationsList)) && thread}

      <Dialog open={showPhotoUpload} onOpenChange={setShowPhotoUpload}>
        <DialogContent className="w-[90vw] max-w-md">
          <DialogHeader>
            <DialogTitle className="t-headline-md">Send photos</DialogTitle>
          </DialogHeader>
          <PhotoUpload onPhotosUploaded={handleSendPhoto} userId={currentUserId} maxFiles={5} />
        </DialogContent>
      </Dialog>

      <Dialog open={exportOpen} onOpenChange={(o) => { setExportOpen(o); setCopied(false); }}>
        <DialogContent className="w-[92vw] max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle className="t-headline-md text-left">Export chat transcript</DialogTitle>
          </DialogHeader>
          <pre className="t-label-sm max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-pa-line/60 bg-pa-low p-4 normal-case tracking-normal text-pa-ink">{transcript}</pre>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" className="nm-btn nm-btn--line" onClick={exportChatAsText}>
              <Download className="h-[18px] w-[18px]" aria-hidden="true" />
              Download .txt
            </button>
            <button
              type="button"
              className="nm-btn nm-btn--dark"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(transcript);
                  setCopied(true);
                } catch {}
              }}
            >
              <Copy className="h-[18px] w-[18px]" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy transcript'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
