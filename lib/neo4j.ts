import neo4j, { type Driver, type Session } from "neo4j-driver"

let driver: Driver | null = null

export function getDriver(): Driver {
  if (!driver) {
    const uri = process.env.NEO4J_URI || "bolt://localhost:7687"
    const user = process.env.NEO4J_USER || "neo4j"
    const password = process.env.NEO4J_PASSWORD || ""

    driver = neo4j.driver(uri, neo4j.auth.basic(user, password))
  }
  return driver
}

export function getSession(): Session {
  return getDriver().session()
}

export async function closeDriver(): Promise<void> {
  if (driver) {
    await driver.close()
    driver = null
  }
}

export interface Neo4jProduct {
  // Common fields
  url: string
  name: string
  price: number
  original_price?: number
  discount?: number | string
  rating: number
  reviews_count: number
  image_url: string
  images?: string[]
  description: string
  brand: string
  category: string
  gender?: string

  // Fashion-specific fields
  product_type?: string
  fabric?: string
  material?: string
  pattern?: string
  color?: string
  fit_type?: string
  length?: string
  neck_type?: string
  sleeve_length?: string
  closure_type?: string
  occasion?: string
  season?: string
  wash_care?: string

  // Boolean flags for fashion
  formal?: boolean
  casual?: boolean
  party_wear?: boolean
  sports?: boolean
  ethnic?: boolean
  western?: boolean
  premium?: boolean
  budget_friendly?: boolean

  // Laptop-specific fields
  processor_brand?: string
  processor_model?: string
  processor_generation?: string
  processor_cores?: number
  clock_speed?: string
  ram_gb?: number
  ram_type?: string
  storage_gb?: number
  storage_type?: string
  gpu_brand?: string
  gpu_model?: string
  has_dedicated_gpu?: boolean
  screen_size?: number
  resolution?: string
  refresh_rate?: number
  display_type?: string
  laptop_type?: string
  weight_kg?: number
  os?: string
  warranty?: string
  touchscreen?: boolean
  productDisplayName?: string
  articleType?: string
  baseColour?: string
}

// Helper to safely extract number from Neo4j Integer or float
export function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0
  if (typeof value === "object" && "toNumber" in value) {
    return (value as { toNumber: () => number }).toNumber()
  }
  return Number(value) || 0
}

// Helper to safely extract string, handling null/undefined
function toString(value: unknown): string {
  if (value === null || value === undefined) return ""
  return String(value)
}

// Helper to safely extract boolean
function toBoolean(value: unknown): boolean {
  if (value === null || value === undefined) return false
  return Boolean(value)
}

import { generateEmbedding } from './embeddings'

// Reciprocal Rank Fusion (RRF) to merge BM25 and Vector results
function reciprocalRankFusion(
  bm25Results: Array<{ product: Neo4jProduct; rank: number }>,
  vectorResults: Array<{ product: Neo4jProduct; score: number }>,
  k = 60
): Neo4jProduct[] {
  const scores = new Map<string, number>()

  // Add BM25 scores (1 / (k + rank))
  bm25Results.forEach(({ product, rank }) => {
    const id = product.url
    scores.set(id, (scores.get(id) || 0) + 1 / (k + rank))
  })

  // Add Vector scores (1 / (k + rank))
  vectorResults.forEach(({ product, score }, index) => {
    const id = product.url
    const rank = index + 1
    scores.set(id, (scores.get(id) || 0) + 1 / (k + rank))
  })

  // Merge and deduplicate
  const allProducts = new Map<string, Neo4jProduct>()
  bm25Results.forEach(({ product }) => allProducts.set(product.url, product))
  vectorResults.forEach(({ product }) => allProducts.set(product.url, product))

  // Sort by RRF score
  return Array.from(allProducts.values())
    .sort((a, b) => (scores.get(b.url) || 0) - (scores.get(a.url) || 0))
}

