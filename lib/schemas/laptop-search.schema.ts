import { z } from 'zod';

/**
 * Laptop Search Schema
 * Defines filters specific to laptop products
 */
export const LaptopSearchSchema = z.object({
    query: z.string().describe('Search query for laptops'),

    // Processor filters
    processorBrand: z.enum(['Intel', 'AMD', 'Qualcomm', 'Apple']).optional()
        .describe('Processor brand: Intel, AMD, Qualcomm, or Apple'),

    // RAM and Storage
    minRam: z.number().optional()
        .describe('Minimum RAM in GB (e.g., 8, 16, 32)'),
    minStorage: z.number().optional()
        .describe('Minimum storage in GB (e.g., 256, 512, 1024)'),

    // Laptop type
    laptopType: z.string().optional()
        .describe('Type of laptop: Gaming, Thin and Light, 2-in-1, Business, Workstation'),

    // Use case
    useCase: z.enum(['gaming', 'video_editing', 'programming', 'students', 'business']).optional()
        .describe('Primary use case for the laptop'),

    // GPU
    hasDedicatedGPU: z.boolean().optional()
        .describe('Whether laptop should have dedicated GPU'),

    // Price range
    minPrice: z.number().optional()
        .describe('Minimum price in INR'),
    maxPrice: z.number().optional()
        .describe('Maximum price in INR'),

    // Brand
    brand: z.string().optional()
        .describe('Laptop brand (e.g., Dell, HP, Lenovo, ASUS)'),

    // Display
    minScreenSize: z.number().optional()
        .describe('Minimum screen size in inches'),

    // Weight
    maxWeight: z.number().optional()
        .describe('Maximum weight in kg'),

    // Results limit
    limit: z.number().default(8)
        .describe('Maximum number of results to return'),
});

export type LaptopSearchInput = z.infer<typeof LaptopSearchSchema>;

/**
 * Laptop Product Interface
 * Matches the Neo4j LaptopProduct node structure
 */
export interface LaptopProduct {
    id: number;
    name: string;
    url: string;
    price: number;
    rating?: number;
    reviews_count?: number;
    image_url?: string;
    description?: string;
    brand?: string;
    category: 'laptop';

    // Laptop-specific fields
    color?: string;
    laptop_type?: string;
    processor_brand?: string;
    processor_model?: string;
    ram_gb?: number;
    ram_type?: string;
    gpu_brand?: string;
    gpu_model?: string;
    has_dedicated_gpu?: boolean;
    storage_gb?: number;
    storage_type?: string;
    screen_size?: number;
    display_type?: string;
    touchscreen?: boolean;
    weight_kg?: number;
    battery_whr?: number;
    os?: string;

    // Use case flags
    good_for_gaming?: boolean;
    good_for_video_editing?: boolean;
    good_for_programming?: boolean;
    good_for_students?: boolean;
    good_for_business?: boolean;
}
