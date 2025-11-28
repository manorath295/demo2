"use client"

import { CartSection } from "./cart-section"
import { CustomerSection } from "./customer-section"
import type { CartItem, Customer } from "@/lib/types"

interface SidebarProps {
  cart: CartItem[]
  customer: Customer
  onUpdateQuantity: (productId: string, quantity: number) => void
  onRemoveItem: (productId: string) => void
}

export function Sidebar({ cart, customer, onUpdateQuantity, onRemoveItem }: SidebarProps) {
  return (
    <aside className="hidden w-80 flex-col border-l border-border bg-card lg:flex">
      <CartSection cart={cart} onUpdateQuantity={onUpdateQuantity} onRemoveItem={onRemoveItem} />
      <CustomerSection customer={customer} />
    </aside>
  )
}
