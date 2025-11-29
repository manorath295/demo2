import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { searchProductsNeo4j } from '../neo4j';
import { categorizeByTime, filterByEvent, createDailyPlan, type EventType } from '../trip-planner/categorize';

/**
 * Enhanced Trip Planner Tool
 * Plans outfits for trips with time-based and event-based recommendations
 */
export const tripPlannerTool = new DynamicStructuredTool({
    name: 'plan_trip_outfits',
    description: 'Plan outfits for a trip with morning/evening/night recommendations and event-specific suggestions (wedding, mountain, beach, business, casual)',
    schema: z.object({
        destination: z.string().describe('Trip destination'),
        duration: z.number().describe('Number of days'),
        gender: z.enum(['male', 'female']).describe('Gender for outfit recommendations'),
        event: z.enum(['wedding', 'mountain', 'beach', 'business', 'casual']).optional().describe('Type of event or trip'),
        budget: z.number().optional().describe('Maximum budget per item'),
        _userId: z.string().optional(),
        _channel: z.string().optional(),
    }),
    func: async ({ destination, duration, gender, event, budget, _userId }) => {
        try {
            console.log('[Trip Planner] Planning trip:', { destination, duration, gender, event, budget });

            // Search for products based on gender and event
            const genderFilter = gender === 'male' ? 'Men' : 'Women';

            // Create a search query based on event
            let searchQuery = '';
            if (event === 'wedding') {
                searchQuery = 'formal ethnic party wear';
            } else if (event === 'mountain') {
                searchQuery = 'jacket sweater warm clothes';
            } else if (event === 'beach') {
                searchQuery = 'casual light summer clothes';
            } else if (event === 'business') {
                searchQuery = 'formal business professional';
            } else {
                searchQuery = 'casual everyday wear';
            }

            console.log('[Trip Planner] Search query:', searchQuery, 'Gender:', genderFilter);

            // Get products from Neo4j
            let products = await searchProductsNeo4j(searchQuery, {
                gender: genderFilter,
                limit: 50,
                maxPrice: budget,
            });

            console.log('[Trip Planner] Found', products.length, 'products');

            // Filter by event if specified
            if (event && event !== 'casual') {
                products = filterByEvent(products, event as EventType);
                console.log('[Trip Planner] After event filter:', products.length, 'products');
            }

            // Create daily plan with time-based categorization
            const dailyPlans = createDailyPlan(products, Math.min(duration, 7)); // Max 7 days

            // Format response
            const response = {
                destination,
                duration,
                event: event || 'casual',
                dailyPlans: dailyPlans.map(plan => ({
                    day: plan.day,
                    morning: plan.morning.map(p => ({
                        name: p.name,
                        price: p.price,
                        url: p.url,
                        image: p.images?.[0] || p.image_url,
                        type: p.product_type,
                    })),
                    evening: plan.evening.map(p => ({
                        name: p.name,
                        price: p.price,
                        url: p.url,
                        image: p.images?.[0] || p.image_url,
                        type: p.product_type,
                    })),
                    night: plan.night.map(p => ({
                        name: p.name,
                        price: p.price,
                        url: p.url,
                        image: p.images?.[0] || p.image_url,
                        type: p.product_type,
                    })),
                })),
                totalProducts: products.length,
            };

            return JSON.stringify(response);
        } catch (error) {
            console.error('[Trip Planner] Error:', error);
            return JSON.stringify({
                error: 'Failed to plan trip',
                message: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    },
});
