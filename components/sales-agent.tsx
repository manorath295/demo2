"use client"

import { useState } from "react"
import { ChatInterface } from "./chat/chat-interface"
import { Sidebar } from "./sidebar/sidebar"
import { Header } from "./header"
import type { Channel, CartItem, Customer, Message } from "@/lib/types"
import { customers } from "@/lib/mock-data"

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
  const [sidebarOpen, setSidebarOpen] = useState(true)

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
