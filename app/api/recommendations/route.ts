import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/neo4j';
import { getUserEmbedding, cosineSimilarity } from '@/lib/ml/user-embedding';

export async function GET(req: NextRequest) {
    try {
        // 1. Get userId from auth token
        const userId = req.headers.get('x-user-id') || '68aabcfe-879c-4ece-b35d-9b8853001bb3'; // Default for testing

        console.log(`[Recommendations] Fetching for user: ${userId}`);

        // 2. Get user embedding from interaction history
        const userEmbedding = getUserEmbedding(userId);

        if (!userEmbedding) {
            console.log('[Recommendations] No user embedding found, returning popular products');
            return getPopularProducts();
        }

        console.log(`[Recommendations] User embedding found (length: ${userEmbedding.length})`);

        // 3. Fetch products with embeddings from Neo4j
        const session = getSession();

        try {
            const result = await session.run(`
        MATCH (p)
        WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
          AND p.embedding IS NOT NULL
        RETURN p
        LIMIT 200
      `);

            const products = result.records.map(r => {
                const props = r.get('p').properties;
                return {
                    id: props.id,
                    name: props.name || props.productDisplayName,
                    price: typeof props.price === 'object' ? props.price.toNumber() : props.price,
                    image_url: props.image_url,
                    rating: typeof props.rating === 'object' ? props.rating.toNumber() : props.rating,
                    category: props.category,
                    brand: props.brand,
                    url: props.url,
                    embedding: props.embedding ? JSON.parse(props.embedding) : null,
                };
            });

            console.log(`[Recommendations] Fetched ${products.length} products with embeddings`);

            // 4. Calculate cosine similarity for each product
            const scoredProducts = products
                .filter(p => p.embedding && p.embedding.length === userEmbedding.length)
                .map(p => ({
                    ...p,
                    similarity: cosineSimilarity(userEmbedding, p.embedding),
                }))
                .filter(p => p.similarity > 0.5) // Only show relevant products
                .sort((a, b) => b.similarity - a.similarity)
                .slice(0, 20); // Top 20 recommendations

            console.log(`[Recommendations] Returning ${scoredProducts.length} personalized recommendations`);
            console.log(`[Recommendations] Top 3 similarities:`, scoredProducts.slice(0, 3).map(p => p.similarity));

            return NextResponse.json({
                recommendations: scoredProducts.map(({ embedding, similarity, ...product }) => ({
                    ...product,
                    recommendationScore: similarity,
                })),
                count: scoredProducts.length,
                personalized: true,
            });

        } finally {
            await session.close();
        }

    } catch (error) {
        console.error('[Recommendations] Error:', error);

        // Fallback to popular products
        return getPopularProducts();
    }
}

// Fallback: Return popular products when personalization fails
async function getPopularProducts() {
    const session = getSession();

    try {
        const result = await session.run(`
      MATCH (p)
      WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
      RETURN p
      ORDER BY COALESCE(p.rating, 0) DESC, COALESCE(p.reviews_count, 0) DESC
      LIMIT 20
    `);

        const products = result.records.map(r => {
            const props = r.get('p').properties;
            return {
                id: props.id,
                name: props.name || props.productDisplayName,
                price: typeof props.price === 'object' ? props.price.toNumber() : props.price,
                image_url: props.image_url,
                rating: typeof props.rating === 'object' ? props.rating.toNumber() : props.rating,
                category: props.category,
                brand: props.brand,
                url: props.url,
            };
        });

        console.log(`[Recommendations] Returning ${products.length} popular products (fallback)`);

        return NextResponse.json({
            recommendations: products,
            count: products.length,
            personalized: false,
        });

    } finally {
        await session.close();
    }
}
