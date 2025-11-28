import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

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

// GET - Fetch cart items
export async function GET(req: Request) {
    try {
        // Support both auth token and userId query parameter
        const { searchParams } = new URL(req.url);
        const userIdParam = searchParams.get('userId');

        let userId: string | null = null;

        // Try to get userId from query parameter first (for checkout page)
        if (userIdParam) {
            userId = userIdParam;
        } else {
            // Fall back to auth token
            const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
            const user = getUserFromToken(token);

            if (!user) {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
            }
            userId = user.id;
        }

        const items = db.prepare('SELECT * FROM cart WHERE user_id = ?').all(userId);

        console.log('[Cart API] Fetched cart for user:', userId, '- Items:', items.length);

        return NextResponse.json({
            items,
            success: true,
            total: (items as any[]).reduce((sum, item: any) => sum + (item.price || 0) * item.quantity, 0),
            itemCount: (items as any[]).reduce((sum, item: any) => sum + item.quantity, 0)
        });
    } catch (error) {
        console.error('Get cart error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

import { getSession } from '@/lib/neo4j';

// POST - Add item to cart
export async function POST(req: Request) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
        const user = getUserFromToken(token);

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { productId, quantity = 1, name, price, image_url } = await req.json();

        if (!productId) {
            return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
        }

        // Resolve canonical product ID from Neo4j
        let canonicalProductId = productId;
        const session = getSession();
        try {
            const result = await session.run(
                `MATCH (p) 
                 WHERE (p:Product OR p:FashionProduct) 
                 AND (
                   p.url = $productId OR 
                   p.productDisplayName = $name OR 
                   p.name = $name OR
                   p.id = $productId
                 )
                 RETURN p.id as id
                 LIMIT 1`,
                { productId, name: name || '' }
            );

            if (result.records.length > 0) {
                const foundId = result.records[0].get('id');
                if (foundId) {
                    canonicalProductId = foundId.toString();
                    console.log(`[Cart] Resolved canonical ID: ${canonicalProductId} for ${name}`);
                }
            }
        } catch (e) {
            console.error('[Cart] Error resolving product ID:', e);
        } finally {
            await session.close();
        }

        // Check if item already exists with canonical ID
        const existingItem: any = db.prepare('SELECT * FROM cart WHERE user_id = ? AND product_id = ?').get(user.id, canonicalProductId);

        if (existingItem) {
            // Update quantity
            db.prepare('UPDATE cart SET quantity = ? WHERE id = ?').run(existingItem.quantity + quantity, existingItem.id);
        } else {
            // Add new item
            db.prepare('INSERT INTO cart (id, user_id, product_id, quantity, name, price, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
                uuidv4(),
                user.id,
                canonicalProductId,
                quantity,
                name,
                price,
                image_url
            );
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Add to cart error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

// DELETE - Remove item from cart
export async function DELETE(req: Request) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
        const user = getUserFromToken(token);

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const productId = searchParams.get('productId');

        if (!productId) {
            return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
        }

        db.prepare('DELETE FROM cart WHERE user_id = ? AND product_id = ?').run(user.id, productId);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Remove from cart error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
