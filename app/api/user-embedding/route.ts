import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { getUserEmbedding, computeUserEmbedding } from '@/lib/ml/user-embedding';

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

// GET - Get user embedding (cached or fresh)
export async function GET(req: Request) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '') || null;
        const user = getUserFromToken(token);

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const forceRefresh = searchParams.get('refresh') === 'true';

        let embedding;
        if (forceRefresh) {
            embedding = computeUserEmbedding(user.id);
        } else {
            embedding = getUserEmbedding(user.id);
        }

        if (!embedding) {
            return NextResponse.json({
                error: 'No interactions found',
                message: 'Start browsing products to build your personalized profile!'
            }, { status: 404 });
        }

        // Get interaction count
        const stats: any = db.prepare(`
            SELECT COUNT(*) as count, MAX(created_at) as last_interaction
            FROM user_interactions
            WHERE user_id = ?
        `).get(user.id);

        return NextResponse.json({
            embedding,
            dimension: embedding.length,
            interactionCount: stats.count,
            lastInteraction: stats.last_interaction,
            message: `Your taste profile is based on ${stats.count} interactions`
        });
    } catch (error) {
        console.error('Get user embedding error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
