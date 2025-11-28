import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { AddToCartSchema, GetCouponsSchema, ApplyPromotionSchema } from '../schemas/product-search.schema';
import db from '../db';
import { v4 as uuidv4 } from 'uuid';
import { promotions } from '../mock-data';

// Export loyalty and checkout tools
export { getLoyaltyStatusTool } from './loyalty.tool';
export { checkoutTool } from './checkout.tool';

/**
 * Get Cart Tool
 * Retrieves current cart items for the user
 */
export const getCartTool = new DynamicStructuredTool({
    name: 'get_cart',
    description: 'Get the current items in the user\'s shopping cart. Use when user asks about their cart.',
    schema: z.object({
        _userId: z.string().optional(), // Internal: passed by toolNode
        _channel: z.string().optional(), // Internal: passed by toolNode
    }),
    func: async (input, runManager) => {
        // Get userId from input args (passed by toolNode)
        const userId = (input as any)._userId;

        console.log('[LangChain Tool] ========== GET_CART DEBUG ==========');
        console.log('[LangChain Tool] get_cart called for user:', userId);
        console.log('[LangChain Tool] input:', input);

        if (!userId) {
            console.log('[LangChain Tool] ❌ No userId provided');
            return JSON.stringify({
                items: [],
                total: 0,
                itemCount: 0,
                message: 'Please log in to view your cart'
            });
        }

        try {
            // First, check what's in the cart table
            const allCartItems = db.prepare('SELECT user_id, COUNT(*) as count FROM cart GROUP BY user_id').all();
            console.log('[LangChain Tool] All cart users:', allCartItems);

            // Now query for this specific user
            console.log('[LangChain Tool] Querying cart for userId:', userId);
            const items = db.prepare('SELECT * FROM cart WHERE user_id = ?').all(userId) as any[];
            console.log('[LangChain Tool] Found', items.length, 'items for user', userId);

            if (items.length === 0) {
                console.log('[LangChain Tool] ⚠️ Cart is empty for this user');
                return JSON.stringify({
                    items: [],
                    total: 0,
                    itemCount: 0,
                    message: 'Your cart is empty'
                });
            }

            const total = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
            const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

            console.log('[LangChain Tool] ✅ Cart summary:', { itemCount, total });

            return JSON.stringify({
                items: items.map(item => ({
                    productId: item.product_id,
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    image_url: item.image_url
                })),
                total,
                itemCount,
                message: `You have ${itemCount} items in your cart (Total: ₹${total})`
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in get_cart:', error);
            return JSON.stringify({
                items: [],
                total: 0,
                itemCount: 0,
                error: 'Failed to fetch cart'
            });
        }
    }
});

/**
 * Add to Cart Tool
 */
export const addToCartTool = new DynamicStructuredTool({
    name: 'add_to_cart',
    description: 'Add a product to the user\'s shopping cart',
    schema: AddToCartSchema,
    func: async (input, runManager) => {
        const { productId, quantity } = input;
        const userId = (input as any)._userId; // Get from args instead of metadata

        console.log('[LangChain Tool] add_to_cart called:', { productId, quantity, userId });

        if (!userId) {
            return JSON.stringify({
                success: false,
                message: 'Please log in to add items to cart'
            });
        }

        try {
            // First, fetch product details from Neo4j
            const { getProductByUrl } = await import('../neo4j');

            // Try to get product by URL (productId might be a URL or ID)
            let product = await getProductByUrl(productId);

            // If not found by URL, try searching by ID
            if (!product) {
                const { searchProductsNeo4j } = await import('../neo4j');
                const results = await searchProductsNeo4j('', { limit: 1 });
                product = results.find((p: any) => p.url === productId || String(p.url).includes(productId));
            }

            if (!product) {
                console.error('[LangChain Tool] Product not found:', productId);
                return JSON.stringify({
                    success: false,
                    message: 'Product not found'
                });
            }

            console.log('[LangChain Tool] Found product:', { name: product.name, price: product.price });

            const existingItem: any = db.prepare('SELECT * FROM cart WHERE user_id = ? AND product_id = ?').get(userId, productId);

            if (existingItem) {
                // Update quantity
                db.prepare('UPDATE cart SET quantity = ? WHERE id = ?').run(existingItem.quantity + quantity, existingItem.id);
            } else {
                // Insert new item with product details
                db.prepare(`
                    INSERT INTO cart (id, user_id, product_id, quantity, name, price, image_url) 
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `).run(
                    uuidv4(),
                    userId,
                    productId,
                    quantity,
                    product.name,
                    product.price,
                    product.image_url
                );
            }

            return JSON.stringify({
                success: true,
                message: `Added ${quantity} item(s) to your cart`,
                productId,
                quantity,
                productName: product.name
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in add_to_cart:', error);
            return JSON.stringify({
                success: false,
                error: 'Failed to add to cart'
            });
        }
    }
});

/**
 * Get Available Coupons Tool
 */
export const getCouponsTool = new DynamicStructuredTool({
    name: 'get_available_coupons',
    description: 'Get all available coupon codes and promotions. Use when user asks about coupons, deals, discounts, offers, or promotions.',
    schema: GetCouponsSchema,
    func: async (input, runManager) => {
        const { cartTotal } = input;

        console.log('[LangChain Tool] get_available_coupons called:', { cartTotal });

        const now = new Date();
        const validCoupons = promotions.filter((p) => new Date(p.validUntil) > now);

        const couponsWithApplicability = validCoupons.map((promo) => ({
            code: promo.code,
            discount: promo.discount,
            type: promo.type,
            minPurchase: promo.minPurchase,
            validUntil: promo.validUntil,
            description: promo.description,
            applicable: cartTotal ? cartTotal >= promo.minPurchase : true,
        }));

        return JSON.stringify({
            coupons: couponsWithApplicability,
            count: couponsWithApplicability.length,
            message: `Found ${couponsWithApplicability.length} available coupons`
        });
    }
});

/**
 * Apply Promotion Tool
 */
export const applyPromotionTool = new DynamicStructuredTool({
    name: 'apply_promotion',
    description: 'Check and apply promotion codes to cart. Use when user wants to apply a coupon code.',
    schema: ApplyPromotionSchema,
    func: async (input, runManager) => {
        const { code, cartTotal } = input;

        console.log('[LangChain Tool] apply_promotion called:', { code, cartTotal });

        const promo = promotions.find((p) => p.code.toLowerCase() === code.toLowerCase());

        if (!promo) {
            return JSON.stringify({
                valid: false,
                message: 'Invalid promotion code'
            });
        }

        if (new Date(promo.validUntil) < new Date()) {
            return JSON.stringify({
                valid: false,
                message: 'This coupon has expired'
            });
        }

        if (cartTotal < promo.minPurchase) {
            return JSON.stringify({
                valid: false,
                message: `Minimum purchase of ₹${promo.minPurchase} required. Add ₹${promo.minPurchase - cartTotal} more to use this code.`
            });
        }

        const discount = promo.type === 'percentage' ? (cartTotal * promo.discount) / 100 : promo.discount;

        return JSON.stringify({
            valid: true,
            code: promo.code,
            discount,
            type: promo.type,
            newTotal: cartTotal - discount,
            message: promo.type === 'shipping'
                ? 'Free shipping applied!'
                : `${promo.type === 'percentage' ? promo.discount + '%' : '₹' + promo.discount} discount applied! You save ₹${discount.toFixed(2)}. New total: ₹${(cartTotal - discount).toFixed(2)}`
        });
    }
});
