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
            // Calculate total spent from user_interactions table
            const purchaseHistory: any = db.prepare(`
                SELECT SUM(price) as total_spent, COUNT(*) as purchase_count
                FROM user_interactions
                WHERE user_id = ? AND interaction_type = 'purchase'
            `).get(userId);

            const totalSpent = purchaseHistory?.total_spent || 0;
            const purchaseCount = purchaseHistory?.purchase_count || 0;

            console.log('[LangChain Tool] Purchase history:', { totalSpent, purchaseCount });

            // Determine loyalty tier
            const currentTier = calculateLoyaltyTier(totalSpent);
            const points = calculatePoints(totalSpent, currentTier);
            const pointsValue = points / 100; // Convert points to INR (100 points = ₹1)

            // Find next tier
            const currentTierIndex = LOYALTY_TIERS.findIndex(t => t.tier === currentTier.tier);
            const nextTier = currentTierIndex < LOYALTY_TIERS.length - 1
                ? LOYALTY_TIERS[currentTierIndex + 1]
                : null;

            const amountToNextTier = nextTier ? nextTier.minSpend - totalSpent : 0;

            console.log('[LangChain Tool] ✅ Loyalty status:', {
                tier: currentTier.tier,
                points,
                pointsValue,
                totalSpent
            });

            return JSON.stringify({
                tier: currentTier.tier,
                points,
                totalSpent,
                pointsValue,
                purchaseCount,
                benefits: currentTier.benefits,
                nextTier: nextTier?.tier || null,
                amountToNextTier: amountToNextTier > 0 ? amountToNextTier : null,
                message: `You are a ${currentTier.tier} member with ${points} points (worth ₹${pointsValue.toFixed(2)}). You've spent ₹${totalSpent} so far.${nextTier ? ` Spend ₹${amountToNextTier} more to reach ${nextTier.tier} tier!` : ' You\'ve reached the highest tier!'}`
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in get_loyalty_status:', error);
            return JSON.stringify({
                tier: 'Bronze',
                points: 0,
                totalSpent: 0,
                pointsValue: 0,
                benefits: LOYALTY_TIERS[0].benefits,
                error: 'Failed to fetch loyalty status'
            });
        }
    }
});
