export interface Product {
  // Common fields
  url: string
  name: string
  price: number
  original_price?: number
  discount?: number | string
  rating: number
  reviews_count: number
  image_url: string
  images?: string[]
  description: string
  brand: string
  category: string
  gender?: string

  // Fashion-specific fields
  product_type?: string
  fabric?: string
  material?: string
  pattern?: string
  color?: string
  fit_type?: string
  length?: string
  neck_type?: string
  sleeve_length?: string
  closure_type?: string
  occasion?: string
  season?: string
  wash_care?: string

  // Boolean flags for fashion
  formal?: boolean
  casual?: boolean
  party_wear?: boolean
  sports?: boolean
  ethnic?: boolean
  western?: boolean
  premium?: boolean
  budget_friendly?: boolean

  // Laptop-specific fields
  processor_brand?: string
  processor_model?: string
  processor_generation?: string
  processor_cores?: number
  clock_speed?: string
  ram_gb?: number
  ram_type?: string
  storage_gb?: number
  storage_type?: string
  gpu_brand?: string
  gpu_model?: string
  has_dedicated_gpu?: boolean
  screen_size?: number
  resolution?: string
  refresh_rate?: number
  display_type?: string
  laptop_type?: string
  weight_kg?: number
  os?: string
  warranty?: string
}

export interface StoreAvailability {
  storeId: string
  storeName: string
  location: string
  available: boolean
  quantity: number
}

export interface Customer {
  id: string
  name: string
  email: string
  loyaltyTier: "bronze" | "silver" | "gold" | "platinum"
  loyaltyPoints: number
  purchaseHistory: PurchaseHistory[]
  preferences: CustomerPreferences
}

export interface PurchaseHistory {
  orderId: string
  date: string
  products: { productId: string; quantity: number }[]
  total: number
}

export interface CustomerPreferences {
  favoriteCategories: string[]
  favoriteBrands: string[]
  priceRange: { min: number; max: number }
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  products?: Product[]
  actions?: AgentAction[]
  timestamp: Date
}

export interface AgentAction {
  type: "inventory_check" | "recommendation" | "payment" | "reservation" | "loyalty"
  status: "pending" | "completed" | "failed"
  data?: Record<string, unknown>
}

export type Channel = "web" | "mobile" | "kiosk" | "whatsapp" | "voice"

export type Intent =
  | "product_search"
  | "filter_search"
  | "inventory_check"
  | "product_details"
  | "fallback_search"
  | "general_chat"
  | "add_to_cart"
  | "checkout"
  | "apply_coupon"
  | "get_coupons"
  | "track_order"

export interface Coupon {
  code: string
  discount: number
  type: "percentage" | "fixed" | "shipping"
  minPurchase: number
  validUntil: string
  description?: string
}

export interface AppliedCoupon {
  code: string
  discount: number
  type: "percentage" | "fixed" | "shipping"
  savings: number
}
