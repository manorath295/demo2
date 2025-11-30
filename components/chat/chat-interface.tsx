"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Send, Loader2, Database, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ChatMessage } from "./chat-message"
import { ProductGrid } from "./product-grid"
import { QuickActions } from "./quick-actions"
import { CouponGrid } from "./coupon-card"
import { LoyaltyCard } from "./loyalty-card"
import VoiceInput from "@/components/VoiceInput"
import type { Channel, Customer, Message, Product, CartItem, Coupon } from "@/lib/types"

interface ChatInterfaceProps {
  messages: Message[]
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>
  currentChannel: Channel
  customer: Customer
  onAddToCart: (item: CartItem) => void
  cartTotal?: number
  conversationId?: string
}

interface ExtendedMessage extends Message {
  coupons?: Coupon[]
  loyaltyInfo?: {
    tier: string
    points: number
    valueInRupees: number
    message: string
  }
}

export function ChatInterface({
  messages,
  setMessages,
  currentChannel,
  customer,
  onAddToCart,
  cartTotal = 0,
  conversationId,
}: ChatInterfaceProps) {
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [displayedProducts, setDisplayedProducts] = useState<Product[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)
  const [queryMode, setQueryMode] = useState<"ai" | "direct">("ai")

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading])

  const handleApplyCoupon = (code: string) => {
    setInputValue(`Apply coupon ${code}`)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputValue.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    const currentInput = inputValue
    setInputValue("")
    setDisplayedProducts([])
    setIsLoading(true)

    try {
      // Get userId from localStorage if user is logged in
      const storedUser = localStorage.getItem("user")
      const userId = storedUser ? JSON.parse(storedUser).id : null

      const response = await fetch("/api/chat-langchain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, { role: "user", content: currentInput }],
          channel: currentChannel,
          customerId: customer.id,
          queryMode,
          cartTotal,
          userId, // Pass userId for cart persistence
          conversationId, // Pass conversationId for chat history
        }),
      })
      console.log("Response:", response)

      if (!response.ok) {
        throw new Error("Failed to get response")
      }

      const data = await response.json()
      console.log("Dataaaaa:", data)

      // Check if checkout URL is present
      if (data.checkoutUrl) {
        // Show confirmation dialog
        const confirmCheckout = window.confirm(
          `Ready to checkout! You have items totaling in your cart.\n\nDo you want to proceed to payment?`
        )

        if (confirmCheckout) {
          // Redirect to checkout page
          window.location.href = data.checkoutUrl
          return // Stop further processing
        }
      }

      const assistantMessage: ExtendedMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.message || "Here's what I found for you! from frontend",
        products: data.products,
        coupons: data.coupons,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, assistantMessage as Message])
      if (data.products) {
        setDisplayedProducts(data.products)
      }
      if (data.loyaltyInfo) {
        assistantMessage.loyaltyInfo = data.loyaltyInfo
      }
    } catch (error) {
      console.error("[v0] Chat error:", error)
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Sorry, I encountered an error. Please try again.",
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleQuickAction = (action: string) => {
    setInputValue(action)
  }

  const handleVoiceTranscript = (transcript: string) => {
    setInputValue((prev) => prev + " " + transcript)
  }

  console.log("messages dekh le bhai", messages)

  return (
    <div className="flex flex-1 flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.map((message) => {
            const extMsg = message as ExtendedMessage
            return (
              <div key={message.id}>
                <ChatMessage message={message} />
                {extMsg.coupons && extMsg.coupons.length > 0 && (
                  <CouponGrid coupons={extMsg.coupons} onApply={handleApplyCoupon} />
                )}
                {extMsg.loyaltyInfo && (
                  <LoyaltyCard loyaltyInfo={extMsg.loyaltyInfo} />
                )}
                {message.products && message.products.length > 0 && (
                  <ProductGrid products={message.products} onAddToCart={onAddToCart} />
                )}
              </div>
            )
          })}
          {isLoading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">AI is thinking...</span>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border bg-card p-4">
        <div className="mx-auto max-w-3xl">
          <QuickActions onAction={handleQuickAction} />
          <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-secondary p-1">
              <Button
                type="button"
                variant={queryMode === "ai" ? "default" : "ghost"}
                size="sm"
                className="gap-1 px-2 text-xs"
                onClick={() => setQueryMode("ai")}
              >
                <Sparkles className="h-3 w-3" />
                AI
              </Button>
              <Button
                type="button"
                variant={queryMode === "direct" ? "default" : "ghost"}
                size="sm"
                className="gap-1 px-2 text-xs"
                onClick={() => setQueryMode("direct")}
              >
                <Database className="h-3 w-3" />
                SQL
              </Button>
            </div>
            <div className="flex-1 flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={
                  queryMode === "ai"
                    ? "Ask me anything about products, recommendations, or orders..."
                    : "Enter a direct query (e.g., 'show electronics under $500')..."
                }
                className="flex-1 bg-secondary"
                disabled={isLoading}
              />
              <VoiceInput onTranscript={handleVoiceTranscript} language="en-IN" />
            </div>
            <Button type="submit" disabled={isLoading || !inputValue.trim()}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
