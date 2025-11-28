"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, ShoppingCart, CreditCard, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

interface CartItem {
    id: string
    product_id: string
    name: string
    price: number
    quantity: number
    image_url: string
}

export default function CheckoutPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const userId = searchParams.get("userId")

    const [cartItems, setCartItems] = useState<CartItem[]>([])
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState(false)
    const [paymentSuccess, setPaymentSuccess] = useState(false)

    useEffect(() => {
        if (userId) {
            fetchCartItems()
        }
    }, [userId])

    const fetchCartItems = async () => {
        try {
            const response = await fetch(`/api/cart?userId=${userId}`)
            const data = await response.json()
            setCartItems(data.items || [])
        } catch (error) {
            console.error("Failed to fetch cart:", error)
        } finally {
            setLoading(false)
        }
    }

    const handlePayment = async () => {
        setProcessing(true)

        // Simulate payment processing
        await new Promise((resolve) => setTimeout(resolve, 2000))

        try {
            // Process payment
            const response = await fetch("/api/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId }),
            })

            const data = await response.json()

            if (data.success) {
                setPaymentSuccess(true)
                // Redirect to home after 3 seconds
                setTimeout(() => {
                    router.push("/")
                }, 3000)
            }
        } catch (error) {
            console.error("Payment failed:", error)
            alert("Payment failed. Please try again.")
        } finally {
            setProcessing(false)
        }
    }

    const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const shipping = subtotal > 500 ? 0 : 50
    const total = subtotal + shipping

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <div className="text-lg">Loading checkout...</div>
            </div>
        )
    }

    if (paymentSuccess) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50">
                <Card className="p-8 text-center">
                    <CheckCircle2 className="mx-auto h-16 w-16 text-green-500" />
                    <h1 className="mt-4 text-2xl font-bold">Payment Successful!</h1>
                    <p className="mt-2 text-muted-foreground">
                        Your order has been placed successfully.
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Redirecting to home...
                    </p>
                </Card>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background p-4">
            <div className="mx-auto max-w-4xl">
                {/* Header */}
                <div className="mb-6 flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.back()}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <h1 className="text-2xl font-bold">Checkout</h1>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Cart Items */}
                    <div className="lg:col-span-2">
                        <Card className="p-6">
                            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
                                <ShoppingCart className="h-5 w-5" />
                                Order Summary ({cartItems.length} items)
                            </h2>

                            <div className="space-y-4">
                                {cartItems.map((item) => (
                                    <div key={item.id} className="flex gap-4 border-b pb-4 last:border-0">
                                        <div className="h-20 w-20 overflow-hidden rounded-lg bg-muted">
                                            {item.image_url ? (
                                                <img
                                                    src={item.image_url}
                                                    alt={item.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                                    No image
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="font-medium">{item.name || "Product"}</h3>
                                            <p className="text-sm text-muted-foreground">Qty: {item.quantity}</p>
                                            <p className="mt-1 font-semibold">₹{item.price * item.quantity}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    {/* Payment Summary */}
                    <div className="lg:col-span-1">
                        <Card className="sticky top-4 p-6">
                            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
                                <CreditCard className="h-5 w-5" />
                                Payment Summary
                            </h2>

                            <div className="space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Subtotal</span>
                                    <span className="font-medium">₹{subtotal}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Shipping</span>
                                    <span className="font-medium">
                                        {shipping === 0 ? "FREE" : `₹${shipping}`}
                                    </span>
                                </div>
                                <div className="border-t pt-3">
                                    <div className="flex justify-between text-lg font-bold">
                                        <span>Total</span>
                                        <span>₹{total}</span>
                                    </div>
                                </div>
                            </div>

                            <Button
                                className="mt-6 w-full"
                                size="lg"
                                onClick={handlePayment}
                                disabled={processing || cartItems.length === 0}
                            >
                                {processing ? "Processing..." : `Pay ₹${total}`}
                            </Button>

                            <p className="mt-4 text-center text-xs text-muted-foreground">
                                This is a demo payment. No actual charges will be made.
                            </p>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    )
}
