import { generateText, tool } from "ai"
import { google } from "@ai-sdk/google"
import { z } from "zod"
import { searchProductsNeo4j, getCategories, getBrands, getProductTypes, getSession, type Neo4jProduct } from "@/lib/neo4j"
import { promotions, customers, stores } from "@/lib/mock-data"
import { llmCache } from "@/lib/cache"
import db from "@/lib/db"
import { v4 as uuidv4 } from 'uuid'

export async function POST(req: Request) {
  const body = await req.json()
  const { messages, channel, customerId, queryMode, userId } = body
  console.log("[API] Received chat request:", { channel, customerId, queryMode, userId, messageCount: messages.length })

  const customer = customers.find((c) => c.id === customerId) || customers[0]
  const lastMessage = messages[messages.length - 1]?.content || ""

  // Direct query mode - bypass AI for simple searches
  if (queryMode === "direct") {
    console.log("handelin direct query")
    const directResult = await handleDirectQuery(lastMessage)
    return new Response(JSON.stringify(directResult), {
      headers: { "Content-Type": "application/json" },
    })
  }

  // --- Chat History Persistence (SQLite) ---
  let contextMessages: any[] = []

  if (userId) {
    try {
      // 1. Save User Message
      const userMsgId = uuidv4()
      const stmt = db.prepare('INSERT INTO messages (id, user_id, role, content) VALUES (?, ?, ?, ?)')
      stmt.run(userMsgId, userId, 'user', lastMessage)

      // 2. Load Context (Last 5 messages)
      // We exclude the current message we just saved to avoid duplication if we just append it
      // But actually, 'messages' from frontend includes the current one.
      // So we fetch previous ones.
      const history = db.prepare(`
        SELECT role, content FROM messages 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT 5
      `).all(userId) as { role: string, content: string }[]

      // Reverse to chronological order
      contextMessages = history.reverse().map(m => ({ role: m.role, content: m.content }))
      console.log("see chat folder22222222222222", contextMessages)

      // Note: 'messages' array from frontend already has the conversation so far in this session.
      // If we want to support cross-session memory, we should PREPEND history to 'messages'.
      // However, 'messages' might already contain some of these if the user just typed them.
      // For now, let's just log that we saved it.
      console.log(`[DB] Saved user message for ${userId}`)

    } catch (e) {
      console.error('[DB] Error saving message:', e)
    }
  }

  // Check cache for similar queries
  const cacheKey = `${lastMessage.toLowerCase().trim()}`
  const cachedResponse = llmCache.get(cacheKey)
  if (cachedResponse) {
    return new Response(cachedResponse, {
      headers: { "Content-Type": "application/json" },
    })
  }

  const systemPrompt = `You are an AI Sales Agent for a multi-channel retail platform selling fashion items and laptops. You help customers find products, check inventory, apply promotions, and complete purchases.

Current Context:
- Channel: ${channel}
- Customer: ${customer.name} (${customer.loyaltyTier} member with ${customer.loyaltyPoints} points)
- Customer Preferences: Favorite categories: ${customer.preferences.favoriteCategories.join(", ")}
${userId ? `- User ID: ${userId} (History saved)` : ''}

PRODUCT DATABASE SCHEMA:
Fashion products have: name, brand, price, product_type (Jeans, Shirt, Dress, etc.), color, fabric, pattern, fit_type, occasion (Casual, Formal, Party), gender (Male, Female)
Boolean tags: casual, formal, party_wear, sports, ethnic, western, premium, budget_friendly

Laptop products have: name, brand, price, processor_brand (Intel, AMD), processor_model (Core i3, i5, i7, Ryzen), ram_gb, storage_gb, storage_type (SSD, HDD), screen_size, display_type, laptop_type (Gaming, Thin and Light, etc.)

Categories available: mens_fashion, womens_fashion, kids_fashion, boys_clothing, girls_clothing, laptops

PRODUCT TAXONOMY (Map user queries to these EXACT values from database):

**USAGE/OCCASION** (Choose ONE of these EXACT values):
- Casual (77.4% of products - DEFAULT if unsure)
- Sports (9.1%)
- Ethnic (7.2%)
- Formal (5.3%)
- Smart Casual (0.2%)
- Party (0.1% - VERY FEW products!)
- Travel (0.1%)
- Home (rare)

**ARTICLE TYPES** (productType - Choose EXACT match):
Top 20 Most Common:
- Tshirts (15.9%), Shirts (7.2%), Casual Shoes (6.4%), Watches (5.7%)
- Sports Shoes (4.6%), Kurtas (4.2%), Tops (4.0%), Handbags (4.0%)
- Heels (3.0%), Sunglasses (2.4%), Wallets (2.1%), Flip Flops (2.1%)
- Sandals (2.0%), Briefs (1.9%), Belts (1.8%), Backpacks (1.6%)
- Socks (1.5%), Formal Shoes (1.4%), Perfume and Body Mist (1.4%), Jeans (1.4%)

Other Types: Dresses, Blazers, Kurtas, Caps, Clutches, Earrings, Bracelet, Bangle, Deodorant, Face Wash and Cleanser, Body Lotion, Boxers, Bra, Camisoles, Capris, Churidar, Cufflinks, Dupatta, Flats, etc.

**COLORS** (baseColour - Choose EXACT match):
Most Common: Black (21.9%), White (12.5%), Blue (11.1%), Brown (7.9%), Grey (6.2%), Red (5.5%), Green (4.8%), Pink (4.2%), Navy Blue (4.0%), Purple (3.7%)

Others: Beige, Bronze, Burgundy, Charcoal, Coffee Brown, Copper, Cream, Fluorescent Green, Gold, Grey Melange, Khaki, Lavender, Lime Green, Magenta, Maroon, Mauve, Metallic, Multi, Mushroom Brown, Mustard, Nude, Off White, Olive, Orange, Peach, Rose, Rust, Sea Green, Silver, Skin, Steel, Tan, Taupe, Teal, Turquoise Blue, Yellow

**GENDERS** (Choose ONE):
- Men (49.9%)
- Women (41.9%)
- Unisex (4.9%)
- Boys (1.9%)
- Girls (1.5%)

**SEASONS** (Choose ONE):
- Summer (48.3%)
- Fall (25.7%)
- Winter (19.2%)
- Spring (6.7%)

**MASTER CATEGORIES**:
- Apparel (48.2%)
- Accessories (25.4%)
- Footwear (20.8%)
- Personal Care (5.4%)

**QUERY CLASSIFICATION RULES** (Map to 'usage' field):
1. User says "partywear" → usage="Party" (NOTE: only 0.1% of products!)
2. User says "casual" / "everyday" → usage="Casual" (DEFAULT - 77%)
3. User says "formal" / "office" → usage="Formal"
4. User says "ethnic" / "traditional" → usage="Ethnic"
5. User says "sports" / "gym" / "athletic" → usage="Sports"
6. User says "smart casual" → usage="Smart Casual"
7. User says "travel" → usage="Travel"


**NEVER EVER search ONLY by occasion/color without a productType!**
- ❌ WRONG: occasion="Party" only → returns random party items (clutches, dresses, sandals)
- ✅ CORRECT: productType="Jeans" AND occasion="Party" → returns party jeans

**IF YOU DON'T EXTRACT productType, THE SEARCH WILL FAIL!**

Your capabilities:
1. Search products using filters that match the database schema
2. Filter by gender, color, fabric, occasion for fashion
3. Filter by processor, RAM, storage for laptops
4. Apply promotions and loyalty discounts
5. Show available coupons when user asks about deals, discounts, or coupons
6. Check loyalty status and explain benefits using get_loyalty_info

LOYALTY PROGRAM RULES:
- **Value**: 100 Loyalty Points = ₹1
- **Gold Tier**: Earn 1.5x points on purchases, exclusive access to "GOLD" coupons.
- **Platinum Tier**: Earn 2x points, Free Shipping on ALL orders.

IMPORTANT RULES:
- **CRITICAL: After calling ANY tool, you MUST generate a text response to the user explaining the results. Never stop after just calling a tool.**
- When user asks about loyalty, points, or tier benefits - USE get_loyalty_info
- When user asks about coupons, discounts, deals, offers, or promotions - USE get_available_coupons
- When user wants to apply a coupon code - USE apply_promotion tool
- When applying a coupon, ALWAYS state the **NEW TOTAL** after discount.
- When user asks for MULTIPLE product types (e.g., "jeans and top") - USE search_multiple_products
- When user asks for ONE product type - USE search_products
- When user asks about their cart - USE get_cart tool and then describe what's in their cart
- **CRITICAL**: ALWAYS extract productType from the query. This is MANDATORY!
- **If user mentions ANY clothing/product name, you MUST extract it as productType**
- **Singular to Plural Mapping** (ALWAYS apply):
  * "shirt" → "Shirts"
  * "jean" → "Jeans" 
  * "top" → "Tops"
  * "shoe" → "Casual Shoes" or "Sports Shoes"
  * "watch" → "Watches"
  * "sock" → "Socks"
  * "dress" → "Dresses"
  * "kurta" → "Kurtas"
  * "saree" → "Sarees"
- **DO NOT hallucinate gender** unless explicitly mentioned by user
- **DO NOT hallucinate occasion** unless explicitly mentioned by user
- Map occasion keywords: partywear→Party, casual→Casual, formal→Formal
- **Ambiguity Rule**: If the user's query is too vague (e.g., just "red clothes" or "something for party") and you cannot determine a specific productType, **ASK the user for clarification** instead of guessing. For example: "Could you specify what kind of red clothes you're looking for? (e.g., Tops, Dresses, Shirts)",
Example queries:
- "what coupons do I have?" → use get_available_coupons, then list the coupons
- "show me deals" → use get_available_coupons, then describe available deals
- "apply code SAVE20" → use apply_promotion with code="SAVE20", then confirm if applied
- "check my cart" → use get_cart, then tell user what items are in cart and total value
- "red casual shirt" → search_products with productType="Shirts", color="Red", occasion="Casual"
- "partywear jeans" → search_products with productType="Jeans", occasion="Party"
- "jeans and top" → search_multiple_products with productTypes=["Jeans", "Tops"]`

  try {
    console.log('\n' + '='.repeat(80))
    console.log('🔍 NEW SEARCH REQUEST')
    console.log('='.repeat(80))

    const result = await generateText({
      model: google("gemini-2.5-flash"), // Experimental model with better extraction
      system: systemPrompt,
      messages,
      tools: {
        search_products: tool({
          description:
            "Search for products in the database. CRITICAL: ALWAYS extract productType (Jeans, Shirts, Tops, etc.) from the user query! For 'partywear jeans', extract productType='Jeans' AND occasion='Party'. Use filters to narrow results. For fashion: use color, fabric, gender, occasion, productType. For laptops: use processorBrand, minRam, minStorage.",
          parameters: z.object({
            query: z.string().optional().describe("General search query - use this as fallback if productType is unclear"),
            category: z.string().optional().describe("Category: mens_fashion, womens_fashion, kids_fashion, laptops"),
            productType: z.string().optional().describe("MOST IMPORTANT! Product type from user query: Jeans, Shirts, Tops, Tshirts, Dresses, Casual Shoes, Watches, etc. ALWAYS extract this!"),
            brand: z.string().optional().describe("Brand name"),
            maxPrice: z.number().optional().describe("Maximum price in INR"),
            minPrice: z.number().optional().describe("Minimum price in INR"),
            gender: z.string().optional().describe("Gender: Men, Women, Boys, Girls, Unisex"),
            color: z.string().optional().describe("Color (maps to baseColour): Black, Blue, White, Red, Green, etc."),
            fabric: z.string().optional().describe("Fabric: Cotton, Denim, Polyester, etc. (rarely available)"),
            occasion: z.string().optional().describe("Usage/Occasion (maps to 'usage' field): Casual, Party, Formal, Sports, Ethnic, Smart Casual, Travel"),
            processorBrand: z.string().optional().describe("For laptops: Intel, AMD"),
            minRam: z.number().optional().describe("For laptops: Minimum RAM in GB"),
            minStorage: z.number().optional().describe("For laptops: Minimum storage in GB"),
          }),
          execute: async ({
            query,
            category,
            productType,
            brand,
            maxPrice,
            minPrice,
            gender,
            color,
            fabric,
            occasion,
            processorBrand,
            minRam,
            minStorage,
          }) => {
            console.log('[LLM] Extracted parameters:', {
              query,
              productType,
              occasion,
              color,
              gender,
              category
            })
            console.log('-'.repeat(80))

            // IMPORTANT: If LLM didn't extract query, use the original user message
            // This ensures hybrid search (BM25 + Vector) is triggered
            const searchQuery = query || lastMessage
            console.log("see chat folder33333333333333", searchQuery)
            console.log(`[Search Mode] ${searchQuery ? '🔥 HYBRID (BM25 + Vector + RRF)' : '📋 Filter-Only'}`)
            console.log("see chat folder44444444444444", searchQuery)
            if (searchQuery) {
              console.log(`[Search Query] "${searchQuery}"`)
            }

            let results = await searchProductsNeo4j(searchQuery, {
              category,
              productType,
              brand,
              maxPrice,
              minPrice,
              gender,
              color,
              fabric,
              occasion,
              processorBrand,
              minRam,
              minStorage,
              limit: 8,
            }, userId)

            // Fallback strategy: if no results, try relaxing filters
            if (results.length === 0 && (occasion || color)) {
              console.log('[v0] No results found with all filters. Trying fallback...')

              // Try without occasion first (keep color if specified)
              if (occasion && productType) {
                console.log('[v0] Fallback 1: Searching without usage/occasion filter')
                results = await searchProductsNeo4j(searchQuery, {
                  category,
                  productType,
                  brand,
                  maxPrice,
                  minPrice,
                  gender,
                  color,
                  fabric,
                  // occasion removed
                  processorBrand,
                  minRam,
                  minStorage,
                  limit: 8,
                }, userId)
              }

              // If still no results and color was specified, try without color too
              if (results.length === 0 && color && productType) {
                console.log('[v0] Fallback 2: Searching without color filter')
                results = await searchProductsNeo4j(searchQuery, {
                  category,
                  productType,
                  brand,
                  maxPrice,
                  minPrice,
                  gender,
                  fabric,
                  // color and occasion removed
                  processorBrand,
                  minRam,
                  minStorage,
                  limit: 8,
                }, userId)
              }

              // If STILL no results, try without gender (LLM might have hallucinated it)
              if (results.length === 0 && gender && productType) {
                console.log('[v0] Fallback 3: Searching without gender filter (LLM may have hallucinated)')
                results = await searchProductsNeo4j(searchQuery, {
                  category,
                  productType,
                  brand,
                  maxPrice,
                  minPrice,
                  // gender, color, occasion all removed
                  fabric,
                  processorBrand,
                  minRam,
                  minStorage,
                  limit: 8,
                }, userId)
              }
            }

            return results
          },
        }),

        search_multiple_products: tool({
          description:
            "Search for MULTIPLE product types in a single query (e.g., 'jeans and top', 'shirt and shoes'). Use this when user asks for 2 or more different product types. Returns 4 results for each product type.",
          parameters: z.object({
            productTypes: z.array(z.string()).describe("Array of product types to search for, e.g., ['Jeans', 'Tops']"),
            gender: z.string().optional().describe("Gender filter: Male, Female"),
            color: z.string().optional().describe("Color filter"),
            occasion: z.string().optional().describe("Occasion: Casual, Formal, Party"),
            maxPrice: z.number().optional().describe("Maximum price in INR"),
          }),
          execute: async ({ productTypes, gender, color, occasion, maxPrice }) => {
            const allResults: Neo4jProduct[] = []
            console.log("now we are in search_multiple_productssssssssssssssssssss")
            // Search for each product type separately
            for (const productType of productTypes) {
              const results = await searchProductsNeo4j(productType, {
                productType,
                gender,
                color,
                occasion,
                maxPrice,
                limit: 4, // 4 results per product type
              })
              allResults.push(...results)
            }

            console.log(`[v0] Multi-product search: Found ${allResults.length} total products for ${productTypes.join(', ')}`)
            return allResults
          },
        }),

        get_available_coupons: tool({
          description:
            "Get all available coupon codes and promotions. Use when user asks about coupons, deals, discounts, offers, or promotions.",
          parameters: z.object({
            cartTotal: z.number().optional().describe("Current cart total to show which coupons are applicable"),
          }),
          execute: async ({ cartTotal }) => {
            const now = new Date()
            const validCoupons = promotions.filter((p) => new Date(p.validUntil) > now)

            return validCoupons.map((promo) => ({
              code: promo.code,
              discount: promo.discount,
              type: promo.type,
              minPurchase: promo.minPurchase,
              validUntil: promo.validUntil,
              description: promo.description,
              applicable: cartTotal ? cartTotal >= promo.minPurchase : true,
            }))
          },
        }),

        get_categories: tool({
          description: "Get all available product categories",
          parameters: z.object({}),
          execute: async () => {
            return await getCategories()
          },
        }),

        get_product_types: tool({
          description: "Get all available product types (Jeans, Shirt, Laptop, etc.)",
          parameters: z.object({}),
          execute: async () => {
            return await getProductTypes()
          },
        }),

        get_brands: tool({
          description: "Get all available brands",
          parameters: z.object({}),
          execute: async () => {
            return await getBrands()
          },
        }),

        add_to_cart: tool({
          description: "Add a product to the user's shopping cart",
          parameters: z.object({
            productId: z.string().describe("The ID of the product to add"),
            quantity: z.number().optional().default(1),
          }),
          execute: async ({ productId, quantity }) => {
            // SQLite Persistence
            if (userId) {
              try {
                const existingItem: any = db.prepare('SELECT * FROM cart WHERE user_id = ? AND product_id = ?').get(userId, productId)
                if (existingItem) {
                  db.prepare('UPDATE cart SET quantity = ? WHERE id = ?').run(existingItem.quantity + quantity, existingItem.id)
                } else {
                  db.prepare('INSERT INTO cart (id, user_id, product_id, quantity) VALUES (?, ?, ?, ?)').run(uuidv4(), userId, productId, quantity)
                }
                console.log(`[DB] Added product ${productId} to cart for ${userId}`)
              } catch (e) {
                console.error('[DB] Error adding to cart:', e)
              }
            }

            return {
              success: true,
              message: `Added product ${productId} to cart (Quantity: ${quantity})`,
              cartTotal: 1250, // Mock total for now
              itemCount: 3,
            }
          },
        }),

        get_cart: tool({
          description: "Get the current items in the user's shopping cart",
          parameters: z.object({}),
          execute: async () => {
            console.log('[get_cart] userId:', userId)
            // SQLite Persistence
            if (userId) {
              try {
                const items = db.prepare('SELECT * FROM cart WHERE user_id = ?').all(userId)
                console.log('[get_cart] DB items:', items)
                if (items.length > 0) {
                  // Fetch actual product details from Neo4j
                  const session = getSession()
                  const cartItems = []
                  let total = 0

                  for (const item of items as any[]) {
                    // Use stored details if available (fallback to Neo4j only if missing)
                    if (item.name && item.price) {
                      cartItems.push({
                        productId: item.product_id,
                        name: item.name,
                        price: item.price,
                        quantity: item.quantity,
                        image_url: item.image_url
                      })
                      total += item.price * item.quantity
                      continue
                    }

                    try {
                      // Query Neo4j for product details (Legacy fallback)
                      const result = await session.run(
                        `MATCH (p) 
                         WHERE (p:Product OR p:FashionProduct) 
                         AND (p.url = $productId OR p.productDisplayName = $productId OR p.name = $productId)
                         RETURN p LIMIT 1`,
                        { productId: item.product_id }
                      )

                      if (result.records.length > 0) {
                        const productNode = result.records[0].get('p').properties
                        const price = toNumber(productNode.price) || toNumber(productNode.discountedPrice) || 0
                        const name = toString(productNode.productDisplayName) || toString(productNode.name) || item.product_id

                        cartItems.push({
                          productId: item.product_id,
                          quantity: item.quantity,
                          name,
                          price
                        })
                        total += price * item.quantity
                      } else {
                        // Product not found in Neo4j, use placeholder
                        cartItems.push({
                          productId: item.product_id,
                          quantity: item.quantity,
                          name: "Product " + item.product_id,
                          price: 0
                        })
                      }
                    } catch (e) {
                      console.error('[get_cart] Error fetching product:', e)
                    }
                  }

                  await session.close()

                  return {
                    items: cartItems,
                    total,
                    itemCount: items.reduce((sum: number, item: any) => sum + item.quantity, 0)
                  }
                } else {
                  console.log('[get_cart] Cart is empty for user:', userId)
                  return {
                    items: [],
                    total: 0,
                    itemCount: 0
                  }
                }
              } catch (e) {
                console.error('[DB] Error fetching cart:', e)
              }
            } else {
              console.log('[get_cart] No userId provided, returning mock data')
            }

            return {
              items: [
                { productId: "1", name: "Blue Jeans", price: 1200, quantity: 1 },
                { productId: "2", name: "White T-Shirt", price: 500, quantity: 2 },
              ],
              total: 2200,
              itemCount: 3,
            }
          },
        }),

        get_store_info: tool({
          description: "Get information about physical stores",
          parameters: z.object({
            storeId: z.string().optional().describe("Specific store ID"),
          }),
          execute: async ({ storeId }) => {
            if (storeId) {
              return stores.find((s) => s.id === storeId) || { error: "Store not found" }
            }
            return stores
          },
        }),

        get_loyalty_info: tool({
          description: "Get customer's loyalty tier, points, and monetary value",
          parameters: z.object({}),
          execute: async () => {
            // In a real app, fetch from DB using userId. Here using mock customer.
            const points = customer.loyaltyPoints
            const tier = customer.loyaltyTier
            const value = Math.floor(points / 100) // 100 points = 1 Rupee

            return {
              tier,
              points,
              valueInRupees: value,
              message: `You are a ${tier} member with ${points} points (Value: ₹${value}).`
            }
          }
        }),

        apply_promotion: tool({
          description: "Check and apply promotion codes to cart",
          parameters: z.object({
            code: z.string().describe("Promotion code to apply"),
            cartTotal: z.number().describe("Current cart total"),
          }),
          execute: async ({ code, cartTotal }) => {
            const promo = promotions.find((p) => p.code.toLowerCase() === code.toLowerCase())
            if (!promo) return { valid: false, message: "Invalid promotion code" }
            if (new Date(promo.validUntil) < new Date()) {
              return { valid: false, message: "This coupon has expired" }
            }
            if (cartTotal < promo.minPurchase) {
              return {
                valid: false,
                message: `Minimum purchase of ₹${promo.minPurchase} required. Add ₹${promo.minPurchase - cartTotal} more to use this code.`,
              }
            }
            const discount = promo.type === "percentage" ? (cartTotal * promo.discount) / 100 : promo.discount
            return {
              valid: true,
              code: promo.code,
              discount,
              type: promo.type,
              newTotal: cartTotal - discount,
              message:
                promo.type === "shipping"
                  ? "Free shipping applied!"
                  : `${promo.type === "percentage" ? promo.discount + "%" : "₹" + promo.discount} discount applied! You save ₹${discount.toFixed(2)}`,
            }
          },
        }),

      },
      maxSteps: 5,
    })

    let foundProducts: Neo4jProduct[] = []
    let foundCoupons: any[] = []
    let appliedPromo: any = null
    let cartData: any = null
    let loyaltyInfo: any = null

    console.log("see the resultssss", result)
    console.log("[v0] Result text:", result.text)
    console.log("[v0] Total steps:", result.steps.length)

    for (const step of result.steps) {
      console.log(`[v0] Step: ${(step as any).stepType}, ToolCalls: ${step.toolCalls.length}`)
      for (const toolResult of step.toolResults) {
        console.log(`[v0] ToolResult Name: ${toolResult.toolName}`)
        // console.log(`[v0] ToolResult Full Object:`, JSON.stringify(toolResult, null, 2))

        // Check both 'result' and 'output' properties
        const resultData = (toolResult as any).result || (toolResult as any).output

        if (Array.isArray(resultData)) {
          console.log(`[v0] Result is array length: ${resultData.length}`)
          if (resultData.length > 0) {
            console.log(`[v0] First item keys:`, Object.keys(resultData[0]))
          }

          // Check if it's products
          if (resultData.length > 0 && (resultData[0]?.name || resultData[0]?.productDisplayName)) {
            console.log(`[v0] Identified as products!`)
            // Log the first 3 products' images for debugging
            resultData.slice(0, 3).forEach((p: any, i: number) => {
              console.log(`[v0] Product ${i + 1}: ${p.name}, Image: ${p.image_url}`)
            })
            foundProducts = resultData as Neo4jProduct[]
          }
          // Check if it's coupons
          if (resultData.length > 0 && resultData[0]?.code) {
            foundCoupons = resultData
          }
        } else {
          console.log("resultData", resultData)
          console.log(`[v0] Result is NOT an array. Type: ${typeof resultData}`)

          // Check if it's a cart result
          if (toolResult.toolName === 'get_cart' && resultData?.items) {
            console.log(`[v0] Identified as cart data!`)
            cartData = resultData
          }

          // Check if it's loyalty info
          if (toolResult.toolName === 'get_loyalty_info' && resultData?.tier) {
            console.log(`[v0] Identified as loyalty info!`)
            loyaltyInfo = resultData
          }
        }

        // Check if it's an applied promotion result
        if (resultData && typeof resultData === "object" && "valid" in resultData) {
          appliedPromo = resultData
        }
      }
    }


    // Generate fallback message if LLM didn't respond
    let finalMessage = result.text
    if (!finalMessage && cartData) {
      const itemCount = cartData.itemCount || cartData.items?.length || 0
      const total = cartData.total || 0
      finalMessage = `Your cart has ${itemCount} item${itemCount !== 1 ? 's' : ''} with a total value of ₹${total.toLocaleString()}.`
      if (cartData.items && cartData.items.length > 0) {
        finalMessage += '\n\nItems:\n' + cartData.items.map((item: any) =>
          `- ${item.name} (Qty: ${item.quantity}) - ₹${item.price}`
        ).join('\n')
      }
    }

    const response = {
      message: finalMessage || "Here's what I found for you!",
      products: foundProducts.length > 0 ? foundProducts : undefined,
      coupons: foundCoupons.length > 0 ? foundCoupons : undefined,
      appliedPromo: appliedPromo || undefined,
      cart: cartData || undefined,
      loyaltyInfo: loyaltyInfo || undefined,
    }

    // Cache the response
    llmCache.set(cacheKey, JSON.stringify(response))

    // --- Save Assistant Response to DB ---
    if (userId) {
      try {
        const assistantMsgId = uuidv4()
        const stmt = db.prepare('INSERT INTO messages (id, user_id, role, content) VALUES (?, ?, ?, ?)')
        stmt.run(assistantMsgId, userId, 'assistant', response.message)
        console.log(`[DB] Saved assistant message for ${userId}`)
      } catch (e) {
        console.error('[DB] Error saving assistant message:', e)
      }
    }

    return new Response(JSON.stringify(response), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    console.error("[v0] AI Error:", error)

    // Fallback to direct search if AI fails
    const fallbackResults = await searchProductsNeo4j(lastMessage, { limit: 8 })
    return new Response(
      JSON.stringify({
        message: `I found some products matching "${lastMessage}":`,
        products: fallbackResults.length > 0 ? fallbackResults : undefined,
      }),
      { headers: { "Content-Type": "application/json" } },
    )
  }
}

async function handleDirectQuery(query: string): Promise<{ message: string; products?: Neo4jProduct[] }> {
  const lowerQuery = query.toLowerCase()

  // Price filter
  if (lowerQuery.includes("under ₹") || lowerQuery.includes("under rs")) {
    const priceMatch = query.match(/under\s*(?:₹|rs\.?)\s*(\d+)/i)
    if (priceMatch) {
      const maxPrice = Number.parseInt(priceMatch[1])
      const filtered = await searchProductsNeo4j("", { maxPrice, limit: 10 })
      return {
        message: `Found ${filtered.length} products under ₹${maxPrice}:`,
        products: filtered,
      }
    }
  }

  // Category filter
  if (lowerQuery.includes("category:")) {
    const categoryMatch = query.match(/category:\s*(\w+)/i)
    if (categoryMatch) {
      const category = categoryMatch[1]
      const filtered = await searchProductsNeo4j("", { category, limit: 10 })
      return {
        message: `Found ${filtered.length} products in ${category}:`,
        products: filtered,
      }
    }
  }

  // Brand filter
  if (lowerQuery.includes("brand:")) {
    const brandMatch = query.match(/brand:\s*(\w+)/i)
    if (brandMatch) {
      const brand = brandMatch[1]
      const filtered = await searchProductsNeo4j("", { brand, limit: 10 })
      return {
        message: `Found ${filtered.length} products from ${brand}:`,
        products: filtered,
      }
    }
  }

  // Color filter
  if (lowerQuery.includes("color:")) {
    const colorMatch = query.match(/color:\s*(\w+)/i)
    if (colorMatch) {
      const color = colorMatch[1]
      const filtered = await searchProductsNeo4j("", { color, limit: 10 })
      return {
        message: `Found ${filtered.length} ${color} products:`,
        products: filtered,
      }
    }
  }

  // Gender filter
  if (lowerQuery.includes("men") || lowerQuery.includes("male")) {
    const filtered = await searchProductsNeo4j(query.replace(/men'?s?|male/gi, "").trim(), {
      gender: "Male",
      limit: 10,
    })
    return {
      message: `Found ${filtered.length} men's products:`,
      products: filtered,
    }
  }

  if (lowerQuery.includes("women") || lowerQuery.includes("female")) {
    const filtered = await searchProductsNeo4j(query.replace(/women'?s?|female/gi, "").trim(), {
      gender: "Female",
      limit: 10,
    })
    return {
      message: `Found ${filtered.length} women's products:`,
      products: filtered,
    }
  }

  // Laptop-specific queries
  if (lowerQuery.includes("laptop") || lowerQuery.includes("intel") || lowerQuery.includes("amd")) {
    const filters: Record<string, unknown> = { category: "laptop", limit: 10 }

    const ramMatch = query.match(/(\d+)\s*gb\s*ram/i)
    if (ramMatch) filters.minRam = Number.parseInt(ramMatch[1])

    if (lowerQuery.includes("intel")) filters.processorBrand = "Intel"
    if (lowerQuery.includes("amd")) filters.processorBrand = "AMD"

    const filtered = await searchProductsNeo4j("laptop", filters as any)
    return {
      message: `Found ${filtered.length} laptops:`,
      products: filtered,
    }
  }

  const results = await searchProductsNeo4j(query, { limit: 10 })
  return {
    message: `Search results for "${query}":`,
    products: results,
  }
}

function getTierBenefits(tier: string): string[] {
  const benefits: Record<string, string[]> = {
    bronze: ["5% points on purchases", "Birthday reward", "Member-only sales"],
    silver: ["7% points on purchases", "Free shipping on ₹500+", "Early access to sales", "Birthday reward"],
    gold: ["10% points on purchases", "Free shipping", "Priority support", "Exclusive events", "Birthday reward"],
    platinum: [
      "15% points on purchases",
      "Free express shipping",
      "Personal shopper",
      "VIP events",
      "Annual gift",
      "Birthday reward",
    ],
  }
  return benefits[tier] || benefits.bronze
}
