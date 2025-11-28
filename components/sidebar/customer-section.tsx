"use client"

import { Crown, Star, Gift, History } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import type { Customer } from "@/lib/types"

interface CustomerSectionProps {
  customer: Customer
}

const tierColors: Record<string, string> = {
  bronze: "bg-amber-700",
  silver: "bg-slate-400",
  gold: "bg-yellow-500",
  platinum: "bg-slate-700",
}

const tierNextLevel: Record<string, { name: string; points: number }> = {
  bronze: { name: "Silver", points: 2500 },
  silver: { name: "Gold", points: 5000 },
  gold: { name: "Platinum", points: 10000 },
  platinum: { name: "Max", points: 10000 },
}

export function CustomerSection({ customer }: CustomerSectionProps) {
  const nextTier = tierNextLevel[customer.loyaltyTier]
  const progress = Math.min((customer.loyaltyPoints / nextTier.points) * 100, 100)
  const pointsToNext = Math.max(nextTier.points - customer.loyaltyPoints, 0)

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Crown className="h-5 w-5 text-accent" />
        <h2 className="font-semibold">Loyalty Status</h2>
      </div>

      <div className="rounded-lg bg-secondary p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`h-3 w-3 rounded-full ${tierColors[customer.loyaltyTier]}`} />
            <span className="font-medium capitalize">{customer.loyaltyTier} Member</span>
          </div>
          <Badge variant="outline" className="gap-1">
            <Star className="h-3 w-3" />
            {customer.loyaltyPoints.toLocaleString()}
          </Badge>
        </div>

        {customer.loyaltyTier !== "platinum" && (
          <>
            <Progress value={progress} className="h-2 mb-2" />
            <p className="text-xs text-muted-foreground">
              {pointsToNext.toLocaleString()} points to {nextTier.name}
            </p>
          </>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-md bg-background p-2 text-center">
            <Gift className="mx-auto h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Available Rewards</p>
            <p className="font-semibold">3</p>
          </div>
          <div className="rounded-md bg-background p-2 text-center">
            <History className="mx-auto h-4 w-4 text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Total Orders</p>
            <p className="font-semibold">{customer.purchaseHistory.length}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
