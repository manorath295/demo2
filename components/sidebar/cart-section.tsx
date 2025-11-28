"use client"

import Image from "next/image"
import { ShoppingBag, Plus, Minus, Trash2, CreditCard } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { CartItem } from "@/lib/types"

interface CartSectionProps {
  cart: CartItem[]
  onUpdateQuantity: (productId: string, quantity: number) => void
  onRemoveItem: (productId: string) => void
}

export function CartSection({ cart, onUpdateQuantity, onRemoveItem }: CartSectionProps) {
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="flex flex-1 flex-col border-b border-border">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Shopping Cart</h2>
        </div>
        {itemCount > 0 && <Badge variant="secondary">{itemCount} items</Badge>}
      </div>

      {cart.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-4 text-center">
          <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
          <p className="mt-2 text-sm text-muted-foreground">Your cart is empty</p>
          <p className="text-xs text-muted-foreground">Add products from the chat</p>
        </div>
      ) : (
        <>
          <ScrollArea className="flex-1">
            <div className="space-y-3 p-4">
              {cart.map((item) => (
                <div key={item.product.id} className="flex gap-3 rounded-lg bg-secondary p-2">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md">
                    <Image
                      src={item.product.image || "/placeholder.svg"}
                      alt={item.product.title}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <h4 className="line-clamp-1 text-sm font-medium">{item.product.title}</h4>
                      <p className="text-sm font-semibold text-primary">${item.product.price.toFixed(2)}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm">{item.quantity}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-destructive hover:text-destructive"
                        onClick={() => onRemoveItem(item.product.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="border-t border-border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span className="text-lg font-bold">${subtotal.toFixed(2)}</span>
            </div>
            <Button className="w-full gap-2">
              <CreditCard className="h-4 w-4" />
              Checkout
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
