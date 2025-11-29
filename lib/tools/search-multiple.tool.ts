import { DynamicStructuredTool } from '@langchain/core/tools';
import { MultiProductSearchSchema } from '../schemas/product-search.schema';
import { searchProductsNeo4j } from '../neo4j';

/**
 * Multi-Product Search Tool
 * For queries like "jeans and top" or "black jeans over 1800 and red tshirt over 1000"
 * Each product can have its own price range, rating, gender, and occasion
 */
export const searchMultipleProductsTool = new DynamicStructuredTool({
    name: 'search_multiple_products',
    description: `Search for MULTIPLE product types in a single query with DIFFERENT filters for each product.

Use this when user asks for 2 or more different product types.

CRITICAL RULES:
1. **Extract at least 1 product type** (REQUIRED)
2. **Extract color for EACH product** separately if mentioned
3. **Extract price range for EACH product** separately if mentioned
4. **Extract rating for EACH product** separately if mentioned
5. **Apply singular-to-plural mapping**: shirt→Shirts, jean→Jeans, top→Tops, watch→Watches

EXAMPLES:
- "jeans and top" → {products: [{productType: "Jeans"}, {productType: "Tops"}]}
- "black jeans over 1800 and red tshirt over 1000" → {products: [{productType: "Jeans", color: "Black", minPrice: 1800}, {productType: "Tshirts", color: "Red", minPrice: 1000}]}
- "white watch under 2000 rating 4+ and black jeans under 3000 rating 4.5+" → {products: [{productType: "Watches", color: "White", maxPrice: 2000, minRating: 4.0}, {productType: "Jeans", color: "Black", maxPrice: 3000, minRating: 4.5}]}`,

    schema: MultiProductSearchSchema,

    func: async (input, runManager) => {
        const { products, _userId, _channel } = input as any;
        const userId = _userId;

        console.log('[LangChain Tool] search_multiple_products called:', {
            products,
        });

        try {
            const allProducts: any[] = [];
            const productCounts: Record<string, number> = {};

            // Search for each product with its own filters
            for (const product of products) {
                const searchQuery = product.color
                    ? `${product.color} ${product.productType}`
                    : product.productType;

                console.log(`[LangChain Tool] Searching for: ${searchQuery}`);

                // Use per-product filters
                const results = await searchProductsNeo4j(searchQuery, {
                    productType: product.productType,
                    color: product.color,
                    minPrice: product.minPrice,      // ✅ Per-product
                    maxPrice: product.maxPrice,      // ✅ Per-product
                    minRating: product.minRating,    // ✅ Per-product
                    gender: product.gender,          // ✅ Per-product
                    occasion: product.occasion,      // ✅ Per-product
                    limit: 4, // 4 per product type
                }, userId);

                allProducts.push(...results);
                productCounts[product.productType] = results.length;
            }

            // Limit total results to 20 (increased from 8) to allow multiple categories
            const limitedProducts = allProducts.slice(0, 20);

            console.log(`[LangChain Tool] Multi-product search: Found ${limitedProducts.length} total products for ${Object.keys(productCounts).join(', ')}`);

            return JSON.stringify({
                products: limitedProducts,
                message: `Found ${limitedProducts.length} products across ${products.length} categories`
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in search_multiple_products:', error);
            return JSON.stringify({
                products: [],
                error: 'Failed to search multiple products',
                message: 'Sorry, I encountered an error while searching. Please try again.'
            });
        }
    }
});