export async function searchProductsNeo4j(
  query: string,
  filters?: {
    category?: string
    brand?: string
    maxPrice?: number
    minPrice?: number
    gender?: string
    color?: string
    fabric?: string
    occasion?: string
    productType?: string
    minRating?: number
    // Laptop filters
    processorBrand?: string
    minRam?: number
    minStorage?: number
    laptopUseCase?: string
    laptopType?: string
    gpuBrand?: string
    gpuModel?: string
    touchscreen?: boolean
    screenSize?: number
    os?: string
    maxWeight?: number
    limit?: number
  },
  userId?: string // NEW: For ML personalization
): Promise<Neo4jProduct[]> {
  console.log("mujhe call aa gyi finally")
  const session = getSession()

  try {
    const limit = filters?.limit || 10

    // HYBRID SEARCH: BM25 + Vector + RRF
    if (query) {
      console.log(`[Neo4j] 🔍 HYBRID SEARCH for: "${query}"`)

      try {
        // 1. BM25 Keyword Search (with error handling)
        let bm25Results: Neo4jProduct[] = []
        try {
          bm25Results = await searchBM25(session, query, filters, limit)
        } catch (e) {
          console.error('[Neo4j] BM25 search failed:', e)
        }

        // 2. Vector Semantic Search (with error handling)
        let vectorResults: Neo4jProduct[] = []
        try {
          vectorResults = await searchVector(session, query, filters, limit)
        } catch (e) {
          console.error('[Neo4j] Vector search failed (embeddings might not exist):', e)
        }

        console.log(`[Neo4j] BM25 found: ${bm25Results.length}, Vector found: ${vectorResults.length}`);

        // Log top 3 from each method
        if (bm25Results.length > 0) {
          console.log('[Neo4j] 📊 BM25 Top 3:');
          bm25Results.slice(0, 3).forEach((p, i) => {
            console.log(`  ${i + 1}. ${p.name || p.productDisplayName} (${p.product_type || p.articleType})`);
          });
        }

        if (vectorResults.length > 0) {
          console.log('[Neo4j] 🎯 Vector Top 3:');
          vectorResults.slice(0, 3).forEach((p, i) => {
            console.log(`  ${i + 1}. ${p.name || p.productDisplayName} (${p.product_type || p.articleType})`);
          });
        }

        // 3. Merge using Reciprocal Rank Fusion (if both have results)
        let mergedResults: Neo4jProduct[] = [];
        if (bm25Results.length > 0 && vectorResults.length > 0) {
          mergedResults = reciprocalRankFusion(
            bm25Results.map((p, i) => ({ product: p, rank: i + 1 })),
            vectorResults.map((p, i) => ({ product: p, score: 1 - (i / vectorResults.length) }))
          );
          console.log(`[Neo4j] 🔀 RRF merged: ${mergedResults.length} unique products`);
          console.log('[Neo4j] 🏆 RRF Top 3:');
          mergedResults.slice(0, 3).forEach((p, i) => {
            console.log(`  ${i + 1}. ${p.name || p.productDisplayName} (${p.product_type || p.articleType})`);
          });
        } else if (bm25Results.length > 0) {
          console.log('[Neo4j] Using BM25 results only (Vector search failed)');
          mergedResults = bm25Results;
        } else if (vectorResults.length > 0) {
          console.log('[Neo4j] Using Vector results only (BM25 search failed)');
          mergedResults = vectorResults;
        }

        // FALLBACK: If no results, try relaxed vector search WITHOUT filters
        if (mergedResults.length === 0) {
          console.log('[Neo4j] ⚠️ No results found. Attempting relaxed vector search (threshold 0.5) WITHOUT filters...');
          try {
            // Pass empty filters to rely purely on embedding similarity
            // This ensures we get results even if LLM hallucinated strict filters like gender
            const relaxedFilters: any = {};
            if (filters?.category) {
              relaxedFilters.category = filters.category;
            }
            if (filters?.laptopType) {
              relaxedFilters.laptopType = filters.laptopType;
            }
            if (filters?.touchscreen !== undefined) {
              relaxedFilters.touchscreen = filters.touchscreen;
            }
            if (filters?.os) {
              relaxedFilters.os = filters.os;
            }

            const relaxedResults = await searchVector(session, query, relaxedFilters, limit, 0.5);
            if (relaxedResults.length > 0) {
              console.log(`[Neo4j] ✅ Relaxed vector search found ${relaxedResults.length} results (no filters applied)`);
              mergedResults = relaxedResults;
            }
          } catch (e) {
            console.error('[Neo4j] Relaxed vector search failed:', e);
          }
        }

        if (mergedResults.length === 0) {
          console.log('[Neo4j] Both BM25 and Vector searches returned 0 results')
          return []
        }

        // 4. ML PERSONALIZED RE-RANKING (NEW!)
        if (userId && mergedResults.length > 0) {
          try {
            const { getUserEmbedding, cosineSimilarity } = await import('./ml/user-embedding');
            const { vector: userEmbedding } = getUserEmbedding(userId);

            if (userEmbedding) {
              console.log(`[ML] 🎯 Applying personalized re-ranking for user ${userId}`);

              // Fetch embeddings for all products
              const productsWithEmbeddings = await Promise.all(
                mergedResults.map(async (product) => {
                  try {
                    const result = await session.run(
                      `MATCH (p) 
                       WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
                       AND (
                         p.url = $url OR 
                         p.productDisplayName = $name OR 
                         p.name = $name OR
                         p.productDisplayName = $displayName OR
                         p.id = $id
                       )
                       RETURN p.embedding as embedding
                       LIMIT 1`,
                      {
                        url: product.url,
                        name: product.name,
                        displayName: (product as any).productDisplayName || product.name,
                        id: (product as any).id?.toString() || ''
                      }
                    );

                    if (result.records.length > 0) {
                      const embedding = result.records[0].get('embedding');
                      return { product, embedding };
                    }
                  } catch (e) {
                    console.error(`[ML] Failed to get embedding for ${product.url}`);
                  }
                  return { product, embedding: null };
                })
              );

              // Calculate personalized scores
              const scoredProducts = productsWithEmbeddings.map((item, index) => {
                const searchScore = 1 - (index / mergedResults.length); // Original rank score
                let personalScore = 0;

                if (item.embedding) {
                  personalScore = cosineSimilarity(userEmbedding, item.embedding);
                }

                // Weighted combination: 60% search relevance + 40% personalization
                const finalScore = 0.6 * searchScore + 0.4 * personalScore;

                return {
                  product: item.product,
                  finalScore,
                  searchScore,
                  personalScore
                };
              });

              // Sort by final score
              scoredProducts.sort((a, b) => b.finalScore - a.finalScore);

              console.log(`[ML] ✅ Re-ranked ${scoredProducts.length} products`);
              console.log(`[ML] Top 3 personalized:`, scoredProducts.slice(0, 3).map(p =>
                `${p.product.name} (search: ${p.searchScore.toFixed(2)}, personal: ${p.personalScore.toFixed(2)}, final: ${p.finalScore.toFixed(2)})`
              ));

              return scoredProducts.slice(0, limit).map(p => p.product);
            }
          } catch (e) {
            console.error('[ML] Personalization failed, using default ranking:', e);
          }
        }

        return mergedResults.slice(0, limit)

      } catch (e) {
        console.error('[Neo4j] Hybrid search failed completely:', e)
        // Final fallback: try filter-only search
        return await searchFiltersOnly(session, filters, limit)
      }
    }

    // NO QUERY: Filter-only search
    return await searchFiltersOnly(session, filters, limit)

  } finally {
    await session.close()
  }
}

