/**
 * Diversity Filter for Recommendations
 * 
 * Prevents category spam by limiting the number of products per category.
 * Ensures users see a diverse mix of products instead of 20 laptops or 20 jeans.
 */

export interface ProductWithScore {
    id: string;
    name: string;
    category?: string;
    finalScore?: number;
    recommendationScore?: number;
    [key: string]: any;
}

/**
 * Apply diversity filtering to product recommendations
 * 
 * @param products - Array of products sorted by score (highest first)
 * @param maxPerCategory - Maximum products allowed per category (default: 5)
 * @param maxTotal - Maximum total products to return (default: 20)
 * @returns Diversified array of products
 * 
 * @example
 * const diversified = applyDiversity(scoredProducts, 5, 20);
 * // Result: Max 5 laptops, 5 fashion items, 5 accessories, etc.
 */
export function applyDiversity(
    products: ProductWithScore[],
    maxPerCategory: number = 5,
    maxTotal: number = 20
): ProductWithScore[] {
    const categoryCounts: Record<string, number> = {};
    const result: ProductWithScore[] = [];

    console.log(`[Diversity] Input: ${products.length} products`);

    for (const product of products) {
        // Normalize category name
        const category = (product.category || 'unknown').toLowerCase().trim();
        const currentCount = categoryCounts[category] ?? 0;

        // Skip if category limit reached
        if (currentCount >= maxPerCategory) {
            console.log(`[Diversity] Skipping ${product.name} - ${category} limit reached (${maxPerCategory})`);
            continue;
        }

        // Add product and increment count
        categoryCounts[category] = currentCount + 1;
        result.push(product);

        // Stop if we have enough products
        if (result.length >= maxTotal) {
            break;
        }
    }

    // Log category distribution
    console.log(`[Diversity] Category distribution:`, categoryCounts);
    console.log(`[Diversity] Output: ${result.length} diversified products`);

    return result;
}

/**
 * Get category distribution statistics
 * Useful for debugging and analytics
 */
export function getCategoryStats(products: ProductWithScore[]): Record<string, number> {
    const stats: Record<string, number> = {};

    for (const product of products) {
        const category = (product.category || 'unknown').toLowerCase().trim();
        stats[category] = (stats[category] ?? 0) + 1;
    }

    return stats;
}
