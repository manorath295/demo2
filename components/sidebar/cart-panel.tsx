"use client"

import { useState } from "react"
import Image from "next/image"
import { Minus, Plus, Trash2, ShoppingBag, Tag, X, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { CartItem, AppliedCoupon } from "@/lib/types"

interface CartPanelProps {
  cart: CartItem[]
  onUpdateQuantity: (productUrl: string, quantity: number) => void
  onRemoveItem: (productUrl: string) => void
}

export function CartPanel({ cart, onUpdateQuantity, onRemoveItem }: CartPanelProps) {
  const [couponCode, setCouponCode] = useState("")
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [couponError, setCouponError] = useState("")
  const [isApplying, setIsApplying] = useState(false)

  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const discount = appliedCoupon?.savings || 0
  const total = subtotal - discount

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return

    setIsApplying(true)
    setCouponError("")

    try {
      // Call the API to validate coupon
      const response = await fetch("/api/chat-langchain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: `Apply coupon ${couponCode}` }],
          channel: "web",
          customerId: "cust-001",
          queryMode: "ai",
          cartTotal: subtotal,
        }),
      })

      const data = await response.json()

      if (data.appliedPromo?.valid) {
        setAppliedCoupon({
          code: couponCode.toUpperCase(),
          discount: data.appliedPromo.discount,
          type: data.appliedPromo.type,
          savings: data.appliedPromo.discount,
        })
        setCouponCode("")
      } else {
        setCouponError(data.appliedPromo?.message || data.message || "Invalid coupon code")
      }
    } catch (error) {
      setCouponError("Failed to apply coupon")
    } finally {
      setIsApplying(false)
    }
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    setCouponError("")
  }

  if (cart.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="mb-4 rounded-full bg-secondary p-4">
          <ShoppingBag className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">Your cart is empty</p>
        <p className="text-xs text-muted-foreground">Add products from the chat</p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1">
        <div className="space-y-3 p-1">
          {cart.map((item) => (
            <div key={item.product.url} className="flex gap-3 rounded-lg bg-secondary/50 p-2">
              <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-md bg-secondary">
                <Image
                  src={item.product.image_url || "/placeholder.svg?height=64&width=64&query=product"}
                  alt={item.product.name}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col">
                <p className="line-clamp-2 text-xs font-medium">{item.product.name}</p>
                <p className="text-sm font-bold text-primary">₹{item.product.price.toLocaleString()}</p>
                <div className="mt-auto flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-6 w-6 bg-transparent"
                    onClick={() => onUpdateQuantity(item.product.url, Math.max(0, item.quantity - 1))}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-6 text-center text-xs">{item.quantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-6 w-6 bg-transparent"
                    onClick={() => onUpdateQuantity(item.product.url, item.quantity + 1)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto h-6 w-6 text-destructive"
                    onClick={() => onRemoveItem(item.product.url)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Coupon Section */}
      <div className="border-t border-border p-3">
        {appliedCoupon ? (
          <div className="flex items-center justify-between rounded-lg bg-green-500/10 p-2">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium text-green-500">{appliedCoupon.code}</span>
              <span className="text-xs text-muted-foreground">-₹{appliedCoupon.savings.toFixed(2)}</span>
            </div>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleRemoveCoupon}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase())
                    setCouponError("")
                  }}
                  placeholder="Enter coupon code"
                  className="pl-8 text-sm uppercase"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleApplyCoupon}
                disabled={isApplying || !couponCode.trim()}
              >
                {isApplying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
              </Button>
            </div>
            {couponError && <p className="text-xs text-destructive">{couponError}</p>}
            <p className="text-xs text-muted-foreground">Ask the AI: "what coupons are available?"</p>
          </div>
        )}
      </div>

      {/* Totals */}
      <div className="border-t border-border p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span>₹{subtotal.toLocaleString()}</span>
          </div>
          {appliedCoupon && (
            <div className="flex items-center justify-between text-sm text-green-500">
              <span>Discount</span>
              <span>-₹{discount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="font-medium">Total</span>
            <span className="text-lg font-bold">₹{total.toLocaleString()}</span>
          </div>
        </div>
        <Button className="mt-3 w-full">Proceed to Checkout</Button>
      </div>
    </div>
  )
}
