import { NextRequest, NextResponse } from 'next/server';
import { getTrends } from '@/lib/trip-planner/trends';

/**
 * GET /api/trends
 * Fetch fashion trends using LLM analysis
 */
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const season = searchParams.get('season') || 'current';
        const location = searchParams.get('location') || 'global';
        const occasion = searchParams.get('occasion') || undefined;

        console.log('[Trends API] Fetching trends:', { season, location, occasion });

        const trends = await getTrends({ season, location, occasion });

        return NextResponse.json({
            trends,
            success: true,
            cached: true, // Will be true if from cache
        });
    } catch (error) {
        console.error('[Trends API] Error:', error);
        return NextResponse.json(
            {
                error: 'Failed to fetch trends',
                message: error instanceof Error ? error.message : 'Unknown error',
            },
            { status: 500 }
        );
    }
}
