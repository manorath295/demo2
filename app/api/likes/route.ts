import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/neo4j';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

/**
 * Like/Unlike Products API
 * Creates LIKES relationships in Neo4j and tracks interactions in SQLite
 */

// Helper to get userId from request
function getUserId(req: NextRequest): string | null {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) return null;

    // Extract user ID from token (simplified - in production, verify JWT)
    try {
        const token = authHeader.replace('Bearer ', '');
        const user: any = db.prepare('SELECT id FROM users WHERE id IN (SELECT user_id FROM sessions WHERE token = ?)').get(token);
        return user?.id || null;
    } catch (error) {
        console.error('[Likes API] Auth error:', error);
        return null;
    }
}

/**
 * POST /api/likes - Like a product
 */
export async function POST(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { productId, productName, productEmbedding } = body;

        if (!productId) {
            return NextResponse.json({ error: 'productId is required' }, { status: 400 });
        }

        console.log(`[Likes API] User ${userId} liking product ${productId}`);

        // 1. Track interaction in SQLite for ML
        const interactionId = uuidv4();
        db.prepare(`
            INSERT INTO user_interactions (id, user_id, product_id, interaction_type, product_name, product_embedding, created_at)
            VALUES (?, ?, ?, 'like', ?, ?, ?)
        `).run(interactionId, userId, productId, productName || '', productEmbedding || null, Math.floor(Date.now() / 1000));

        console.log(`[Likes API] ✅ Interaction tracked in SQLite`);

        // 2. Create LIKES relationship in Neo4j (for collaborative filtering)
        const session = getSession();
        try {
            // Ensure user node exists in Neo4j
            await session.run(`
                MERGE (u:User {id: $userId})
                ON CREATE SET u.created_at = timestamp()
            `, { userId });

            // Create LIKES relationship
            await session.run(`
                MATCH (u:User {id: $userId})
                MATCH (p)
                WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                  AND (p.url = $productId OR p.id = $productId OR p.name = $productId)
                MERGE (u)-[r:LIKES]->(p)
                ON CREATE SET r.created_at = timestamp()
                RETURN p.name as productName
            `, { userId, productId });

            console.log(`[Likes API] ✅ LIKES relationship created in Neo4j`);

        } finally {
            await session.close();
        }

        // Invalidate user embedding cache (force recompute on next request)
        db.prepare('DELETE FROM user_embeddings WHERE user_id = ?').run(userId);

        return NextResponse.json({
            success: true,
            liked: true,
            message: 'Product liked successfully'
        });

    } catch (error) {
        console.error('[Likes API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to like product', details: String(error) },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/likes - Unlike a product
 */
export async function DELETE(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const productId = searchParams.get('productId');

        if (!productId) {
            return NextResponse.json({ error: 'productId is required' }, { status: 400 });
        }

        console.log(`[Likes API] User ${userId} unliking product ${productId}`);

        // 1. Remove from SQLite (mark as deleted or remove)
        db.prepare(`
            DELETE FROM user_interactions 
            WHERE user_id = ? AND product_id = ? AND interaction_type = 'like'
        `).run(userId, productId);

        // 2. Remove LIKES relationship from Neo4j
        const session = getSession();
        try {
            await session.run(`
                MATCH (u:User {id: $userId})-[r:LIKES]->(p)
                WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                  AND (p.url = $productId OR p.id = $productId OR p.name = $productId)
                DELETE r
            `, { userId, productId });

            console.log(`[Likes API] ✅ LIKES relationship removed from Neo4j`);

        } finally {
            await session.close();
        }

        // Invalidate user embedding cache
        db.prepare('DELETE FROM user_embeddings WHERE user_id = ?').run(userId);

        return NextResponse.json({
            success: true,
            liked: false,
            message: 'Product unliked successfully'
        });

    } catch (error) {
        console.error('[Likes API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to unlike product', details: String(error) },
            { status: 500 }
        );
    }
}

/**
 * GET /api/likes - Get user's liked products
 */
export async function GET(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        console.log(`[Likes API] Fetching liked products for user ${userId}`);

        const session = getSession();
        try {
            const result = await session.run(`
                MATCH (u:User {id: $userId})-[r:LIKES]->(p)
                WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                RETURN p, r.created_at as liked_at
                ORDER BY r.created_at DESC
            `, { userId });

            const likedProducts = result.records.map(record => {
                const props = record.get('p').properties;
                return {
                    id: props.id,
                    name: props.name || props.productDisplayName,
                    price: typeof props.price === 'object' ? props.price.toNumber() : props.price,
                    image_url: props.image_url,
                    rating: typeof props.rating === 'object' ? props.rating.toNumber() : props.rating,
                    category: props.category,
                    brand: props.brand,
                    url: props.url,
                    liked_at: record.get('liked_at'),
                };
            });

            console.log(`[Likes API] Found ${likedProducts.length} liked products`);

            return NextResponse.json({
                likedProducts,
                count: likedProducts.length
            });

        } finally {
            await session.close();
        }

    } catch (error) {
        console.error('[Likes API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch liked products', details: String(error) },
            { status: 500 }
        );
    }
}
