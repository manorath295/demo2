import { chromium } from 'playwright'

export interface ScrapedProduct {
    name: string
    price: number
    originalPrice?: number
    image: string
    url: string
    brand?: string
}

/**
 * Scrape products from Ajio using standard Playwright
 * Matches the logic of the working test_ajio_playwright.js script
 * @param productType - Type of product (e.g., "Jacket", "Jeans")
 * @param color - Optional color filter
 * @param limit - Number of products to scrape (default: 2)
 */
export async function scrapeMyntraProducts(
    productType: string,
    color?: string,
    limit: number = 2
): Promise<ScrapedProduct[]> {
    console.log(`[Scraper] 🕵️ Starting Playwright scrape for: ${productType} from AJIO`)

    // Launch browser with robust args for server environment
    const browser = await chromium.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage', // Important for server environments
            '--disable-gpu',
            '--window-size=1920,1080'
        ]
    })

    try {
        // Use browser.newPage() directly like the test script
        const page = await browser.newPage({
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        })

        // Build search query for Ajio
        const query = color ? `${color} ${productType}` : productType
        const searchUrl = `https://www.ajio.com/search/?text=${encodeURIComponent(query)}`

        console.log(`[Scraper] 🔍 Fetching from Ajio: ${searchUrl}`)

        // Navigate to Ajio search page
        await page.goto(searchUrl, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        // Wait for product grid to load
        try {
            console.log('[Scraper] ⏳ Waiting for selectors...')
            await page.waitForSelector('.rilrtl-products-list__item', { timeout: 10000 })
        } catch (e) {
            console.log('[Scraper] ⚠️ Could not find product items immediately, waiting a bit more...')
            await page.waitForTimeout(3000)
        }

        // Extract products using standard DOM manipulation
        const products = await page.$$eval('.rilrtl-products-list__item', (items, limit) => {
            return items.slice(0, limit).map(item => {
                const brand = item.querySelector('.brand')?.textContent?.trim() || ''
                const name = item.querySelector('.nameCls')?.textContent?.trim() || ''

                // Price extraction
                const priceText = item.querySelector('.price  strong')?.textContent?.trim() ||
                    item.querySelector('.price')?.textContent?.trim() || '0'
                const price = parseInt(priceText.replace(/[^0-9]/g, '')) || 0

                // Original price
                const originalPriceText = item.querySelector('.orginal-price')?.textContent?.trim() || ''
                const originalPrice = originalPriceText ? parseInt(originalPriceText.replace(/[^0-9]/g, '')) : undefined

                // Image
                const img = item.querySelector('img')
                const image = img?.getAttribute('src') || ''

                // URL
                const link = item.querySelector('a')
                const url = link?.getAttribute('href') || ''

                return {
                    name,
                    brand,
                    price,
                    originalPrice,
                    image,
                    url: url ? `https://www.ajio.com${url}` : ''
                }
            })
        }, limit)

        await browser.close()

        if (products.length > 0) {
            console.log(`[Scraper] ✅ Playwright found ${products.length} products from Ajio for ${productType}`)
            return products
        } else {
            console.log(`[Scraper] ⚠️ No products found on Ajio for ${productType}`)
            return []
        }

    } catch (error) {
        console.error(`[Scraper] ❌ Error scraping ${productType} from Ajio:`, error)
        await browser.close()
        return []
    }
}

/**
 * Scrape multiple products ONE AT A TIME with delays
 * @param productList - List of products to scrape
 * @param delayBetweenRequests - Delay in milliseconds between each scrape (default: 3000ms = 3s)
 */
export async function scrapeMultipleProducts(
    productList: { productType: string, color?: string }[],
    delayBetweenRequests: number = 3000
): Promise<Map<string, ScrapedProduct[]>> {
    const results = new Map<string, ScrapedProduct[]>()

    console.log(`[Scraper] 🤖 Starting Playwright scraping from AJIO (${productList.length} products)`)

    // Scrape ONE product at a time with delays
    for (let i = 0; i < productList.length; i++) {
        const p = productList[i]
        console.log(`[Scraper] 📦 Scraping ${i + 1}/${productList.length}: ${p.productType} from Ajio`)

        const products = await scrapeMyntraProducts(p.productType, p.color, 2)

        const key = `${p.productType}${p.color ? `-${p.color}` : ''}`
        results.set(key, products)

        // Add delay between requests (except for the last one)
        if (i < productList.length - 1) {
            console.log(`[Scraper] ⏳ Waiting ${delayBetweenRequests}ms before next request...`)
            await new Promise(resolve => setTimeout(resolve, delayBetweenRequests))
        }
    }

    console.log(`[Scraper] ✅ Completed Playwright scraping from AJIO`)
    return results
}
