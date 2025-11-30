import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import db from '../db';

/**
 * Loyalty Tier System:
 * - Bronze: Default (₹0 - ₹9,999)
 * - Silver: ₹10,000 - ₹49,999
 * - Gold: ₹50,000 - ₹99,999
 * - Platinum: ₹100,000+
 * 
 * Points: 100 points = ₹1
 */

interface LoyaltyTier {
    tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
    minSpend: number;
    pointsMultiplier: number;
    benefits: string[];
}

const LOYALTY_TIERS: LoyaltyTier[] = [
    {
        tier: 'Bronze',
        minSpend: 0,
        pointsMultiplier: 1,
        benefits: ['Earn 1 point per ₹100 spent', 'Access to exclusive deals']
    },
    {
        tier: 'Silver',
        minSpend: 10000,
        pointsMultiplier: 1.5,
        benefits: ['Earn 1.5 points per ₹100 spent', 'Free shipping on orders above ₹500', 'Early access to sales']
    },
    {
        tier: 'Gold',
        minSpend: 50000,
        pointsMultiplier: 2,
        benefits: ['Earn 2 points per ₹100 spent', 'Free shipping on all orders', 'Priority customer support', 'Birthday rewards']
    },
    {
        tier: 'Platinum',
        minSpend: 100000,
        pointsMultiplier: 3,
        benefits: ['Earn 3 points per ₹100 spent', 'Free express shipping', 'Dedicated account manager', 'Exclusive VIP events', 'Extra 5% off on all purchases']
    }
];

function calculateLoyaltyTier(totalSpent: number): LoyaltyTier {
    // Find the highest tier the user qualifies for
    for (let i = LOYALTY_TIERS.length - 1; i >= 0; i--) {
        if (totalSpent >= LOYALTY_TIERS[i].minSpend) {
            return LOYALTY_TIERS[i];
        }
    }
    return LOYALTY_TIERS[0]; // Default to Bronze
}

function calculatePoints(totalSpent: number, tier: LoyaltyTier): number {
    // 100 points = ₹1, multiplied by tier multiplier
    return Math.floor((totalSpent / 100) * tier.pointsMultiplier);
}

/**
 * Get Loyalty Status Tool
 * Fetches user's loyalty tier and points based on purchase history
 */