// BM25 Keyword Search
async function searchBM25(
  session: Session,
  query: string,
  filters: any,
  limit: number
): Promise<Neo4jProduct[]> {
  // Determine if this is a laptop or fashion search
  const isLaptopSearch = filters?.category === 'laptop'

  let cypher = ''

  if (isLaptopSearch) {
    // 🖥️ LAPTOP-SPECIFIC BM25 QUERY - Only search laptop-relevant fields
    cypher = `
      MATCH (p:LaptopProduct)
     WHERE (
        toLower(toString(p.name)) CONTAINS toLower($query) OR 
        toLower(toString(p.description)) CONTAINS toLower($query) OR 
        toLower(toString(p.brand)) CONTAINS toLower($query) OR
        toLower(toString(p.processor_brand)) CONTAINS toLower($query) OR
        toLower(toString(p.processor_model)) CONTAINS toLower($query) OR
        toLower(toString(p.laptop_type)) CONTAINS toLower($query) OR
        toLower(toString(p.os)) CONTAINS toLower($query)
      )
    `
  } else {
    // 👕 FASHION-SPECIFIC BM25 QUERY - Only search fashion-relevant fields
    cypher = `
      MATCH (p)
     WHERE (p:Product OR p:FashionProduct)
      AND (
        toLower(toString(p.name)) CONTAINS toLower($query) OR 
        toLower(toString(p.productDisplayName)) CONTAINS toLower($query) OR
        toLower(toString(p.description)) CONTAINS toLower($query) OR 
        toLower(toString(p.product_type)) CONTAINS toLower($query) OR
        toLower(toString(p.articleType)) CONTAINS toLower($query) OR
        toLower(toString(p.brand)) CONTAINS toLower($query) OR
        toLower(toString(p.color)) CONTAINS toLower($query) OR
        toLower(toString(p.baseColour)) CONTAINS toLower($query) OR
        toLower(toString(p.fabric)) CONTAINS toLower($query) OR
        toLower(toString(p.masterCategory)) CONTAINS toLower($query) OR
        toLower(toString(p.subCategory)) CONTAINS toLower($query)
      )
    `
  }

  const params: Record<string, unknown> = { query }

  // Apply filters
  cypher += buildFilterClauses(filters, params)

  cypher += `
    RETURN p
    ORDER BY COALESCE(p.rating, 0) DESC
    LIMIT $limit
  `

  params.limit = neo4j.int(limit * 2) // Get more for RRF

  console.log('[BM25] Executing query:', cypher)
  console.log('[BM25] Parameters:', { ...params, limit: limit * 2 })

  // Log the final query with values substituted for debugging
  let finalQuery = cypher
  Object.entries(params).forEach(([key, value]) => {
    finalQuery = finalQuery.replace(new RegExp(`\\$${key}`, 'g'), typeof value === 'string' ? `"${value}"` : String(value))
  })
  console.log('[BM25] 🔍 FINAL QUERY WITH VALUES:', finalQuery)

  const result = await session.run(cypher, params)
  console.log(`[BM25] Found ${result.records.length} results`)

  const products = result.records.map(r => mapNodeToProduct(r.get('p').properties))

  // Log top 3 BM25 matches with details
  if (products.length > 0) {
    console.log('[BM25] Top 3 matches:')
    products.slice(0, 3).forEach((p, i) => console.log(`   ${i + 1}. ${p.name} - ₹${p.price} (${p.product_type})`))
  }

  console.log(`[BM25] Returning ${products.length} products after filtering`)

  return products
}

