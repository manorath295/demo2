import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { getUserEmbedding, cosineSimilarity } from '@/lib/ml/user-embedding';
import { getSession } from '@/lib/neo4j';

// Helper to verify session token
function getUserFromToken(token: string | null): any {
    if (!token) return null;

    const session: any = db.prepare(`
    SELECT s.user_id, u.email, u.name 
    FROM sessions s 
    JOIN users u ON s.user_id = u.id 
    WHERE s.token = ? AND s.expires_at > ?
  `).get(token, Date.now());

    return session ? { id: session.user_id, email: session.email, name: session.name } : null;
}

// GET - Get personalized recommendations
export async function GET(req: Request) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
        const user = getUserFromToken(token);

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get user embedding
        const userEmbedding = getUserEmbedding(user.id);

        if (!userEmbedding) {
            return NextResponse.json({
                error: 'No preferences found',
                message: 'Start browsing products to get personalized recommendations!',
                recommendations: []
            }, { status: 200 });
        }

        // Fetch all products with embeddings from Neo4j
        const session = getSession();

        try {
            console.log(`[Recommendations] Fetching products with embeddings for user ${user.id}`);

            const result = await session.run(`
                MATCH (p)
                WHERE (p:Product OR p:FashionProduct) 
                AND p.embedding IS NOT NULL
                RETURN p.url as url, 
                       p.name as name, 
                       p.productDisplayName as displayName,
                       p.price as price, 
                       p.image_url as image_url, 
                       p.rating as rating,
                       p.brand as brand, 
                       p.embedding as embedding
                LIMIT 200
            `);

            if (result.records.length === 0) {
                console.log('[Recommendations] No products with embeddings found in Neo4j');
                return NextResponse.json({
                    error: 'No products available',
                    message: 'No products with embeddings found in the database',
                    recommendations: []
                }, { status: 200 });
            }

            const products = result.records.map(record => {
                const price = record.get('price');
                return {
                    url: record.get('url') || `product-${Math.random()}`,
                    name: record.get('name') || record.get('displayName') || 'Unknown Product',
                    price: (price && typeof price === 'object' && 'toNumber' in price) ? price.toNumber() : (price || 0),
                    image_url: record.get('image_url') || '/placeholder.jpg',
                    rating: record.get('rating') || 0,
                    brand: record.get('brand') || '',
                    embedding: record.get('embedding')
                };
            });

            console.log(`[Recommendations] Found ${products.length} products with embeddings`);

            // Calculate similarity scores
            const scoredProducts = products
                .map(product => {
                    const similarity = cosineSimilarity(userEmbedding, product.embedding);
                    return {
                        ...product,
                        similarity,
                        embedding: undefined // Don't send embedding to client
                    };
                })
                .filter(p => p.similarity > 0.5) // Only show reasonably similar items
                .sort((a, b) => b.similarity - a.similarity)
                .slice(0, 20); // Top 20 recommendations

            console.log(`[Recommendations] Found ${scoredProducts.length} personalized items for user ${user.id}`);

            return NextResponse.json({
                recommendations: scoredProducts,
                count: scoredProducts.length,
                message: `Based on your ${scoredProducts.length} most similar items`
            });

        } finally {
            await session.close();
        }

    } catch (error) {
        console.error('Get recommendations error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
