import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

// Helper to get userId from request
function getUserId(req: NextRequest): string | null {
    const authHeader = req.headers.get('authorization');
    if (!authHeader) return null;

    try {
        const token = authHeader.replace('Bearer ', '');
        const user: any = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
        return user?.user_id || null;
    } catch (error) {
        console.error('[Conversations API] Auth error:', error);
        return null;
    }
}

/**
 * GET /api/conversations - List all conversations for user
 */
export async function GET(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const conversations = db.prepare(`
            SELECT 
                c.*,
                COUNT(m.id) as message_count,
                MAX(m.created_at) as last_message_at
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            WHERE c.user_id = ?
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            LIMIT 50
        `).all(userId);

        console.log(`[Conversations API] Found ${conversations.length} conversations for user ${userId}`);

        return NextResponse.json({
            conversations,
            count: conversations.length
        });

    } catch (error) {
        console.error('[Conversations API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch conversations', details: String(error) },
            { status: 500 }
        );
    }
}

/**
 * POST /api/conversations - Create new conversation
 */
export async function POST(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { title } = body;

        const id = uuidv4();
        const now = Math.floor(Date.now() / 1000);

        db.prepare(`
            INSERT INTO conversations (id, user_id, title, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
        `).run(id, userId, title || 'New Chat', now, now);

        console.log(`[Conversations API] Created conversation ${id} for user ${userId}`);

        return NextResponse.json({
            id,
            title: title || 'New Chat',
            created_at: now,
            updated_at: now
        });

    } catch (error) {
        console.error('[Conversations API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to create conversation', details: String(error) },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/conversations - Delete conversation
 */
export async function DELETE(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const conversationId = searchParams.get('id');

        if (!conversationId) {
            return NextResponse.json({ error: 'Conversation ID required' }, { status: 400 });
        }

        // Verify ownership
        const conversation: any = db.prepare('SELECT user_id FROM conversations WHERE id = ?').get(conversationId);
        if (!conversation || conversation.user_id !== userId) {
            return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
        }

        // Delete messages first
        db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(conversationId);

        // Delete conversation
        db.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId);

        console.log(`[Conversations API] Deleted conversation ${conversationId}`);

        return NextResponse.json({ success: true });

    } catch (error) {
        console.error('[Conversations API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to delete conversation', details: String(error) },
            { status: 500 }
        );
    }
}

/**
 * PATCH /api/conversations - Update conversation title
 */
export async function PATCH(req: NextRequest) {
    try {
        const userId = getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { id, title } = body;

        if (!id || !title) {
            return NextResponse.json({ error: 'ID and title required' }, { status: 400 });
        }

        // Verify ownership
        const conversation: any = db.prepare('SELECT user_id FROM conversations WHERE id = ?').get(id);
        if (!conversation || conversation.user_id !== userId) {
            return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
        }

        const now = Math.floor(Date.now() / 1000);
        db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?').run(title, now, id);

        console.log(`[Conversations API] Updated conversation ${id} title to "${title}"`);

        return NextResponse.json({ success: true, title });

    } catch (error) {
        console.error('[Conversations API] Error:', error);
        return NextResponse.json(
            { error: 'Failed to update conversation', details: String(error) },
            { status: 500 }
        );
    }
}