// Vector Semantic Search
async function searchVector(
  session: Session,
  query: string,
  filters: any,
  limit: number,
  threshold: number = 0.7 // Default threshold
): Promise<Neo4jProduct[]> {
  console.log(`[Vector] 🚀 Starting vector search for: "${query}" (threshold: ${threshold})`)

  try {
    console.log('[Vector] ⏳ Generating embedding...')
    const embedding = await generateEmbedding(query)
    console.log(`[Vector] ✅ Embedding generated (length: ${embedding.length})`)

    let cypher = `
      CALL {
        CALL db.index.vector.queryNodes('fashion_product_embeddings', $vectorLimit, $embedding)
        YIELD node AS p, score
        RETURN p, score
        UNION
        CALL db.index.vector.queryNodes('product_embeddings', $vectorLimit, $embedding)
        YIELD node AS p, score
        RETURN p, score
      }
      WITH p, score
      WHERE score > $threshold
    `

    const params: Record<string, unknown> = {
      embedding,
      vectorLimit: neo4j.int(limit * 2), // Get more for RRF
      threshold
    }

    // Apply filters
    cypher += buildFilterClauses(filters, params)

    cypher += `
      RETURN p, score
      ORDER BY score DESC
      LIMIT $limit
    `

    params.limit = neo4j.int(limit * 2)

    console.log('[Vector] 📝 Executing Cypher query...')
    const result = await session.run(cypher, params)
    console.log(`[Vector] 🎉 Found ${result.records.length} results`)

    const products = result.records.map(r => mapNodeToProduct(r.get('p').properties))

    // Log top 3 vector matches
    if (products.length > 0) {
      console.log('[Vector] Top 3 matches:')
      products.slice(0, 3).forEach((p, i) => console.log(`   ${i + 1}. ${p.name}`))
    }

    return products
  } catch (error) {
    console.error('[Vector] ❌ Error in vector search:', error)
    throw error
  }
}

