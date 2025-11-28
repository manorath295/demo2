"use client"

import { Tag, Check, Clock, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"

interface Coupon {
  code: string
  discount: number
  type: "percentage" | "fixed" | "shipping"
  minPurchase: number
  validUntil: string
  description?: string
  applicable?: boolean
}

interface CouponCardProps {
  coupon: Coupon
  onApply?: (code: string) => void
}

export function CouponCard({ coupon, onApply }: CouponCardProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(coupon.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const getDiscountText = () => {
    if (coupon.type === "shipping") return "Free Shipping"
    if (coupon.type === "percentage") return `${coupon.discount}% OFF`
    return `₹${coupon.discount} OFF`
  }

  const isExpiringSoon = () => {
    const daysLeft = Math.ceil((new Date(coupon.validUntil).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    return daysLeft <= 7
  }

  return (
    <div className="relative overflow-hidden rounded-lg border border-dashed border-primary/50 bg-primary/5">
      {/* Coupon notch decoration */}
      <div className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-background" />
      <div className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-background" />

      <div className="flex items-stretch">
        {/* Left section - discount */}
        <div className="flex flex-col items-center justify-center bg-primary/10 px-4 py-3">
          <Tag className="mb-1 h-5 w-5 text-primary" />
          <span className="text-lg font-bold text-primary">{getDiscountText()}</span>
        </div>

        {/* Right section - details */}
        <div className="flex flex-1 flex-col justify-center px-4 py-3">
          <div className="flex items-center gap-2">
            <code className="rounded bg-secondary px-2 py-0.5 font-mono text-sm font-bold">{coupon.code}</code>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy}>
              {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
            </Button>
            {isExpiringSoon() && (
              <Badge variant="destructive" className="text-xs">
                <Clock className="mr-1 h-3 w-3" />
                Expiring Soon
              </Badge>
            )}
          </div>

          <p className="mt-1 text-xs text-muted-foreground">
            {coupon.description || `Min. purchase ₹${coupon.minPurchase}`}
          </p>

          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Valid till {new Date(coupon.validUntil).toLocaleDateString()}
            </span>
            {onApply && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs bg-transparent"
                onClick={() => onApply(coupon.code)}
              >
                Apply
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface CouponGridProps {
  coupons: Coupon[]
  onApply?: (code: string) => void
}

export function CouponGrid({ coupons, onApply }: CouponGridProps) {
  return (
    <div className="my-3 grid gap-3 sm:grid-cols-2">
      {coupons.map((coupon) => (
        <CouponCard key={coupon.code} coupon={coupon} onApply={onApply} />
      ))}
    </div>
  )
}
