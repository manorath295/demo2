import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/neo4j';
import { getUserEmbedding, cosineSimilarity, type UserEmbeddingResult } from '@/lib/ml/user-embedding';
import { applyDiversity, type ProductWithScore } from '@/lib/ml/diversity';

// Cold start threshold: users with fewer interactions get popular products
const COLD_START_THRESHOLD = 3;

export async function GET(req: NextRequest) {
    try {
        const userId = req.headers.get('x-user-id') || '68aabcfe-879c-4ece-b35d-9b8853001bb3';

        console.log(`[Recommendations] Fetching for user: ${userId}`);

        // Get user embedding + interaction count
        const { vector: userEmbedding, interactionCount }: UserEmbeddingResult = getUserEmbedding(userId);

        const session = getSession();

        try {
            // 1. Fetch Trending Products (Global Popularity)
            const trendingResult = await session.run(`
                MATCH (p)
                WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                WITH p, COALESCE(p.rating, 0) * 10 + COALESCE(p.reviews_count, 0) as score
                ORDER BY score DESC
                LIMIT 10
                RETURN p
            `);

            // 2. Fetch "Because You Viewed" (Based on last interaction)
            const lastViewedResult = await session.run(`
                MATCH (u:User {id: $userId})-[:INTERACTED_WITH]->(p)
                WHERE p.embedding IS NOT NULL
                WITH p
                ORDER BY rand() // Just pick one recent interaction for variety
                LIMIT 1
                MATCH (other)
                WHERE (other:Product OR other:FashionProduct OR other:LaptopProduct)
                  AND other.id <> p.id
                  AND other.embedding IS NOT NULL
                // Calculate similarity using vector index or manual cosine if index not available
                // For simplicity here, we'll use a category match + rating boost as a proxy if vector search is complex in Cypher
                // But ideally, we use vector similarity. Let's assume we fetch candidates and sort in JS for now.
                RETURN p as source, other as candidate
                LIMIT 50
            `, { userId });

            // 3. Fetch "For You" (Personalized)
            // ... (Existing logic)

            // Process Trending
            const trending = trendingResult.records.map(r => mapRecordToProduct(r.get('p')));

            // Process "Because You Viewed"
            let becauseYouViewed: any[] = [];
            let sourceProduct: any = null;

            if (lastViewedResult.records.length > 0) {
                sourceProduct = mapRecordToProduct(lastViewedResult.records[0].get('source'));
                const candidates = lastViewedResult.records.map(r => mapRecordToProduct(r.get('candidate')));

                // Calculate similarity to source product
                if (sourceProduct.embedding) {
                    const sourceVec = typeof sourceProduct.embedding === 'string' ? JSON.parse(sourceProduct.embedding) : sourceProduct.embedding;
                    becauseYouViewed = candidates
                        .map(p => {
                            const pVec = typeof p.embedding === 'string' ? JSON.parse(p.embedding) : p.embedding;
                            return { ...p, score: cosineSimilarity(sourceVec, pVec) };
                        })
                        .sort((a, b) => b.score - a.score)
                        .slice(0, 5);
                } else {
                    becauseYouViewed = candidates.slice(0, 5);
                }
            }

            // Process "For You"
            let forYou: any[] = [];
            if (!userEmbedding || interactionCount < COLD_START_THRESHOLD) {
                // Cold start: use category diversity
                const popularResult = await getPopularProductsByCategory(session);
                forYou = popularResult;
            } else {
                // Personalized
                const result = await session.run(`
                    MATCH (p)
                    WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                      AND p.embedding IS NOT NULL
                    RETURN p
                    LIMIT 200
                `);

                const products = result.records.map(r => mapRecordToProduct(r.get('p')));

                const scoredProducts = products
                    .filter(p => p.embedding && p.embedding.length === userEmbedding.length)
                    .map(p => ({
                        ...p,
                        finalScore: cosineSimilarity(userEmbedding, p.embedding),
                    }))
                    .filter(p => p.finalScore! > 0.5)
                    .sort((a, b) => b.finalScore! - a.finalScore!);

                forYou = applyDiversity(scoredProducts, 5, 20);
            }

            return NextResponse.json({
                trending,
                becauseYouViewed: {
                    source: sourceProduct ? sourceProduct.name : null,
                    products: becauseYouViewed
                },
                forYou,
                personalized: interactionCount >= COLD_START_THRESHOLD
            });

        } finally {
            await session.close();
        }

    } catch (error) {
        console.error('[Recommendations] Error:', error);
        return NextResponse.json({ error: 'Failed to fetch recommendations' }, { status: 500 });
    }
}

function mapRecordToProduct(node: any) {
    const props = node.properties;
    let embedding = null;
    if (props.embedding) {
        if (Array.isArray(props.embedding)) {
            embedding = props.embedding;
        } else if (typeof props.embedding === 'string') {
            try {
                embedding = JSON.parse(props.embedding);
            } catch (e) { }
        }
    }
    return {
        id: props.id,
        name: props.name || props.productDisplayName,
        price: typeof props.price === 'object' ? props.price.toNumber() : props.price,
        image_url: props.image_url,
        rating: typeof props.rating === 'object' ? props.rating.toNumber() : props.rating,
        category: props.category,
        brand: props.brand,
        url: props.url,
        embedding,
    };
}

async function getPopularProductsByCategory(session: any) {
    const result = await session.run(`
        MATCH (p)
        WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
        WITH p, p.category AS category
        ORDER BY category, COALESCE(p.rating, 0) DESC
        WITH category, collect(p)[0..5] AS topPerCategory
        UNWIND topPerCategory AS p2
        RETURN p2 AS p
        LIMIT 20
    `);
    return result.records.map((r: any) => mapRecordToProduct(r.get('p'))).sort(() => Math.random() - 0.5);
}
