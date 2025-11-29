import { NextRequest, NextResponse } from 'next/server';
import { searchProductsNeo4j } from '@/lib/neo4j';

/**
 * POST /api/search-products-for-trip
 * Search products from Neo4j database for trip planning
 */
export async function POST(req: NextRequest) {
    try {
        const { products, gender } = await req.json();

        if (!products || !Array.isArray(products)) {
            return NextResponse.json({ error: 'Invalid products array' }, { status: 400 });
        }

        console.log('[Search Products] Searching for', products.length, 'product types');
        console.log('[Search Products] Gender filter:', gender);
        console.log('[Search Products] Gender type:', typeof gender);
        console.log('[Search Products] Gender JSON:', JSON.stringify({ gender }));

        const results: Record<string, any[]> = {};

        // Search for each product type in Neo4j (PARALLEL EXECUTION)
        const searchPromises = products.map(async (item: any) => {
            const productType = item.productType;
            try {
                console.log(`[Search Products] Searching for: ${productType}`);

                // Normalize gender
                const normalizedGender = gender ?
                    (gender.toLowerCase() === 'male' || gender.toLowerCase() === 'men' ? 'Men' :
                        gender.toLowerCase() === 'female' || gender.toLowerCase() === 'women' ? 'Women' :
                            gender) : undefined;

                // Search Neo4j
                const searchResult = await searchProductsNeo4j(
                    productType,
                    {
                        productType: productType,
                        gender: normalizedGender,
                        limit: 3,
                    }
                );

                const productList = searchResult || [];

                return {
                    type: productType,
                    products: productList.map((p: any) => ({
                        name: p.name,
                        price: p.price,
                        originalPrice: p.original_price,
                        image: p.images?.[0] || p.image_url || '/placeholder.svg',
                        url: p.url,
                        brand: p.brand,
                    }))
                };
            } catch (error) {
                console.error(`[Search Products] Error searching for ${productType}:`, error);
                return { type: productType, products: [] };
            }
        });

        const searchResults = await Promise.all(searchPromises);

        // Convert array back to object
        searchResults.forEach(result => {
            results[result.type] = result.products;
            console.log(`[Search Products] Found ${result.products.length} products for ${result.type}`);
        });

        return NextResponse.json({
            success: true,
            results,
        });

    } catch (error) {
        console.error('[Search Products] Error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
