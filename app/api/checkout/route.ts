import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
    try {
        const { userId } = await req.json();

        if (!userId) {
            return NextResponse.json(
                { success: false, message: 'User ID required' },
                { status: 400 }
            );
        }

        // Get cart items
        const cartItems = db.prepare('SELECT * FROM cart WHERE user_id = ?').all(userId) as any[];

        if (cartItems.length === 0) {
            return NextResponse.json(
                { success: false, message: 'Cart is empty' },
                { status: 400 }
            );
        }

        // Calculate total
        const total = cartItems.reduce((sum: number, item: any) => sum + (item.price || 0) * item.quantity, 0);

        // Record purchases in user_interactions table
        const now = Date.now();
        for (const item of cartItems) {
            db.prepare(`
                INSERT INTO user_interactions (id, user_id, product_id, interaction_type, product_name, price, created_at)
                VALUES (?, ?, ?, 'purchase', ?, ?, ?)
            `).run(
                uuidv4(),
                userId,
                item.product_id,
                item.name,
                item.price * item.quantity,
                Math.floor(now / 1000)
            );
        }

        // Clear cart
        db.prepare('DELETE FROM cart WHERE user_id = ?').run(userId);

        console.log('[Checkout API] Payment processed:', { userId, total, itemCount: cartItems.length });

        return NextResponse.json({
            success: true,
            message: 'Payment successful!',
            orderId: uuidv4(),
            total,
            itemCount: cartItems.length
        });

    } catch (error) {
        console.error('[Checkout API] Error:', error);
        return NextResponse.json(
            { success: false, message: 'Payment failed' },
            { status: 500 }
        );
    }
}
