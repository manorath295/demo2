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
 * Category Enum - Force LLM to choose between laptop or fashion
 */
export const CategoryEnum = z.enum(['laptop', 'fashion']).describe('CRITICAL: "laptop" if query mentions laptop, "fashion" for clothing');
export const LaptopBrandEnum = z.enum([
    'Samsung', 'Lenovo', 'ASUS', 'Apple', 'Acer', 'DELL', 'MSI', 'HP',
    'MOTOROLA', 'CHUWI', 'ZEBRONICS', 'WINGS', 'Infinix', 'realme',
    'AVITA', 'Ultimus', 'Primebook', 'Vaio', 'Xiaomi', 'LG'
]).describe('Laptop brand - extract if user mentions specific brand');
export const ProcessorBrandEnum = z.enum(['Intel', 'AMD', 'Qualcomm', 'Apple']).describe('Processor brand');
export const LaptopUseCaseEnum = z.enum([
    'students', 'gaming', 'programming', 'video_editing', 'business'
]).describe('CRITICAL: Extract from "for students" → "students", "gaming laptop" → "gaming", etc.');
/**
 * Single Product Search Schema
 * CRITICAL: productType is REQUIRED
 */

export const ProductSearchSchema = z.object({
    query: z.string().optional().describe('Keywords for name/description ONLY (e.g., "thin light", "2-in-1"). DO NOT put use case here!'),
    productType: ProductTypeEnum.optional().describe('Product type for fashion items (e.g., "Jeans", "Dresses"). NOT required for laptops.'),
    category: CategoryEnum.optional().describe('CRITICAL: "laptop" if query mentions laptop, "fashion" for clothing/accessories'),
    brand: z.union([z.string(), LaptopBrandEnum]).optional().describe('Brand name - use LaptopBrandEnum for laptops if mentioned'),
    maxPrice: z.number().optional().describe('Maximum price in INR (e.g., "under 1000" → 1000)'),
    minPrice: z.number().optional().describe('Minimum price in INR'),
    gender: GenderEnum.optional().describe('Gender filter. DO NOT hallucinate if not mentioned!'),
    color: ColorEnum.optional().describe('Color filter'),
    fabric: z.string().optional().describe('Fabric type (rarely available)'),
    occasion: OccasionEnum.optional().describe('Usage/Occasion. DO NOT hallucinate if not mentioned!'),
    minRating: z.number().optional().describe('Minimum rating (e.g., "rating above 3.8" → 3.8)'),
    processorBrand: ProcessorBrandEnum.optional().describe('For laptops: Processor brand (Intel, AMD, Qualcomm, Apple)'),
    minRam: z.number().optional().describe('For laptops: Minimum RAM in GB (e.g., "8GB RAM" → 8)'),
    minStorage: z.number().optional().describe('For laptops: Minimum storage in GB (e.g., "512GB SSD" → 512)'),
    laptopUseCase: LaptopUseCaseEnum.optional().describe('CRITICAL: Extract use case - "for students" → "students", "gaming laptop" → "gaming"'),
    laptopType: z.string().optional().describe('Specific type: "Thin and Light", "Gaming", "2-in-1"'),
    gpuBrand: z.enum(['NVIDIA', 'AMD', 'Intel', 'Apple', 'Qualcomm']).optional().describe('GPU Brand'),
    gpuModel: z.string().optional().describe('GPU Model (e.g., "RTX 4060", "Arc", "Adreno")'),
    touchscreen: z.boolean().optional().describe('Touchscreen required?'),
    screenSize: z.number().optional().describe('Screen size in inches (e.g., 14, 15.6)'),
    os: z.enum(['Windows', 'macOS', 'Linux', 'Chrome OS', 'DOS']).optional().describe('Operating System'),
    maxWeight: z.number().optional().describe('Maximum weight in kg'),
});

/**

/**
 * Multi-Product Search Schema
 * For queries like "jeans and top" or "black jeans over 1800 and red tshirt over 1000"
 * Each product can have its own price range, rating, gender, and occasion filters
 */
export const MultiProductSearchSchema = z.object({
    products: z.array(z.object({
        productType: ProductTypeEnum.describe('REQUIRED: Product type'),
        color: ColorEnum.optional().describe('Color for THIS specific product'),
        minPrice: z.number().optional().describe('Minimum price for THIS product'),
        maxPrice: z.number().optional().describe('Maximum price for THIS product'),
        minRating: z.number().optional().describe('Minimum rating for THIS product (e.g., "4 star" → 4.0)'),
        gender: GenderEnum.optional().describe('Gender for THIS product'),
        occasion: OccasionEnum.optional().describe('Occasion for THIS product'),
    })).min(1, 'CRITICAL: Must extract at least one product type!')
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
