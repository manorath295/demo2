"use client"

import { ProductCard } from "./product-card"
import type { Product, CartItem } from "@/lib/types"

interface ProductGridProps {
  products: Product[]
  onAddToCart: (item: CartItem) => void
}

export function ProductGrid({ products, onAddToCart }: ProductGridProps) {
  if (products.length === 0) return null

  return (
    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <ProductCard key={product.uri || product.id} product={product} onAddToCart={onAddToCart} />
      ))}
    </div>
  )
}
