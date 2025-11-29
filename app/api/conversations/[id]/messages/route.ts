import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: conversationId } = await params;
        const authHeader = req.headers.get('authorization');
        const token = authHeader?.replace('Bearer ', '');

        if (!token) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get user from token
        const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token) as any;
        if (!session) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const userId = session.user_id;

        // Fetch messages for this conversation
        const messages = db.prepare(`
      SELECT id, role, content, created_at
      FROM messages
      WHERE conversation_id = ? AND user_id = ?
      ORDER BY created_at ASC
    `).all(conversationId, userId);

        console.log('[Conversations API] Fetched', messages.length, 'messages for conversation:', conversationId);

        return NextResponse.json({
            messages,
            success: true
        });

    } catch (error) {
        console.error('[Conversations API] Error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
