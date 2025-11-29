import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { SystemMessage, HumanMessage } from 'langchain';

export interface FashionTrend {
    name: string;
    description: string;
    keywords: string[];
    midjourneyPrompt: string;
    sources: string[];
    places: string[];
}

/**
 * Analyze fashion trends using LLM with user's exact prompt format
 */
export async function analyzeFashionTrends(context: {
    season: string;
    location: string;
    occasion?: string;
}): Promise<FashionTrend[]> {
    const llm = new ChatGoogleGenerativeAI({
        model: 'gemini-2.0-flash-exp',
        temperature: 0.8, // Higher for creativity
        apiKey: process.env.GOOGLE_API_KEY,
    });

    const prompt = `You are an international fashion expert. You have a 6th sense, you have been all over the world.

Given the following trends for this year, please cluster and generate a set of themes latent to the underlying concepts present. Give me back a list of trends that I can use.

Context:
- Season: ${context.season}
- Location: ${context.location}
${context.occasion ? `- Occasion: ${context.occasion}` : ''}

In the following format:

Trend Name (this should be a name people can relate to and should be catchy)
Trend Description
Trend Keywords
Trend Midjourney Prompt (this should help generate a feel and general vibe of the trend itself)
Trend Sources
Trend Places (places we are likely to see this trend up geographically)

Generate 5-7 current fashion trends in this EXACT JSON format:

[
  {
    "name": "Catchy trend name people can relate to",
    "description": "Brief 2-3 sentence description of the trend",
    "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
    "midjourneyPrompt": "A detailed Midjourney prompt that captures the feel and general vibe of this trend, describing the aesthetic, colors, textures, and mood",
    "sources": ["Instagram", "TikTok", "Fashion Week Paris", "Street Style NYC", "Celebrity Fashion"],
    "places": ["New York", "Paris", "Tokyo", "London", "Milan"]
  }
]

Focus on trends that are:
1. Currently popular (2024-2025)
2. Relevant to ${context.location} and ${context.season}
3. Wearable and practical
4. Backed by social media (Instagram, TikTok, Twitter)
5. Seen in street style, fashion weeks, and celebrity fashion

Return ONLY the JSON array, no other text.`;

    try {
        const response = await llm.invoke([
            new SystemMessage(prompt),
            new HumanMessage(`Analyze current fashion trends for ${context.season} in ${context.location}`),
        ]);

        // Parse the response
        const content = response.content as string;

        // Extract JSON from response (in case LLM adds extra text)
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
            throw new Error('Failed to parse trends from LLM response');
        }

        const trends: FashionTrend[] = JSON.parse(jsonMatch[0]);
        console.log('[Trends] Analyzed', trends.length, 'trends');

        return trends;
    } catch (error) {
        console.error('[Trends] Error analyzing trends:', error);
        return [];
    }
}

/**
 * Get cached trends or analyze new ones
 */
const trendsCache = new Map<string, { trends: FashionTrend[]; timestamp: number }>();
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

export async function getTrends(context: {
    season: string;
    location: string;
    occasion?: string;
}): Promise<FashionTrend[]> {
    const cacheKey = `${context.season}_${context.location}_${context.occasion || 'general'}`;

    // Check cache
    const cached = trendsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        console.log('[Trends] Using cached trends');
        return cached.trends;
    }

    // Analyze new trends
    const trends = await analyzeFashionTrends(context);

    // Cache results
    trendsCache.set(cacheKey, {
        trends,
        timestamp: Date.now(),
    });

    return trends;
}
