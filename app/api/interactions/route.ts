import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';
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

// POST - Track user interaction (click, add_to_cart, etc.)
export async function POST(req: Request) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
        const user = getUserFromToken(token);

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { productId, interactionType, productName } = await req.json();

        if (!productId || !interactionType) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Fetch product embedding from Neo4j
        const session = getSession();
        let productEmbedding = null;
        let canonicalProductId = productId;

        try {
            // Try multiple ways to find the product
            const result = await session.run(
                `MATCH (p) 
                 WHERE (p:Product OR p:FashionProduct) 
                 AND (
                   p.url = $productId OR 
                   p.productDisplayName = $productName OR 
                   p.name = $productName OR
                   p.id = $productId
                 )
                 AND p.embedding IS NOT NULL
                 RETURN p.embedding as embedding, p.productDisplayName as displayName, p.name as name, p.id as id
                 LIMIT 1`,
                { productId, productName }
            );

            if (result.records.length > 0) {
                productEmbedding = result.records[0].get('embedding');
                const foundName = result.records[0].get('displayName') || result.records[0].get('name');
                const foundId = result.records[0].get('id');

                if (foundId) {
                    canonicalProductId = foundId.toString();
                    console.log(`[ML] ✅ Found embedding for: ${foundName} (ID: ${canonicalProductId})`);
                } else {
                    console.log(`[ML] ✅ Found embedding for: ${foundName} (No ID found, using provided ID)`);
                }
            } else {
                console.log(`[ML] ⚠️ No embedding found for product: ${productName || productId}`);
            }
        } catch (e) {
            console.error('[Interactions] Error fetching embedding:', e);
        } finally {
            await session.close();
        }

        // Store interaction in SQLite
        const stmt = db.prepare(`
            INSERT INTO user_interactions (id, user_id, product_id, interaction_type, product_embedding, product_name)
            VALUES (?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            uuidv4(),
            user.id,
            canonicalProductId,
            interactionType,
            productEmbedding ? JSON.stringify(productEmbedding) : null,
            productName || null
        );

        // Invalidate cached user embedding
        db.prepare('DELETE FROM user_embeddings WHERE user_id = ?').run(user.id);

        console.log(`[ML] Tracked ${interactionType} for user ${user.id} on product ${canonicalProductId}`);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Track interaction error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