// Filter-only search (no query)
async function searchFiltersOnly(
  session: Session,
  filters: any,
  limit: number
): Promise<Neo4jProduct[]> {
  let cypher = `
    MATCH (p)
    WHERE (p:Product OR p:FashionProduct OR p:LaptopProduct)
  `

  const params: Record<string, unknown> = {}

  cypher += buildFilterClauses(filters, params)

  cypher += `
    RETURN p
    ORDER BY COALESCE(p.rating, 0) DESC
    LIMIT $limit
  `

  params.limit = neo4j.int(limit)

  const result = await session.run(cypher, params)

  console.log(`[Neo4j] Filter-only search found ${result.records.length} records`)

  return result.records.map(r => mapNodeToProduct(r.get('p').properties))
}

// Helper: Build filter clauses for Cypher queries
function buildFilterClauses(filters: any, params: Record<string, unknown>): string {
  let clauses = ''

  if (filters?.category) {
    // Use exact match for category (especially important for "laptop" vs fashion categories)
    clauses += ` AND toLower(toString(p.category)) = toLower($category)`
    params.category = filters.category
    console.log(`[Filter] category: ${filters.category}`)
  }

  if (filters?.productType) {
    // Use exact match (case-insensitive) instead of CONTAINS to avoid partial matches
    clauses += ` AND toLower(toString(p.articleType)) = toLower($productType)`
    params.productType = filters.productType
    console.log(`[Filter] productType: ${filters.productType}`)
  }

  if (filters?.brand) {
    clauses += ` AND toLower(toString(p.brand)) CONTAINS toLower($brand)`
    params.brand = filters.brand
  }

  if (filters?.minPrice) {
    clauses += ` AND p.price >= $minPrice`
    params.minPrice = filters.minPrice
    console.log(`[Filter] minPrice: ${filters.minPrice}`)
  }

  if (filters?.maxPrice) {
    clauses += ` AND p.price <= $maxPrice`
    params.maxPrice = filters.maxPrice
    console.log(`[Filter] maxPrice: ${filters.maxPrice}`)
  }

  if (filters?.gender) {
    clauses += ` AND toLower(toString(p.gender)) = toLower($gender)`
    params.gender = filters.gender
    console.log(`[Filter] gender: ${filters.gender}`)
  }

  if (filters?.color) {
    clauses += ` AND toLower(toString(p.baseColour)) CONTAINS toLower($color)`
    params.color = filters.color
    console.log(`[Filter] color: ${filters.color}`)
  }

  if (filters?.fabric) {
    clauses += ` AND toLower(toString(p.fabric)) CONTAINS toLower($fabric)`
    params.fabric = filters.fabric
    console.log(`[Filter] fabric: ${filters.fabric}`)
  }

  if (filters?.occasion) {
    clauses += ` AND (p.usage IS NULL OR toLower(toString(p.usage)) CONTAINS toLower($occasion))`
    params.occasion = filters.occasion
    console.log(`[Filter] occasion: ${filters.occasion}`)
  }

  if (filters?.processorBrand) {
    clauses += ` AND toLower(toString(p.processor_brand)) CONTAINS toLower($processorBrand)`
    params.processorBrand = filters.processorBrand
    console.log(`[Filter] processorBrand: ${filters.processorBrand}`)
  }

  if (filters?.minRam) {
    clauses += ` AND p.ram_gb >= $minRam`
    params.minRam = filters.minRam
    console.log(`[Filter] minRam: ${filters.minRam}`)
  }

  if (filters?.minStorage) {
    clauses += ` AND p.storage_gb >= $minStorage`
    params.minStorage = filters.minStorage
    console.log(`[Filter] minStorage: ${filters.minStorage}`)
  }

  if (filters?.minRating) {
    clauses += ` AND p.rating >= $minRating`
    params.minRating = filters.minRating
    console.log(`[Filter] minRating: ${filters.minRating}`)
  }
  if (filters?.laptopUseCase) {
    const useCaseField = `good_for_${filters.laptopUseCase}`
    clauses += ` AND p.${useCaseField} = true`
    console.log(`[Filter] laptopUseCase: ${filters.laptopUseCase} → ${useCaseField} = true`)
  }

  if (filters?.laptopType) {
    clauses += ` AND toLower(toString(p.laptop_type)) CONTAINS toLower($laptopType)`
    params.laptopType = filters.laptopType
    console.log(`[Filter] laptopType: ${filters.laptopType}`)
  }

  if (filters?.gpuBrand) {
    clauses += ` AND toLower(toString(p.gpu_brand)) CONTAINS toLower($gpuBrand)`
    params.gpuBrand = filters.gpuBrand
    console.log(`[Filter] gpuBrand: ${filters.gpuBrand}`)
  }

  if (filters?.gpuModel) {
    clauses += ` AND toLower(toString(p.gpu_model)) CONTAINS toLower($gpuModel)`
    params.gpuModel = filters.gpuModel
    console.log(`[Filter] gpuModel: ${filters.gpuModel}`)
  }

  if (filters?.touchscreen !== undefined) {
    clauses += ` AND p.touchscreen = $touchscreen`
    params.touchscreen = filters.touchscreen
    console.log(`[Filter] touchscreen: ${filters.touchscreen}`)
  }

  if (filters?.screenSize) {
    // Fuzzy match for screen size (e.g. 15 matches 15.6)
    clauses += ` AND p.screen_size >= ($screenSize - 0.5) AND p.screen_size <= ($screenSize + 0.9)`
    params.screenSize = filters.screenSize
    console.log(`[Filter] screenSize: ${filters.screenSize}`)
  }

  if (filters?.os) {
    clauses += ` AND toLower(toString(p.os)) CONTAINS toLower($os)`
    params.os = filters.os
    console.log(`[Filter] os: ${filters.os}`)
  }

  if (filters?.maxWeight) {
    clauses += ` AND p.weight_kg <= $maxWeight`
    params.maxWeight = filters.maxWeight
    console.log(`[Filter] maxWeight: ${filters.maxWeight}`)
  }

  return clauses
}

