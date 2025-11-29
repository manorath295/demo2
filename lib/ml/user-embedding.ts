/**
 * ML User Embedding Computation
 * 
 * This module computes a user's preference embedding by analyzing their interaction history.
 * The embedding represents the user's "taste profile" in vector space.
 * 
 * Algorithm:
 * 1. Fetch last N interactions (clicks, cart additions, purchases)
 * 2. Apply weights based on interaction type and recency
 * 3. Compute weighted average of product embeddings
 * 4. Cache result for fast retrieval
 */

import db from '@/lib/db';

// Interaction type weights (how important each action is)
const INTERACTION_WEIGHTS = {
    'purchase': 5.0,      // Strongest signal
    'like': 4.0,          // Very strong signal (explicit preference)
    'add_to_cart': 3.0,   // Strong signal
    'click': 1.0,         // Medium signal
    'view': 0.5           // Weak signal
} as const;

// Time decay: how quickly old interactions lose importance
const TIME_DECAY_DAYS = 30; // Half-life of 30 days

// Maximum interactions to consider
const MAX_INTERACTIONS = 50;

interface Interaction {
    product_embedding: string;
    created_at: number;
    interaction_type: keyof typeof INTERACTION_WEIGHTS;
}

/**
 * User Embedding Result
 * Includes both the embedding vector and interaction count for cold-start detection
 */
export interface UserEmbeddingResult {
    vector: number[] | null;
    interactionCount: number;
}

/**
 * Compute cosine similarity between two vectors
 */
export function cosineSimilarity(vec1: number[], vec2: number[]): number {
    if (vec1.length !== vec2.length) return 0;

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < vec1.length; i++) {
        dotProduct += vec1[i] * vec2[i];
        norm1 += vec1[i] * vec1[i];
        norm2 += vec2[i] * vec2[i];
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
}

/**
 * Compute time decay weight
 * Recent interactions get higher weight
 */
function getTimeDecayWeight(createdAt: number): number {
    const now = Date.now() / 1000; // Convert to seconds
    const ageInDays = (now - createdAt) / 86400; // 86400 seconds in a day

    // Exponential decay: weight = e^(-age / decay_period)
    return Math.exp(-ageInDays / TIME_DECAY_DAYS);
}

/**
 * Compute weighted average of embeddings
 */
function weightedAverage(embeddings: { embedding: number[], weight: number }[]): number[] {
    if (embeddings.length === 0) return [];

    const embeddingDim = embeddings[0].embedding.length;
    const result = new Array(embeddingDim).fill(0);
    let totalWeight = 0;

    for (const { embedding, weight } of embeddings) {
        for (let i = 0; i < embeddingDim; i++) {
            result[i] += embedding[i] * weight;
        }
        totalWeight += weight;
    }

    // Normalize by total weight
    if (totalWeight > 0) {
        for (let i = 0; i < embeddingDim; i++) {
            result[i] /= totalWeight;
        }
    }

    return result;
}

/**
 * Compute user embedding from interaction history
 * This is the core ML algorithm
 */
export function computeUserEmbedding(userId: string): number[] | null {
    console.log(`[ML] Computing user embedding for ${userId}`);

    // 1. Fetch recent interactions
    const interactions = db.prepare(`
    SELECT product_embedding, created_at, interaction_type 
    FROM user_interactions 
    WHERE user_id = ? AND product_embedding IS NOT NULL
    ORDER BY created_at DESC 
    LIMIT ?
  `).all(userId, MAX_INTERACTIONS) as Interaction[];

    if (interactions.length === 0) {
        console.log(`[ML] No interactions found for user ${userId}`);
        return null;
    }

    console.log(`[ML] Found ${interactions.length} interactions`);

    // 2. Apply weights
    const weightedEmbeddings = interactions.map(interaction => {
        const embedding = JSON.parse(interaction.product_embedding);
        const typeWeight = INTERACTION_WEIGHTS[interaction.interaction_type] || 1.0;
        const timeWeight = getTimeDecayWeight(interaction.created_at);
        const combinedWeight = typeWeight * timeWeight;

        return { embedding, weight: combinedWeight };
    });

    // 3. Compute weighted average
    const userEmbedding = weightedAverage(weightedEmbeddings);

    // 4. Cache in database
    const now = Math.floor(Date.now() / 1000);
    db.prepare(`
    INSERT OR REPLACE INTO user_embeddings (user_id, embedding, last_updated, interaction_count) 
    VALUES (?, ?, ?, ?)
  `).run(userId, JSON.stringify(userEmbedding), now, interactions.length);

    console.log(`[ML] Computed embedding (dim: ${userEmbedding.length}, interactions: ${interactions.length})`);

    return userEmbedding;
}

/**
 * Get user embedding (from cache or compute fresh)
 * Returns both the embedding vector and interaction count
 */
export function getUserEmbedding(userId: string, maxAge: number = 3600): UserEmbeddingResult {
    // Get interaction count
    const countResult: any = db.prepare(`
        SELECT COUNT(*) as count 
        FROM user_interactions 
        WHERE user_id = ? AND product_embedding IS NOT NULL
    `).get(userId);

    const interactionCount = countResult?.count || 0;

    // If no interactions, return null vector
    if (interactionCount === 0) {
        console.log(`[ML] No interactions for ${userId}`);
        return { vector: null, interactionCount: 0 };
    }

    // Try to get from cache
    const cached: any = db.prepare(`
        SELECT embedding, last_updated 
        FROM user_embeddings 
        WHERE user_id = ?
    `).get(userId);

    const now = Math.floor(Date.now() / 1000);

    // Use cache if fresh enough
    if (cached && (now - cached.last_updated) < maxAge) {
        console.log(`[ML] Using cached embedding for ${userId} (${interactionCount} interactions)`);
        return {
            vector: JSON.parse(cached.embedding),
            interactionCount
        };
    }

    // Otherwise compute fresh
    const vector = computeUserEmbedding(userId);
    return { vector, interactionCount };
}
