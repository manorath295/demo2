import { z } from 'zod';

/**
 * Strict Product Type Enum
 * Forces LLM to choose from valid product types only
 */
export const ProductTypeEnum = z.enum([
    // Top 20 most common types
    'Tshirts', 'Shirts', 'Casual Shoes', 'Watches', 'Sports Shoes',
    'Kurtas', 'Tops', 'Handbags', 'Heels', 'Sunglasses',
    'Wallets', 'Flip Flops', 'Sandals', 'Briefs', 'Belts',
    'Backpacks', 'Socks', 'Formal Shoes', 'Perfume and Body Mist', 'Jeans',

    // Other common types
    'Dresses', 'Blazers', 'Caps', 'Clutches', 'Earrings',
    'Bracelet', 'Bangle', 'Deodorant', 'Face Wash and Cleanser', 'Body Lotion',
    'Boxers', 'Bra', 'Camisoles', 'Capris', 'Churidar',
    'Cufflinks', 'Dupatta', 'Flats', 'Kurta Sets', 'Leggings',
    'Lounge Pants', 'Nail Polish', 'Night suits', 'Nightdress', 'Sarees',
    'Scarves', 'Shapewear', 'Shorts', 'Skirts', 'Sweaters',
    'Sweatshirts', 'Track Pants', 'Trousers', 'Tunics', 'Waistcoat'
]);

export const GenderEnum = z.enum(['Men', 'Women', 'Boys', 'Girls', 'Unisex']);

export const OccasionEnum = z.enum([
    'Casual', 'Formal', 'Party', 'Sports', 'Ethnic',
    'Smart Casual', 'Travel', 'Home'
]);

export const ColorEnum = z.enum([
    'Black', 'White', 'Blue', 'Brown', 'Grey', 'Red', 'Green',
    'Pink', 'Navy Blue', 'Purple', 'Silver', 'Yellow', 'Beige',
    'Gold', 'Maroon', 'Orange', 'Olive', 'Multi', 'Cream', 'Steel',
    'Charcoal', 'Bronze', 'Copper', 'Burgundy', 'Khaki', 'Lavender',
    'Magenta', 'Mustard', 'Peach', 'Teal', 'Turquoise Blue'
]);

/**
 * Single Product Search Schema
 * CRITICAL: productType is REQUIRED
 */
export const ProductSearchSchema = z.object({
    query: z.string().optional().describe('Natural language search query for hybrid search'),
    productType: ProductTypeEnum.describe(
        'REQUIRED: Product type from the enum. MUST be extracted from user query! ' +
        'Apply singular-to-plural mapping: shirt→Shirts, jean→Jeans, watch→Watches'
    ),
    category: z.string().optional().describe('Category: mens_fashion, womens_fashion, kids_fashion, laptops'),
    brand: z.string().optional().describe('Brand name'),
    maxPrice: z.number().optional().describe('Maximum price in INR (e.g., "under 1000" → 1000)'),
    minPrice: z.number().optional().describe('Minimum price in INR'),
    gender: GenderEnum.optional().describe('Gender filter. DO NOT hallucinate if not mentioned!'),
    color: ColorEnum.optional().describe('Color filter'),
    fabric: z.string().optional().describe('Fabric type (rarely available)'),
    occasion: OccasionEnum.optional().describe('Usage/Occasion. DO NOT hallucinate if not mentioned!'),
    minRating: z.number().optional().describe('Minimum rating (e.g., "rating above 3.8" → 3.8, "4 star and above" → 4.0)'),
    // Laptop filters
    processorBrand: z.string().optional().describe('For laptops: Intel, AMD'),
    minRam: z.number().optional().describe('For laptops: Minimum RAM in GB'),
    minStorage: z.number().optional().describe('For laptops: Minimum storage in GB'),
}).refine(data => data.productType !== undefined, {
    message: 'CRITICAL ERROR: productType is REQUIRED and must be extracted from the query!'
});

/**
 * Multi-Product Search Schema
 * For queries like "jeans and top" or "white watch black jeans red top"
 */
export const MultiProductSearchSchema = z.object({
    products: z.array(z.object({
        productType: ProductTypeEnum.describe('REQUIRED: Product type'),
        color: ColorEnum.optional().describe('Color for THIS specific product')
    })).min(1, 'CRITICAL: Must extract at least one product type!'),
    gender: GenderEnum.optional().describe('Gender filter for all products'),
    occasion: OccasionEnum.optional().describe('Occasion filter for all products'),
    maxPrice: z.number().optional().describe('Maximum price for all products'),
    minRating: z.number().optional().describe('Minimum rating for all products (e.g., "4 star" → 4.0)')
}).refine(data => data.products && data.products.length > 0, {
    message: 'CRITICAL ERROR: products array cannot be empty! Extract product types from query.'
});

/**
 * Cart Operations Schema
 */
export const AddToCartSchema = z.object({
    productId: z.string().describe('Product ID or URL'),
    quantity: z.number().default(1).describe('Quantity to add'),
    _userId: z.string().optional(), // Internal: passed by toolNode
    _channel: z.string().optional(), // Internal: passed by toolNode
});

/**
 * Promotion Schema
 */
export const ApplyPromotionSchema = z.object({
    code: z.string().describe('Promotion code to apply'),
    cartTotal: z.number().describe('Current cart total')
});

export const GetCouponsSchema = z.object({
    cartTotal: z.number().optional().describe('Current cart total to show applicable coupons')
});

/**
 * Store Info Schema
 */
export const GetStoreInfoSchema = z.object({
    storeId: z.string().optional().describe('Specific store ID')
});

// Type exports
export type ProductSearch = z.infer<typeof ProductSearchSchema>;
export type MultiProductSearch = z.infer<typeof MultiProductSearchSchema>;
export type AddToCart = z.infer<typeof AddToCartSchema>;
export type ApplyPromotion = z.infer<typeof ApplyPromotionSchema>;
