import { DynamicStructuredTool } from '@langchain/core/tools';
import { ProductSearchSchema } from '../schemas/product-search.schema';
import { searchProductsNeo4j } from '../neo4j';

/**
 * Product Search Tool
 * Searches for products using hybrid search (BM25 + Vector + RRF)
 * with strict Zod validation to force productType extraction
 */
export const searchProductsTool = new DynamicStructuredTool({
    name: 'search_products',
    description: `Search for products in the database using hybrid search (BM25 + Vector + RRF).

CRITICAL RULES:
1. **ALWAYS extract productType** from the query (use enum values: Jeans, Shirts, Tops, etc.)
2. **Apply singular-to-plural mapping**: 
   - shirt → Shirts
   - jean → Jeans  
   - watch → Watches
   - top → Tops
   - dress → Dresses
3. **Extract price range** if mentioned:
   - "under 1000" → maxPrice: 1000
   - "between 500 and 1500" → minPrice: 500, maxPrice: 1500
   - "above 2000" → minPrice: 2000
4. **Extract rating filter** if mentioned:
   - "rating above 3.8" → minRating: 3.8
   - "4 star and above" → minRating: 4.0
   - "highly rated" → minRating: 4.0
5. **DO NOT hallucinate** gender/occasion unless explicitly mentioned
6. **Map occasion keywords**:
   - partywear → Party
   - casual → Casual
   - formal → Formal

EXAMPLES:
- "blue jeans under 1000" → {productType: "Jeans", color: "Blue", maxPrice: 1000}
- "red dress for women" → {productType: "Dresses", color: "Red", gender: "Women"}
- "casual shirts rating above 4" → {productType: "Shirts", occasion: "Casual", minRating: 4.0}
- "watch" → {productType: "Watches"}

IMPORTANT: If you cannot determine a specific productType, ASK the user for clarification instead of guessing!`,

    schema: ProductSearchSchema,

    func: async (input, runManager) => {
        const { query, productType, category, brand, maxPrice, minPrice, gender, color, fabric, occasion, minRating, processorBrand, minRam, minStorage } = input;

        console.log('[LangChain Tool] search_products called:', {
            productType,
            color,
            maxPrice,
            minPrice,
            gender,
            occasion,
            minRating
        });

        try {
            // Use productType as query if no explicit query provided
            // This enables BM25 + Vector hybrid search instead of filter-only
            const searchQuery = query || productType || '';

            console.log(`[LangChain Tool] Search query: "${searchQuery}"`);

            // Call Neo4j hybrid search
            const results = await searchProductsNeo4j(searchQuery, {
                productType,
                category,
                brand,
                maxPrice,
                minPrice,
                gender,
                color,
                fabric,
                occasion,
                minRating,
                processorBrand,
                minRam,
                minStorage,
                limit: 8
            });

            console.log(`[LangChain Tool] Found ${results.length} products`);

            return JSON.stringify({
                products: results,
                count: results.length,
                filters: {
                    productType,
                    color,
                    maxPrice,
                    minPrice,
                    gender,
                    occasion,
                    minRating
                },
                message: `Found ${results.length} ${productType} products${maxPrice ? ` under ₹${maxPrice}` : ''}${color ? ` in ${color} color` : ''}${minRating ? ` with rating ${minRating}+` : ''}`
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in search_products:', error);
            return JSON.stringify({
                products: [],
                count: 0,
                error: 'Failed to search products',
                message: 'Sorry, I encountered an error while searching. Please try again.'
            });
        }
    }
});
