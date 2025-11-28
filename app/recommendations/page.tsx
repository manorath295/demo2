"use client"

import { useState, useEffect } from "react"
import { Sparkles, Loader2, TrendingUp } from "lucide-react"
import { ProductGrid } from "@/components/chat/product-grid"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { Product } from "@/lib/types"

export default function RecommendationsPage() {
    const [recommendations, setRecommendations] = useState<Product[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        fetchRecommendations()
    }, [])

    const fetchRecommendations = async () => {
        try {
            setLoading(true)
            const token = localStorage.getItem("token")

            if (!token) {
                setError("Please log in to see personalized recommendations")
                setLoading(false)
                return
            }

            const response = await fetch("/api/recommendations", {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            })

            const data = await response.json()

            if (!response.ok) {
                setError(data.message || "Failed to load recommendations")
                setLoading(false)
                return
            }

            setRecommendations(data.recommendations || [])
            setLoading(false)
        } catch (err) {
            console.error("Failed to fetch recommendations:", err)
            setError("Something went wrong. Please try again.")
            setLoading(false)
        }
    }

    const handleAddToCart = (item: any) => {
        console.log("Add to cart:", item)
        // This would normally update cart state
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <Sparkles className="h-8 w-8 text-primary" />
                        <h1 className="text-3xl font-bold">For You</h1>
                    </div>
                    <p className="text-muted-foreground">
                        Personalized recommendations based on your browsing history and preferences
                    </p>
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="flex flex-col items-center justify-center py-20">
                        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                        <p className="text-muted-foreground">Finding products you'll love...</p>
                    </div>
                )}

                {/* Error State */}
                {error && !loading && (
                    <Card className="p-8 text-center">
                        <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">No Recommendations Yet</h3>
                        <p className="text-muted-foreground mb-4">{error}</p>
                        <Button onClick={() => (window.location.href = "/")}>Start Shopping</Button>
                    </Card>
                )}

                {/* Recommendations Grid */}
                {!loading && !error && recommendations.length > 0 && (
                    <div>
                        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                            <Sparkles className="h-4 w-4" />
                            <span>Showing {recommendations.length} items tailored for you</span>
                        </div>
                        <ProductGrid products={recommendations} onAddToCart={handleAddToCart} />
                    </div>
                )}

                {/* Empty State */}
                {!loading && !error && recommendations.length === 0 && (
                    <Card className="p-8 text-center">
                        <Sparkles className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-semibold mb-2">Build Your Profile</h3>
                        <p className="text-muted-foreground mb-4">
                            Browse and interact with products to get personalized recommendations
                        </p>
                        <Button onClick={() => (window.location.href = "/")}>Explore Products</Button>
                    </Card>
                )}
            </div>
        </div>
    )
}
