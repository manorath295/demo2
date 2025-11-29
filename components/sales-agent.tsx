"use client"

import { useState, useEffect } from "react"
import { ChatInterface } from "./chat/chat-interface"
import { Sidebar } from "./sidebar/sidebar"
import { ChatHistorySidebar } from "./chat-history-sidebar"
import { Header } from "./header"
import type { Channel, CartItem, Customer, Message } from "@/lib/types"
import { customers } from "@/lib/mock-data"
import { v4 as uuidv4 } from "uuid"

export function SalesAgent() {
  const [currentChannel, setCurrentChannel] = useState<Channel>("web")
  const [cart, setCart] = useState<CartItem[]>([])
  const [currentCustomer] = useState<Customer>(customers[0])
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello ${customers[0].name}! Welcome back! As a ${customers[0].loyaltyTier.toUpperCase()} member, you have ${customers[0].loyaltyPoints.toLocaleString()} loyalty points. How can I help you find the perfect product today?`,
      timestamp: new Date(),
    },
  ])

  // Sidebar state with localStorage persistence
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sidebarOpen')
      return saved !== null ? JSON.parse(saved) : true
    }
    return true
  })

  // Current conversation ID
  const [conversationId, setConversationId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('currentConversationId') || uuidv4()
    }
    return uuidv4()
  })

  // Load cart from database on mount
  useEffect(() => {
    loadCartFromDB()
  }, [])

  // Save sidebar state to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebarOpen', JSON.stringify(sidebarOpen))
    }
  }, [sidebarOpen])

  // Save current conversation ID
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('currentConversationId', conversationId)
    }
  }, [conversationId])

  const loadCartFromDB = async () => {
    try {
      const token = localStorage.getItem("token")
      if (!token) return

      const response = await fetch("/api/cart", {
        headers: { "Authorization": `Bearer ${token}` }
      })

      if (response.ok) {
        const data = await response.json()
        const items = data.items || []

        // Convert DB format to CartItem format
        const cartItems: CartItem[] = items.map((item: any) => ({
          product: {
            url: item.product_id,
            name: item.name,
            price: item.price,
            image_url: item.image_url,
            rating: 0,
            reviews_count: 0,
            description: '',
            brand: '',
            category: ''
          },
          quantity: item.quantity
        }))

        setCart(cartItems)
        console.log('[Cart] Loaded from DB:', cartItems.length, 'items')
      }
    } catch (error) {
      console.error('[Cart] Failed to load:', error)
    }
  }

  const handleNewConversation = () => {
    const newId = uuidv4()
    setConversationId(newId)
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: `Hello ${customers[0].name}! Welcome back! How can I help you today?`,
        timestamp: new Date(),
      },
    ])
    console.log('[Chat] Started new conversation:', newId)
  }

  const handleSelectConversation = async (id: string) => {
    setConversationId(id)
    console.log('[Chat] Loading conversation:', id)

    try {
      const token = localStorage.getItem("token")
      if (!token) return

      // Fetch messages for this conversation
      const response = await fetch(`/api/conversations/${id}/messages`, {
        headers: { "Authorization": `Bearer ${token}` }
      })

      if (response.ok) {
        const data = await response.json()
        const loadedMessages = data.messages || []

        // Convert to Message format
        const formattedMessages: Message[] = loadedMessages.map((msg: any) => ({
          id: msg.id,
          role: msg.role,
          content: msg.content,
          timestamp: new Date(msg.created_at * 1000),
        }))

        setMessages(formattedMessages)
        console.log('[Chat] Loaded', formattedMessages.length, 'messages')
      }
    } catch (error) {
      console.error('[Chat] Failed to load conversation:', error)
    }
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.url === item.product.url)
      if (existing) {
        return prev.map((i) =>
          i.product.url === item.product.url ? { ...i, quantity: i.quantity + item.quantity } : i,
        )
      }
      return [...prev, item]
    })
  }

  const removeFromCart = (productUrl: string) => {
    setCart((prev) => prev.filter((i) => i.product.url !== productUrl))
  }

  const updateCartQuantity = (productUrl: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productUrl)
    } else {
      setCart((prev) => prev.map((i) => (i.product.url === productUrl ? { ...i, quantity } : i)))
    }
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Chat History Sidebar */}
      <ChatHistorySidebar
        currentConversationId={conversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
      />

      <Header
        currentChannel={currentChannel}
        onChannelChange={setCurrentChannel}
        customer={currentCustomer}
        cartItemCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
      />
      <div className="flex flex-1 overflow-hidden">
        <ChatInterface
          messages={messages}
          setMessages={setMessages}
          currentChannel={currentChannel}
          customer={currentCustomer}
          onAddToCart={addToCart}
          cartTotal={cartTotal}
          conversationId={conversationId}
        />
        {sidebarOpen && (
          <Sidebar
            cart={cart}
            customer={currentCustomer}
            onUpdateQuantity={updateCartQuantity}
            onRemoveItem={removeFromCart}
          />
        )}
      </div>
    </div>
  )
}
