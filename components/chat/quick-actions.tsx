"use client"

import { Search, Tag, Truck, Gift, RotateCcw, Headphones } from "lucide-react"
import { Button } from "@/components/ui/button"

interface QuickActionsProps {
  onAction: (action: string) => void
}

const quickActions = [
  { label: "New Arrivals", icon: Search, query: "Show me the latest new arrivals" },
  { label: "Deals", icon: Tag, query: "What are today's best deals and promotions?" },
  { label: "Track Order", icon: Truck, query: "I want to track my recent order" },
  { label: "Rewards", icon: Gift, query: "How many loyalty points do I have?" },
  { label: "Returns", icon: RotateCcw, query: "How do I return an item?" },
  { label: "Support", icon: Headphones, query: "I need help with a product" },
]

export function QuickActions({ onAction }: QuickActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {quickActions.map((action) => (
        <Button
          key={action.label}
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs bg-transparent"
          onClick={() => onAction(action.query)}
        >
          <action.icon className="h-3 w-3" />
          {action.label}
        </Button>
      ))}
    </div>
  )
}