function mapNodeToProduct(node: Record<string, unknown>): Neo4jProduct {
  // Handle FashionProduct nodes (map to Product interface)
  const isFashionProduct = !node.name && node.productDisplayName

  // Generate a consistent mock price based on ID if price is missing
  let price = toNumber(node.price)
  if (price === 0 && node.id) {
    // Simple hash to get a consistent random price between 500 and 5000
    const idNum = parseInt(toString(node.id)) || 0
    price = 500 + (idNum % 4500)
  }

  // Use placeholder ONLY if image is completely missing
  let imageUrl = toString(node.image_url)

  // Force HTTPS for Myntra assets to avoid mixed content/security issues
  if (imageUrl && imageUrl.startsWith("http://assets.myntassets.com")) {
    imageUrl = imageUrl.replace("http://", "https://")
  }

  const name = toString(node.name) || toString(node.productDisplayName) || "Product"

  if (!imageUrl || imageUrl === "undefined" || imageUrl === "null") {
    // Create a clean name for the placeholder
    const cleanName = name.split(' ').slice(0, 3).join('+')
    imageUrl = `https://placehold.co/400x600/f5f5f5/333333?text=${cleanName}`
  }

  return {
    // Common fields (with FashionProduct fallbacks)
    url: toString(node.url) || `https://example.com/product/${node.id}`,
    name: name,
    price: price,
    original_price: node.original_price ? toNumber(node.original_price) : Math.floor(price * 1.2),
    discount:
      node.discount !== null
        ? typeof node.discount === "string"
          ? node.discount
          : toNumber(node.discount)
        : "20% OFF",
    rating: toNumber(node.rating) || 4.5, // Mock rating
    reviews_count: toNumber(node.reviews_count) || 120, // Mock reviews
    image_url: imageUrl,
    images: Array.isArray(node.images) ? node.images.map(toString) : [],
    description: toString(node.description) || toString(node.productDisplayName) || "",
    brand: toString(node.brand) || "Fashion Brand",
    category: toString(node.category) || toString(node.masterCategory) || "fashion",
    gender: toString(node.gender) || undefined,

    // Fashion-specific fields (map FashionProduct fields)
    product_type: toString(node.product_type) || toString(node.articleType) || undefined,
    fabric: toString(node.fabric) || undefined,
    material: toString(node.material) || undefined,
    pattern: toString(node.pattern) || undefined,
    color: toString(node.color) || toString(node.baseColour) || undefined,
    fit_type: toString(node.fit_type) || undefined,
    length: toString(node.length) || undefined,
    neck_type: toString(node.neck_type) || undefined,
    sleeve_length: toString(node.sleeve_length) || undefined,
    closure_type: toString(node.closure_type) || undefined,
    occasion: toString(node.occasion) || toString(node.usage) || undefined,
    season: toString(node.season) || undefined,
    wash_care: toString(node.wash_care) || undefined,

    // Boolean flags
    formal: toBoolean(node.formal),
    casual: toBoolean(node.casual),
    party_wear: toBoolean(node.party_wear),
    sports: toBoolean(node.sports),
    ethnic: toBoolean(node.ethnic),
    western: toBoolean(node.western),
    premium: toBoolean(node.premium),
    budget_friendly: toBoolean(node.budget_friendly),

    // Laptop-specific fields
    processor_brand: toString(node.processor_brand) || undefined,
    processor_model: toString(node.processor_model) || undefined,
    processor_generation: toString(node.processor_generation) || undefined,
    processor_cores: node.processor_cores ? toNumber(node.processor_cores) : undefined,
    clock_speed: toString(node.clock_speed) || undefined,
    ram_gb: node.ram_gb ? toNumber(node.ram_gb) : undefined,
    ram_type: toString(node.ram_type) || undefined,
    storage_gb: node.storage_gb ? toNumber(node.storage_gb) : undefined,
    storage_type: toString(node.storage_type) || undefined,
    gpu_brand: toString(node.gpu_brand) || undefined,
    gpu_model: toString(node.gpu_model) || undefined,
    has_dedicated_gpu: node.has_dedicated_gpu !== null ? toBoolean(node.has_dedicated_gpu) : undefined,
    screen_size: node.screen_size ? toNumber(node.screen_size) : undefined,
    resolution: toString(node.resolution) || undefined,
    refresh_rate: node.refresh_rate ? toNumber(node.refresh_rate) : undefined,
    display_type: toString(node.display_type) || undefined,
    laptop_type: toString(node.laptop_type) || undefined,
    weight_kg: node.weight_kg ? toNumber(node.weight_kg) : undefined,
    os: toString(node.os) || undefined,
    warranty: toString(node.warranty) || undefined,
    touchscreen: node.touchscreen !== null ? toBoolean(node.touchscreen) : undefined,
  }
}

