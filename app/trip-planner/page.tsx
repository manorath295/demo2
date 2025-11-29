'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, Send, Backpack } from 'lucide-react'

interface Message {
    role: 'user' | 'assistant'
    content: string
}

interface DayPlan {
    day: number
    morning: string[]
    evening: string[]
    night: string[]
    accessories?: string[]
}

interface ScrapedProduct {
    name: string
    price: number
    originalPrice?: number
    image: string
    url: string
    brand?: string
}

export default function TripPlannerPage() {
    const [messages, setMessages] = useState<Message[]>([
        { role: 'assistant', content: 'Hi! 👋 Let me help you plan your trip. Where are you going?' }
    ])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [conversationState, setConversationState] = useState<any>({ step: 1 })
    const [plan, setPlan] = useState<DayPlan[] | null>(null)
    const [scrapedProducts, setScrapedProducts] = useState<Record<string, ScrapedProduct[]>>({})
    const [scrapingProgress, setScrapingProgress] = useState({ current: 0, total: 0 })

    const userId = 'user-123' // TODO: Get from auth

    const handleSend = async () => {
        if (!input.trim() || loading) return

        const userMessage = input.trim()
        setInput('')
        setMessages(prev => [...prev, { role: 'user', content: userMessage }])
        setLoading(true)

        try {
            // Send message to trip planner API
            const response = await fetch('/api/trip-planner', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId,
                    message: userMessage,
                    conversationState
                })
            })

            const data = await response.json()

            if (data.message) {
                setMessages(prev => [...prev, { role: 'assistant', content: data.message }])
            }

            if (data.conversationState) {
                setConversationState(data.conversationState)
            }

            // If we should start planning, generate the plan
            if (data.startPlanning) {
                await generatePlan(data.conversationState)
            }

        } catch (error) {
            console.error('Error:', error)
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: 'Sorry, something went wrong. Please try again.'
            }])
        } finally {
            setLoading(false)
        }
    }

    const generatePlan = async (state: any) => {
        try {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: '🎒 Generating your clothing plan...'
            }])

            // Generate plan
            const planResponse = await fetch(
                `/api/trip-planner?userId=${userId}&destination=${encodeURIComponent(state.destination)}&category=${encodeURIComponent(state.category || '')}&duration=${state.duration}&gender=${encodeURIComponent(state.gender || '')}`
            )

            const planData = await planResponse.json()

            if (planData.plan) {
                setPlan(planData.plan)
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: `✅ Plan created! Now fetching products from database...`
                }])

                // Extract all unique products from the plan
                const allProducts = new Set<string>()
                planData.plan.forEach((day: DayPlan) => {
                    day.morning.forEach(p => allProducts.add(p))
                    day.evening.forEach(p => allProducts.add(p))
                    day.night.forEach(p => allProducts.add(p))
                    day.accessories?.forEach(p => allProducts.add(p))
                })

                const productList = Array.from(allProducts).map(p => ({ productType: p }))
                setScrapingProgress({ current: 0, total: productList.length })

                // Scrape products
                await scrapeProducts(productList)
            }

        } catch (error) {
            console.error('Error generating plan:', error)
        }
    }

    const scrapeProducts = async (productList: { productType: string }[]) => {
        try {
            const response = await fetch('/api/search-products-for-trip', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    products: productList,
                    gender: conversationState.gender // Pass gender filter
                })
            })

            const data = await response.json()

            if (data.success) {
                setScrapedProducts(data.results)
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: `🎉 All done! Here's your ${conversationState.duration}-day trip plan with product recommendations.`
                }])
            }

        } catch (error) {
            console.error('Error fetching products:', error)
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: '⚠️ Could not fetch products. Showing plan without products.'
            }])
        }
    }

    // Helper to distribute products uniquely across the plan
    const hydratePlanWithProducts = (originalPlan: DayPlan[], productsMap: Record<string, ScrapedProduct[]>) => {
        const productUsageCounters: Record<string, number> = {};

        const getNextProduct = (type: string) => {
            const available = productsMap[type] || [];
            if (available.length === 0) return null;

            const currentIndex = productUsageCounters[type] || 0;
            const product = available[currentIndex % available.length];

            // Increment counter to rotate through products
            productUsageCounters[type] = currentIndex + 1;

            return product;
        };

        return originalPlan.map(day => ({
            ...day,
            morningProducts: day.morning.map(type => ({ type, product: getNextProduct(type) })),
            eveningProducts: day.evening.map(type => ({ type, product: getNextProduct(type) })),
            nightProducts: day.night.map(type => ({ type, product: getNextProduct(type) })),
            accessoryProducts: day.accessories?.map(type => ({ type, product: getNextProduct(type) })) || []
        }));
    };

    const hydratedPlan = plan && Object.keys(scrapedProducts).length > 0
        ? hydratePlanWithProducts(plan, scrapedProducts)
        : null;

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-6">
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <Backpack className="w-8 h-8 text-indigo-600" />
                        <h1 className="text-3xl font-bold text-gray-800">Trip Planner</h1>
                    </div>
                    <p className="text-gray-600">Plan your perfect trip wardrobe</p>
                </div>

                {/* Chat Messages */}
                <Card className="mb-4 p-4 max-h-96 overflow-y-auto">
                    <div className="space-y-4">
                        {messages.map((msg, idx) => (
                            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] rounded-lg p-3 ${msg.role === 'user'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-gray-100 text-gray-800'
                                    }`}>
                                    {msg.content}
                                </div>
                            </div>
                        ))}
                        {loading && (
                            <div className="flex justify-start">
                                <div className="bg-gray-100 rounded-lg p-3">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                </div>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Input */}
                {!plan && (
                    <div className="flex gap-2">
                        <Input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Type your message..."
                            disabled={loading}
                        />
                        <Button onClick={handleSend} disabled={loading || !input.trim()}>
                            <Send className="w-4 h-4" />
                        </Button>
                    </div>
                )}

                {/* Plan Display */}
                {hydratedPlan && (
                    <div className="mt-6 space-y-6">
                        {hydratedPlan.map((day) => (
                            <Card key={day.day} className="p-6">
                                <h2 className="text-2xl font-bold mb-4 text-indigo-600">Day {day.day}</h2>

                                {/* Morning */}
                                <div className="mb-4">
                                    <h3 className="text-lg font-semibold mb-2">🌅 Morning</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {day.morningProducts.map((item, idx) => (
                                            <ProductCard key={idx} productType={item.type} product={item.product} />
                                        ))}
                                    </div>
                                </div>

                                {/* Evening */}
                                <div className="mb-4">
                                    <h3 className="text-lg font-semibold mb-2">🌆 Evening</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {day.eveningProducts.map((item, idx) => (
                                            <ProductCard key={idx} productType={item.type} product={item.product} />
                                        ))}
                                    </div>
                                </div>

                                {/* Night */}
                                <div className="mb-4">
                                    <h3 className="text-lg font-semibold mb-2">🌙 Night</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {day.nightProducts.map((item, idx) => (
                                            <ProductCard key={idx} productType={item.type} product={item.product} />
                                        ))}
                                    </div>
                                </div>

                                {/* Accessories */}
                                {day.accessoryProducts.length > 0 && (
                                    <div>
                                        <h3 className="text-lg font-semibold mb-2">✨ Accessories</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            {day.accessoryProducts.map((item, idx) => (
                                                <ProductCard key={idx} productType={item.type} product={item.product} />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

function ProductCard({ productType, product }: { productType: string, product: ScrapedProduct | null }) {
    if (!product) {
        return (
            <Card className="p-4">
                <div className="text-center">
                    <p className="font-semibold">{productType}</p>
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mt-2" />
                </div>
            </Card>
        )
    }

    return (
        <Card className="p-4 hover:shadow-lg transition-shadow">
            <img src={product.image} alt={product.name} className="w-full h-48 object-cover rounded mb-2" />
            <p className="font-semibold text-sm mb-1">{product.brand}</p>
            <p className="text-xs text-gray-600 mb-2">{product.name}</p>
            <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-lg">₹{product.price}</span>
                {product.originalPrice && (
                    <span className="text-sm text-gray-500 line-through">₹{product.originalPrice}</span>
                )}
            </div>
            <Button
                className="w-full"
                size="sm"
                onClick={() => window.open(product.url, '_blank')}
            >
                Buy Now
            </Button>
        </Card>
    )
}
