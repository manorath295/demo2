"use client"

import { useState } from "react"
import Image from "next/image"
import { ShoppingCart, Star, Check, Palette, Ruler, Cpu, HardDrive, Monitor, Heart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import type { Product, CartItem } from "@/lib/types"

interface ProductCardProps {
  product: Product
  onAddToCart: (item: CartItem) => void
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const [added, setAdded] = useState(false)
  const [liked, setLiked] = useState(false)
  const [liking, setLiking] = useState(false)

  const handleAddToCart = async () => {
    // Update local state immediately for UI feedback
    onAddToCart({ product, quantity: 1 })
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)

    // Also save to database if user is logged in
    try {
      const storedUser = localStorage.getItem("user")
      const token = localStorage.getItem("token")

      if (storedUser && token) {
        const productId = product.url || product.name

        // Track interaction for ML
        await fetch("/api/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            productId,
            interactionType: 'add_to_cart',
            productName: product.name
          })
        })

        // Save to cart
        await fetch("/api/cart", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            productId,
            quantity: 1,
            name: product.name,
            price: product.price,
            image_url: product.image_url
          })
        })
        console.log('[Cart] Saved to database:', productId)
      }
    } catch (error) {
      console.error('[Cart] Failed to save to database:', error)
    }
  }

  const handleProductClick = async () => {
    // Track click for ML personalization
    try {
      const token = localStorage.getItem("token")
      if (token) {
        const productId = product.url || product.name
        await fetch("/api/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            productId,
            interactionType: 'click',
            productName: product.name
          })
        })
      }
    } catch (error) {
      console.error('[ML] Failed to track click:', error)
    }
  }

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering product click

    const token = localStorage.getItem("token")
    if (!token) {
      console.log('[Like] User not logged in')
      return
    }

    setLiking(true)
    const productId = product.url || product.name

    try {
      if (liked) {
        // Unlike
        const response = await fetch(`/api/likes?productId=${encodeURIComponent(productId)}`, {
          method: "DELETE",
          headers: {
            "Authorization": `Bearer ${token}`
          }
        })

        if (response.ok) {
          setLiked(false)
          console.log('[Like] Product unliked')
        }
      } else {
        // Like
        const response = await fetch("/api/likes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            productId,
            productName: product.name
          })
        })

        if (response.ok) {
          setLiked(true)
          console.log('[Like] Product liked')
        }
      }
    } catch (error) {
      console.error('[Like] Failed:', error)
    } finally {
      setLiking(false)
    }
  }

  const discount =
    typeof product.discount === "number"
      ? product.discount
      : typeof product.discount === "string"
        ? Number.parseInt(product.discount)
        : product.original_price
          ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
          : 0

  const isLaptop = product.category === "laptop" || product.category === "laptops" || product.processor_brand

  return (
    <Card className="group overflow-hidden bg-card transition-all hover:border-primary/50" onClick={handleProductClick}>
      <div className="relative aspect-square overflow-hidden bg-secondary">
        <Image
          src={product.image_url || "/placeholder.svg?height=300&width=300&query=product"}
          alt={product.name}
          fill
          className="object-cover transition-transform group-hover:scale-105"
          referrerPolicy="no-referrer"
          unoptimized={true}
        />
        {discount > 0 && (
          <Badge className="absolute left-2 top-2 bg-destructive text-destructive-foreground">-{discount}%</Badge>
        )}
        {/* Heart button for liking */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 h-8 w-8 bg-background/80 backdrop-blur hover:bg-background/90"
          onClick={handleLike}
          disabled={liking}
        >
          <Heart className={`h-4 w-4 transition-colors ${liked ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`} />
        </Button>
      </div>
      <CardContent className="p-4">
        <div className="mb-1 flex flex-wrap items-center gap-1">
          {product.brand && (
            <Badge variant="outline" className="text-xs">
              {product.brand}
            </Badge>
          )}
          {isLaptop && product.laptop_type && (
            <Badge variant="outline" className="text-xs">
              {product.laptop_type}
            </Badge>
          )}
          {!isLaptop && product.product_type && (
            <Badge variant="outline" className="text-xs">
              {product.product_type}
            </Badge>
          )}
        </div>
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</h3>
        <div className="mt-2 flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-accent text-accent" />
          <span className="text-sm font-medium">{product.rating?.toFixed(1) || "N/A"}</span>
          <span className="text-xs text-muted-foreground">({product.reviews_count?.toLocaleString() || 0})</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-bold">₹{product.price?.toLocaleString() || "0"}</span>
          {product.original_price && (
            <span className="text-sm text-muted-foreground line-through">
              ₹{product.original_price.toLocaleString()}
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          {isLaptop ? (
            <>
              {/* Laptop-specific details */}
              {product.processor_brand && product.processor_model && (
                <Badge variant="secondary" className="text-[10px]">
                  <Cpu className="mr-1 h-2.5 w-2.5" />
                  {product.processor_brand} {product.processor_model}
                </Badge>
              )}
              {product.ram_gb && (
                <Badge variant="secondary" className="text-[10px]">
                  <HardDrive className="mr-1 h-2.5 w-2.5" />
                  {product.ram_gb}GB RAM
                </Badge>
              )}
              {product.storage_gb && product.storage_type && (
                <Badge variant="secondary" className="text-[10px]">
                  {product.storage_gb}GB {product.storage_type}
                </Badge>
              )}
              {product.screen_size && (
                <Badge variant="secondary" className="text-[10px]">
                  <Monitor className="mr-1 h-2.5 w-2.5" />
                  {product.screen_size}"
                </Badge>
              )}
            </>
          ) : (
            <>
              {/* Fashion-specific details */}
              {product.fabric && (
                <Badge variant="secondary" className="text-[10px]">
                  <Ruler className="mr-1 h-2.5 w-2.5" />
                  {product.fabric}
                </Badge>
              )}
              {product.color && (
                <Badge variant="secondary" className="text-[10px]">
                  <Palette className="mr-1 h-2.5 w-2.5" />
                  {product.color}
                </Badge>
              )}
              {product.fit_type && (
                <Badge variant="secondary" className="text-[10px]">
                  {product.fit_type}
                </Badge>
              )}
              {product.occasion && (
                <Badge variant="secondary" className="text-[10px]">
                  {product.occasion}
                </Badge>
              )}
            </>
          )}
        </div>

        {!isLaptop && (product.casual || product.formal || product.party_wear || product.ethnic) && (
          <div className="mt-2 flex flex-wrap gap-1">
            {product.casual && (
              <Badge variant="outline" className="text-[10px]">
                Casual
              </Badge>
            )}
            {product.formal && (
              <Badge variant="outline" className="text-[10px]">
                Formal
              </Badge>
            )}
            {product.party_wear && (
              <Badge variant="outline" className="text-[10px]">
                Party
              </Badge>
            )}
            {product.ethnic && (
              <Badge variant="outline" className="text-[10px]">
                Ethnic
              </Badge>
            )}
            {product.premium && (
              <Badge variant="outline" className="text-[10px] border-amber-500 text-amber-500">
                Premium
              </Badge>
            )}
            {product.budget_friendly && (
              <Badge variant="outline" className="text-[10px] border-green-500 text-green-500">
                Budget
              </Badge>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="border-t border-border p-3">
        <Button className="w-full gap-2" size="sm" onClick={handleAddToCart} disabled={added}>
          {added ? (
            <>
              <Check className="h-4 w-4" />
              Added to Cart
            </>
          ) : (
            <>
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}
