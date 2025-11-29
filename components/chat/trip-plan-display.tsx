"use client"

import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Sunrise, Sunset, Moon } from "lucide-react"

interface Product {
    name: string
    price: number
    url: string
    image: string
    type: string
}

interface DayPlan {
    day: number
    morning: Product[]
    evening: Product[]
    night: Product[]
}

interface TripPlanProps {
    destination: string
    duration: number
    event: string
    dailyPlans: DayPlan[]
    totalProducts: number
}

export function TripPlanDisplay({ destination, duration, event, dailyPlans, totalProducts }: TripPlanProps) {
    return (
        <Card className="w-full my-4">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    ✈️ Trip Outfit Plan: {destination}
                </CardTitle>
                <CardDescription>
                    {duration} day{duration > 1 ? 's' : ''} • {event} • {totalProducts} products
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Tabs defaultValue="day1" className="w-full">
                    <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${dailyPlans.length}, 1fr)` }}>
                        {dailyPlans.map((plan) => (
                            <TabsTrigger key={plan.day} value={`day${plan.day}`}>
                                Day {plan.day}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    {dailyPlans.map((plan) => (
                        <TabsContent key={plan.day} value={`day${plan.day}`} className="space-y-4">
                            {/* Morning */}
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold mb-3">
                                    <Sunrise className="h-5 w-5 text-orange-500" />
                                    Morning
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {plan.morning.map((product, idx) => (
                                        <ProductCard key={idx} product={product} />
                                    ))}
                                </div>
                            </div>

                            {/* Evening */}
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold mb-3">
                                    <Sunset className="h-5 w-5 text-amber-600" />
                                    Evening
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {plan.evening.map((product, idx) => (
                                        <ProductCard key={idx} product={product} />
                                    ))}
                                </div>
                            </div>

                            {/* Night */}
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold mb-3">
                                    <Moon className="h-5 w-5 text-blue-600" />
                                    Night
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {plan.night.map((product, idx) => (
                                        <ProductCard key={idx} product={product} />
                                    ))}
                                </div>
                            </div>
                        </TabsContent>
                    ))}
                </Tabs>
            </CardContent>
        </Card>
    )
}

function ProductCard({ product }: { product: Product }) {
    return (
        <a
            href={product.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block group"
        >
            <Card className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="aspect-square relative overflow-hidden bg-gray-100">
                    <img
                        src={product.image}
                        alt={product.name}
                        className="object-cover w-full h-full group-hover:scale-105 transition-transform"
                    />
                </div>
                <CardContent className="p-3">
                    <p className="text-sm font-medium line-clamp-2 mb-1">{product.name}</p>
                    <div className="flex items-center justify-between">
                        <p className="text-lg font-bold text-primary">₹{product.price.toLocaleString()}</p>
                        <Badge variant="secondary" className="text-xs">{product.type}</Badge>
                    </div>
                </CardContent>
            </Card>
        </a>
    )
}
