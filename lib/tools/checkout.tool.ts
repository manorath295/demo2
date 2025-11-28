import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import db from '../db';

/**
 * Checkout Tool
 * Initiates checkout process and returns checkout URL
 */
export const checkoutTool = new DynamicStructuredTool({
    name: 'initiate_checkout',
    description: 'Initiate checkout process when user wants to pay or checkout. Use when user says "checkout", "make payment", "pay now", or similar.',
    schema: z.object({
        _userId: z.string().optional(), // Internal: passed by toolNode
        _channel: z.string().optional(), // Internal: passed by toolNode
    }),
    func: async (input, runManager) => {
        const userId = (input as any)._userId;

        console.log('[LangChain Tool] ========== INITIATE_CHECKOUT DEBUG ==========');
        console.log('[LangChain Tool] initiate_checkout called for user:', userId);

        if (!userId) {
            console.log('[LangChain Tool] ❌ No userId provided');
            return JSON.stringify({
                success: false,
                message: 'Please log in to checkout',
                checkoutUrl: null
            });
        }

        try {
            // Get cart items
            const items = db.prepare('SELECT * FROM cart WHERE user_id = ?').all(userId) as any[];

            if (items.length === 0) {
                console.log('[LangChain Tool] ⚠️ Cart is empty');
                return JSON.stringify({
                    success: false,
                    message: 'Your cart is empty. Add some items before checkout.',
                    checkoutUrl: null
                });
            }

            const total = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
            const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

            console.log('[LangChain Tool] ✅ Checkout initiated:', { itemCount, total });

            // Return checkout URL
            const checkoutUrl = `/checkout?userId=${userId}`;

            return JSON.stringify({
                success: true,
                message: `Ready to checkout! You have ${itemCount} items totaling ₹${total}. Click the button below to proceed to payment.`,
                checkoutUrl,
                itemCount,
                total
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in initiate_checkout:', error);
            return JSON.stringify({
                success: false,
                message: 'Failed to initiate checkout',
                checkoutUrl: null,
                error: 'Checkout failed'
            });
        }
    }
});
