"use client"

import { useState, useEffect } from "react"
import { Sparkles, Loader2, TrendingUp } from "lucide-react"
import { ProductGrid } from "@/components/chat/product-grid"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { Product } from "@/lib/types"

export default function RecommendationsPage() {
    const [data, setData] = useState<{
        trending: Product[]
        becauseYouViewed: { source: string | null; products: Product[] }
        forYou: Product[]
    }>({
        trending: [],
        becauseYouViewed: { source: null, products: [] },
        forYou: [],
    })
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

            const responseData = await response.json()

            if (!response.ok) {
                setError(responseData.message || "Failed to load recommendations")
                setLoading(false)
                return
            }

            setData({
                trending: responseData.trending || [],
                becauseYouViewed: responseData.becauseYouViewed || { source: null, products: [] },
                forYou: responseData.forYou || [],
            })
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

    if (loading) {
        return (
            <div className="min-h-screen bg-background flex flex-col items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Finding products you'll love...</p>
            </div>
        )
    }

    if (error) {
        return (
            <div className="min-h-screen bg-background container mx-auto px-4 py-8">
                <Card className="p-8 text-center">
                    <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Recommendations Yet</h3>
                    <p className="text-muted-foreground mb-4">{error}</p>
                    <Button onClick={() => (window.location.href = "/")}>Start Shopping</Button>
                </Card>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="container mx-auto px-4 py-8 space-y-12">
                {/* Header */}
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <Sparkles className="h-8 w-8 text-primary" />
                        <h1 className="text-3xl font-bold">Your Personalized Store</h1>
                    </div>
                    <p className="text-muted-foreground">
                        Curated collections based on your unique taste and shopping history
                    </p>
                </div>

                {/* Trending Section */}
                {data.trending.length > 0 && (
                    <section>
                        <div className="flex items-center gap-2 mb-6">
                            <TrendingUp className="h-6 w-6 text-orange-500" />
                            <h2 className="text-2xl font-semibold">Trending Now</h2>
                        </div>
                        <ProductGrid products={data.trending} onAddToCart={handleAddToCart} />
                    </section>
                )}

                {/* Because You Viewed Section */}
                {data.becauseYouViewed.products.length > 0 && (
                    <section>
                        <div className="flex items-center gap-2 mb-6">
                            <div className="h-6 w-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                                👀
                            </div>
                            <h2 className="text-2xl font-semibold">
                                Because you viewed {data.becauseYouViewed.source ? `"${data.becauseYouViewed.source}"` : "similar items"}
                            </h2>
                        </div>
                        <ProductGrid products={data.becauseYouViewed.products} onAddToCart={handleAddToCart} />
                    </section>
                )}

                {/* For You Section */}
                {data.forYou.length > 0 && (
                    <section>
                        <div className="flex items-center gap-2 mb-6">
                            <Sparkles className="h-6 w-6 text-purple-500" />
                            <h2 className="text-2xl font-semibold">Just For You</h2>
                        </div>
                        <ProductGrid products={data.forYou} onAddToCart={handleAddToCart} />
                    </section>
                )}

                {/* Empty State */}
                {data.trending.length === 0 && data.forYou.length === 0 && (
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
