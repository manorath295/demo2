"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Crown, Star, Gift } from "lucide-react"

interface LoyaltyCardProps {
    loyaltyInfo: {
        tier: string
        points: number
        valueInRupees: number
        message: string
    }
}

export function LoyaltyCard({ loyaltyInfo }: LoyaltyCardProps) {
    const getTierIcon = (tier: string) => {
        switch (tier.toLowerCase()) {
            case "platinum":
                return <Crown className="h-5 w-5 text-purple-400" />
            case "gold":
                return <Star className="h-5 w-5 text-yellow-400" />
            default:
                return <Gift className="h-5 w-5 text-gray-400" />
        }
    }

    const getTierColor = (tier: string) => {
        switch (tier.toLowerCase()) {
            case "platinum":
                return "bg-gradient-to-r from-purple-500/10 to-purple-600/10 border-purple-500/20"
            case "gold":
                return "bg-gradient-to-r from-yellow-500/10 to-yellow-600/10 border-yellow-500/20"
            default:
                return "bg-gradient-to-r from-gray-500/10 to-gray-600/10 border-gray-500/20"
        }
    }

    return (
        <Card className={`p-4 ${getTierColor(loyaltyInfo.tier)}`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {getTierIcon(loyaltyInfo.tier)}
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-semibold capitalize">{loyaltyInfo.tier} Member</span>
                            <Badge variant="secondary" className="text-xs">
                                {loyaltyInfo.points.toLocaleString()} pts
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                            ₹{loyaltyInfo.valueInRupees} available to redeem
                        </p>
                    </div>
                </div>
            </div>
        </Card>
    )
}
