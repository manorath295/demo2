import { products } from "./mock-data"
import type { Product } from "./types"

// Simulated BM25 scoring
function bm25Score(query: string, text: string): number {
  const queryTerms = query.toLowerCase().split(/\s+/)
  const textTerms = text.toLowerCase().split(/\s+/)
  const k1 = 1.5
  const b = 0.75
  const avgDocLength = 50

  let score = 0
  for (const term of queryTerms) {
    const termFreq = textTerms.filter((t) => t.includes(term)).length
    const docLength = textTerms.length
    const tf = (termFreq * (k1 + 1)) / (termFreq + k1 * (1 - b + (b * docLength) / avgDocLength))
    const idf = Math.log(1 + (products.length - termFreq + 0.5) / (termFreq + 0.5))
    score += tf * idf
  }
  return score
}

// Simulated vector similarity (cosine-like)
function vectorSimilarity(query: string, text: string): number {
  const queryTerms = new Set(query.toLowerCase().split(/\s+/))
  const textTerms = new Set(text.toLowerCase().split(/\s+/))
  const intersection = [...queryTerms].filter((t) => textTerms.has(t))
  return intersection.length / Math.sqrt(queryTerms.size * textTerms.size)
}

// Reciprocal Rank Fusion
function rrfScore(bm25Rank: number, vectorRank: number, k = 60): number {
  return 1 / (k + bm25Rank) + 1 / (k + vectorRank)
}

export function searchProducts(
  query: string,
  filters?: { category?: string; brand?: string; maxPrice?: number; minPrice?: number },
): Product[] {
  // Calculate scores for all products
  const scored = products.map((product) => {
    const searchText = `${product.title} ${product.description} ${product.brand} ${product.category} ${product.tags.join(" ")}`
    return {
      product,
      bm25: bm25Score(query, searchText),
      vector: vectorSimilarity(query, searchText),
    }
  })

  // Sort by BM25 and assign ranks
  const bm25Sorted = [...scored].sort((a, b) => b.bm25 - a.bm25)
  const bm25Ranks = new Map(bm25Sorted.map((s, i) => [s.product.id, i + 1]))

  // Sort by vector similarity and assign ranks
  const vectorSorted = [...scored].sort((a, b) => b.vector - a.vector)
  const vectorRanks = new Map(vectorSorted.map((s, i) => [s.product.id, i + 1]))

  // Calculate RRF scores
  const rrfScored = scored.map((s) => ({
    product: s.product,
    score: rrfScore(bm25Ranks.get(s.product.id)!, vectorRanks.get(s.product.id)!),
  }))

  // Sort by RRF score
  let results = rrfScored.sort((a, b) => b.score - a.score).map((s) => s.product)

  // Apply filters
  if (filters) {
    if (filters.category) {
      results = results.filter((p) => p.category.toLowerCase() === filters.category!.toLowerCase())
    }
    if (filters.brand) {
      results = results.filter((p) => p.brand.toLowerCase() === filters.brand!.toLowerCase())
    }
    if (filters.maxPrice) {
      results = results.filter((p) => p.price <= filters.maxPrice!)
    }
    if (filters.minPrice) {
      results = results.filter((p) => p.price >= filters.minPrice!)
    }
  }

  return results.slice(0, 10)
}

export function getProductById(id: string): Product | undefined {
  return products.find((p) => p.id === id)
}

export function getProductsByCategory(category: string): Product[] {
  return products.filter((p) => p.category.toLowerCase() === category.toLowerCase())
}

export function getProductsByBrand(brand: string): Product[] {
  return products.filter((p) => p.brand.toLowerCase() === brand.toLowerCase())
}

export function getRecommendations(productId: string, limit = 4): Product[] {
  const product = getProductById(productId)
  if (!product) return []

  return products
    .filter((p) => p.id !== productId && (p.category === product.category || p.brand === product.brand))
    .slice(0, limit)
}