export async function vectorSearchProducts(queryEmbedding: number[], limit = 10): Promise<Neo4jProduct[]> {
  const session = getSession()

  try {
    const cypher = `
      CALL db.index.vector.queryNodes('product_embeddings', $limit, $embedding)
      YIELD node, score
      RETURN node as p, score
      ORDER BY score DESC
    `

    const result = await session.run(cypher, {
      embedding: queryEmbedding,
      limit: neo4j.int(limit),
    })

    return result.records.map((record) => {
      const node = record.get("p").properties
      return mapNodeToProduct(node)
    })
  } catch (error) {
    console.log("[v0] Vector search failed, falling back to text search:", error)
    return searchProductsNeo4j("", { limit })
  } finally {
    await session.close()
  }
}

export async function getCategories(): Promise<string[]> {
  const session = getSession()

  try {
    const result = await session.run(`
      MATCH (p:Product)
      RETURN DISTINCT p.category as category
      ORDER BY category
    `)

    return result.records.map((r) => r.get("category")).filter(Boolean)
  } finally {
    await session.close()
  }
}

export async function getProductTypes(): Promise<string[]> {
  const session = getSession()

  try {
    const result = await session.run(`
      MATCH (p:Product)
      RETURN DISTINCT p.product_type as productType
      ORDER BY productType
    `)

    return result.records.map((r) => r.get("productType")).filter(Boolean)
  } finally {
    await session.close()
  }
}

export async function getBrands(): Promise<string[]> {
  const session = getSession()

  try {
    const result = await session.run(`
      MATCH (p:Product)
      RETURN DISTINCT p.brand as brand
      ORDER BY brand
    `)

    return result.records.map((r) => r.get("brand")).filter(Boolean)
  } finally {
    await session.close()
  }
}

export async function getProductByUrl(url: string): Promise<Neo4jProduct | null> {
  const session = getSession()

  try {
    const result = await session.run(
      `
      MATCH (p:Product {url: $url})
      RETURN p
    `,
      { url },
    )

    if (result.records.length === 0) return null

    const node = result.records[0].get("p").properties
    return mapNodeToProduct(node)
  } finally {
    await session.close()
  }
}