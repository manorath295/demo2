import { DynamicStructuredTool } from '@langchain/core/tools';
import { MultiProductSearchSchema } from '../schemas/product-search.schema';
import { searchProductsNeo4j } from '../neo4j';

/**
 * Multi-Product Search Tool
 * For queries like "jeans and top" or "white watch black jeans red top"
 */
export const searchMultipleProductsTool = new DynamicStructuredTool({
    name: 'search_multiple_products',
    description: `Search for MULTIPLE product types in a single query (e.g., 'jeans and top', 'white watch black jeans red top').

Use this when user asks for 2 or more different product types.

CRITICAL RULES:
1. **Extract at least 1 product type** (REQUIRED)
2. **Extract color for EACH product** separately if mentioned
3. **Apply singular-to-plural mapping**: shirt→Shirts, jean→Jeans, top→Tops, watch→Watches

EXAMPLES:
- "jeans and top" → {products: [{productType: "Jeans"}, {productType: "Tops"}]}
- "white watch black jeans red top" → {products: [{productType: "Watches", color: "White"}, {productType: "Jeans", color: "Black"}, {productType: "Tops", color: "Red"}]}
- "red dress and blue shoes" → {products: [{productType: "Dresses", color: "Red"}, {productType: "Casual Shoes", color: "Blue"}]}`,

    schema: MultiProductSearchSchema,

    func: async (input, runManager) => {
        const { products, gender, occasion, maxPrice, minRating } = input;

        console.log('[LangChain Tool] search_multiple_products called:', {
            products,
            gender,
            occasion,
            maxPrice,
            minRating
        });

        try {
            const allResults: any[] = [];

            // Search for each product type separately
            for (const product of products) {
                const { productType, color } = product;

                // Construct search query: "color productType" (e.g., "black Jeans")
                const searchQuery = color ? `${color} ${productType}` : productType;

                console.log(`[LangChain Tool] Searching for: ${searchQuery}`);

                const results = await searchProductsNeo4j(searchQuery, {
                    productType,
                    gender,
                    color,
                    occasion,
                    maxPrice,
                    minRating,
                    limit: 4 // 4 results per product type
                });

                allResults.push(...results);
            }

            const productTypes = products.map(p => p.productType).join(', ');
            console.log(`[LangChain Tool] Multi-product search: Found ${allResults.length} total products for ${productTypes}`);

            return JSON.stringify({
                products: allResults,
                count: allResults.length,
                productTypes,
                message: `Found ${allResults.length} products across ${products.length} categories: ${productTypes}`
            });
        } catch (error) {
            console.error('[LangChain Tool] Error in search_multiple_products:', error);
            return JSON.stringify({
                products: [],
                count: 0,
                error: 'Failed to search multiple products',
                message: 'Sorry, I encountered an error while searching. Please try again.'
            });
        }
    }
});
