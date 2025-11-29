import type { Product } from '../types';

/**
 * Time-based product categorization
 */
export interface TimeBasedProducts {
    morning: Product[];
    evening: Product[];
    night: Product[];
}

/**
 * Categorize products by time of day
 */
export function categorizeByTime(products: Product[]): TimeBasedProducts {
    const morning: Product[] = [];
    const evening: Product[] = [];
    const night: Product[] = [];

    products.forEach(product => {
        // Morning: Casual, comfortable, light colors
        if (
            product.casual ||
            product.product_type?.toLowerCase().includes('shirt') ||
            product.product_type?.toLowerCase().includes('jeans') ||
            product.product_type?.toLowerCase().includes('sneakers') ||
            product.occasion?.toLowerCase() === 'casual'
        ) {
            morning.push(product);
        }

        // Evening: Smart casual, semi-formal
        if (
            product.formal ||
            product.product_type?.toLowerCase().includes('blazer') ||
            product.product_type?.toLowerCase().includes('formal') ||
            product.occasion?.toLowerCase() === 'formal' ||
            product.occasion?.toLowerCase() === 'party'
        ) {
            evening.push(product);
        }

        // Night: Party wear, bold styles
        if (
            product.party_wear ||
            product.occasion?.toLowerCase() === 'party' ||
            product.product_type?.toLowerCase().includes('dress') ||
            product.product_type?.toLowerCase().includes('heels')
        ) {
            night.push(product);
        }
    });

    // If a product doesn't fit any category, add to morning (default)
    products.forEach(product => {
        if (!morning.includes(product) && !evening.includes(product) && !night.includes(product)) {
            morning.push(product);
        }
    });

    return { morning, evening, night };
}

/**
 * Event-based product filtering
 */
export type EventType = 'wedding' | 'mountain' | 'beach' | 'business' | 'casual';

export function filterByEvent(products: Product[], event: EventType): Product[] {
    switch (event) {
        case 'wedding':
            return products.filter(p =>
                p.ethnic ||
                p.formal ||
                p.party_wear ||
                p.occasion?.toLowerCase() === 'formal' ||
                p.product_type?.toLowerCase().includes('suit') ||
                p.product_type?.toLowerCase().includes('saree') ||
                p.product_type?.toLowerCase().includes('kurta')
            );

        case 'mountain':
            return products.filter(p =>
                p.product_type?.toLowerCase().includes('jacket') ||
                p.product_type?.toLowerCase().includes('sweater') ||
                p.product_type?.toLowerCase().includes('boots') ||
                p.product_type?.toLowerCase().includes('hoodie')
            );

        case 'beach':
            return products.filter(p =>
                p.product_type?.toLowerCase().includes('shorts') ||
                p.product_type?.toLowerCase().includes('t-shirt') ||
                p.product_type?.toLowerCase().includes('sandals') ||
                p.product_type?.toLowerCase().includes('swimwear') ||
                p.casual
            );

        case 'business':
            return products.filter(p =>
                p.formal ||
                p.product_type?.toLowerCase().includes('suit') ||
                p.product_type?.toLowerCase().includes('blazer') ||
                p.product_type?.toLowerCase().includes('formal') ||
                p.occasion?.toLowerCase() === 'formal'
            );

        case 'casual':
        default:
            return products.filter(p => p.casual || p.occasion?.toLowerCase() === 'casual');
    }
}

/**
 * Create daily outfit plan
 */
export interface DayPlan {
    day: number;
    morning: Product[];
    evening: Product[];
    night: Product[];
}

export function createDailyPlan(products: Product[], duration: number): DayPlan[] {
    const timeBasedProducts = categorizeByTime(products);
    const plans: DayPlan[] = [];

    // Shuffle function for randomization
    const shuffle = <T,>(array: T[]): T[] => {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    };

    // Diversify products by brand and color
    const diversify = (products: Product[], count: number, usedProducts: Set<string>): Product[] => {
        const result: Product[] = [];
        const brandCount = new Map<string, number>();
        const colorCount = new Map<string, number>();

        for (const product of products) {
            // Skip if already used
            if (usedProducts.has(product.url)) continue;

            const brand = product.brand || 'unknown';
            const color = product.color || 'unknown';

            // Limit same brand/color (max 2 of each)
            if ((brandCount.get(brand) || 0) >= 2) continue;
            if ((colorCount.get(color) || 0) >= 2) continue;

            result.push(product);
            usedProducts.add(product.url);
            brandCount.set(brand, (brandCount.get(brand) || 0) + 1);
            colorCount.set(color, (colorCount.get(color) || 0) + 1);

            if (result.length >= count) break;
        }

        // If not enough diverse products, add remaining without restrictions
        if (result.length < count) {
            for (const product of products) {
                if (!usedProducts.has(product.url)) {
                    result.push(product);
                    usedProducts.add(product.url);
                    if (result.length >= count) break;
                }
            }
        }

        return result;
    };

    // Shuffle products for variety
    const shuffledMorning = shuffle(timeBasedProducts.morning);
    const shuffledEvening = shuffle(timeBasedProducts.evening);
    const shuffledNight = shuffle(timeBasedProducts.night);

    const usedProducts = new Set<string>();

    for (let day = 1; day <= duration; day++) {
        // Get different products for each day by rotating through the shuffled arrays
        const morningStart = ((day - 1) * 3) % Math.max(shuffledMorning.length, 1);
        const eveningStart = ((day - 1) * 3) % Math.max(shuffledEvening.length, 1);
        const nightStart = ((day - 1) * 3) % Math.max(shuffledNight.length, 1);

        plans.push({
            day,
            morning: diversify(
                shuffledMorning.slice(morningStart).concat(shuffledMorning.slice(0, morningStart)),
                3,
                usedProducts
            ),
            evening: diversify(
                shuffledEvening.slice(eveningStart).concat(shuffledEvening.slice(0, eveningStart)),
                3,
                usedProducts
            ),
            night: diversify(
                shuffledNight.slice(nightStart).concat(shuffledNight.slice(0, nightStart)),
                3,
                usedProducts
            ),
        });
    }

    return plans;
}