export const getLoyaltyStatusTool = new DynamicStructuredTool({
    name: 'get_loyalty_status',
    description: 'Get the user\'s loyalty tier, points, and benefits. Use when user asks about their loyalty status, tier, points, or rewards.',
    schema: z.object({
        _userId: z.string().optional(), // Internal: passed by toolNode
        _channel: z.string().optional(), // Internal: passed by toolNode
    }),
    func: async (input, runManager) => {
        const userId = (input as any)._userId;

        console.log('[LangChain Tool] ========== GET_LOYALTY_STATUS DEBUG ==========');
        console.log('[LangChain Tool] get_loyalty_status called for user:', userId);

        if (!userId) {
            console.log('[LangChain Tool] ❌ No userId provided');
            return JSON.stringify({
                tier: 'Bronze',
                points: 0,
                totalSpent: 0,
                pointsValue: 0,
                benefits: LOYALTY_TIERS[0].benefits,
                nextTier: 'Silver',
                amountToNextTier: 10000,
                message: 'Please log in to view your loyalty status'
            });
        }

        try {
            let totalSpent = 0;
            let purchaseCount = 0;
            let points = 0;

            // Method 1: Try to get from users table first (most reliable)
            try {
                const user: any = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
                console.log('[LangChain Tool] User data:', user);

                if (user) {
                    // Use loyalty_points from users table if available
                    points = user.loyalty_points || 0;

                    // Calculate total spent from loyalty points (reverse calculation)
                    // Assuming Bronze tier (1x multiplier): points = totalSpent / 100
                    totalSpent = points * 100;

                    console.log('[LangChain Tool] Using users table data:', { points, estimatedSpent: totalSpent });
                }
            } catch (userError) {
                console.log('[LangChain Tool] Could not fetch from users table:', userError);
            }

            // Method 2: Try to calculate from user_interactions table
            try {
                const purchaseHistory: any = db.prepare(`
                    SELECT SUM(price) as total_spent, COUNT(*) as purchase_count
                    FROM user_interactions
                    WHERE user_id = ? AND interaction_type = 'purchase'
                `).get(userId);

                if (purchaseHistory && purchaseHistory.total_spent) {
                    totalSpent = purchaseHistory.total_spent;
                    purchaseCount = purchaseHistory.purchase_count || 0;
                    console.log('[LangChain Tool] Purchase history from interactions:', { totalSpent, purchaseCount });
                }
            } catch (interactionError) {
                console.log('[LangChain Tool] Could not fetch from user_interactions:', interactionError);
            }

            // Method 3: Calculate from cart/orders if available
            if (totalSpent === 0) {
                try {
                    const cartTotal: any = db.prepare(`
                        SELECT SUM(price * quantity) as cart_total
                        FROM cart
                        WHERE user_id = ?
                    `).get(userId);

                    if (cartTotal && cartTotal.cart_total) {
                        totalSpent = cartTotal.cart_total;
                        console.log('[LangChain Tool] Calculated from cart:', { totalSpent });
                    }
                } catch (cartError) {
                    console.log('[LangChain Tool] Could not calculate from cart:', cartError);
                }
            }

            // Determine loyalty tier
            const currentTier = calculateLoyaltyTier(totalSpent);

            // Recalculate points based on tier if we didn't get it from users table
            if (points === 0) {
                points = calculatePoints(totalSpent, currentTier);
            }

            const pointsValue = points / 100; // Convert points to INR (100 points = ₹1)

            // Find next tier
            const currentTierIndex = LOYALTY_TIERS.findIndex(t => t.tier === currentTier.tier);
            const nextTier = currentTierIndex < LOYALTY_TIERS.length - 1
                ? LOYALTY_TIERS[currentTierIndex + 1]
                : null;

            const amountToNextTier = nextTier ? nextTier.minSpend - totalSpent : 0;

            console.log('[LangChain Tool] ✅ Loyalty status calculated:', {
                tier: currentTier.tier,
                points,
                pointsValue,
                totalSpent,
                purchaseCount
            });

            const message = `You are a **${currentTier.tier}** tier member with ${points.toLocaleString()} loyalty points (worth ₹${pointsValue.toFixed(2)}). ${totalSpent > 0
                    ? `You've spent ₹${totalSpent.toLocaleString()} so far.`
                    : 'Start shopping to earn points!'
                }${nextTier
                    ? ` Spend ₹${amountToNextTier.toLocaleString()} more to reach ${nextTier.tier} tier!`
                    : ' You\'ve reached the highest tier! 🎉'
                }`;

            return JSON.stringify({
                tier: currentTier.tier,
                points,
                totalSpent,
                pointsValue,
                purchaseCount,
                benefits: currentTier.benefits,
                nextTier: nextTier?.tier || null,
                amountToNextTier: amountToNextTier > 0 ? amountToNextTier : null,
                message
            });
        } catch (error) {
            console.error('[LangChain Tool] ❌ Error in get_loyalty_status:', error);

            // Return a friendly error with default Bronze tier
            return JSON.stringify({
                tier: 'Bronze',
                points: 0,
                totalSpent: 0,
                pointsValue: 0,
                purchaseCount: 0,
                benefits: LOYALTY_TIERS[0].benefits,
                nextTier: 'Silver',
                amountToNextTier: 10000,
                message: `You are currently a **Bronze** tier member. Start shopping to earn points and unlock exclusive benefits!`,
                error: false // Don't show error to user, just give them default status
            });
        }
    }
});
