import { NextRequest, NextResponse } from 'next/server'
import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { z } from 'zod'
import { tool } from '@langchain/core/tools'
import db from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'

interface ConversationState {
    step: number // 1: destination, 2: duration, 3: generate plan
    destination?: string
    category?: string
    duration?: number
    plan?: DayPlan[]
}

interface DayPlan {
    day: number
    morning: string[]
    evening: string[]
    night: string[]
    accessories?: string[]
}

// Validate API key
const apiKey = process.env.GOOGLE_API_KEY
if (!apiKey) {
    console.error('[Trip Planner] ERROR: GOOGLE_API_KEY not found in environment variables!')
}

// Product name normalization - Map singular/plural to database format
const normalizeProductName = (name: string): string => {
    const normalized = name.trim();

    // Mapping table for common singular/plural variations
    const productMap: Record<string, string> = {
        // Singular → Plural
        'Top': 'Tops',
        'Dress': 'Dresses',
        'Short': 'Shorts',
        'Jean': 'Jeans',
        'Shirt': 'Shirts',
        'Tshirt': 'Tshirts',
        'T-shirt': 'Tshirts',
        'Jacket': 'Jackets',
        'Sweater': 'Sweaters',
        'Cap': 'Caps',
        'Watch': 'Watches',
        'Sunglass': 'Sunglasses',
        'Shoe': 'Shoes',
        'Sandal': 'Sandals',
        'Sneaker': 'Sneakers',
        'Sneaker': 'Sneakers',
        // 'Nightsuit': 'Nightsuits', // Removed duplicate, handled below

        // Already plural (no change)
        'Tops': 'Tops',
        'Dresses': 'Dresses',
        'Shorts': 'Shorts',
        'Jeans': 'Jeans',
        'Shirts': 'Shirts',
        'Tshirts': 'Tshirts',
        'Jackets': 'Jackets',
        'Sweaters': 'Sweaters',
        'Caps': 'Caps',
        'Watches': 'Watches',
        'Sunglasses': 'Sunglasses',
        'Casual Shoes': 'Casual Shoes',
        'Sports Shoes': 'Sports Shoes',
        'Formal Shoes': 'Formal Shoes',
        'Track Pants': 'Track Pants',
        'Nightsuits': 'Nightdress', // Mapped from Nightsuits to Nightdress
        'Nightsuit': 'Nightdress',
        'Night Dress': 'Nightdress',
        'Night Dresses': 'Nightdress',
    };

    return productMap[normalized] || normalized;
};

// Initialize LangChain model
const model = new ChatGoogleGenerativeAI({
    model: 'gemini-2.5-flash',
    temperature: 0.7,
    apiKey: apiKey,
})

console.log('[Trip Planner] Initialized with model: gemini-2.5-flash, API Key present:', !!apiKey)

export async function POST(req: NextRequest) {
    try {
        const { userId, message, conversationState } = await req.json()

        if (!userId || !message) {
            return NextResponse.json({ error: 'Missing userId or message' }, { status: 400 })
        }

        const state: ConversationState = conversationState || { step: 1 }

        console.log(`[Trip Planner] Step ${state.step}, Message: "${message}"`)

        // Step 1: Extract Destination & Gender
        if (state.step === 1) {
            // Define extraction tool
            const extractDestinationTool = tool(
                async ({ destination, category, gender }) => {
                    return { destination, category, gender }
                },
                {
                    name: 'extract_destination',
                    description: 'Extract trip destination, category, and gender from user message',
                    schema: z.object({
                        destination: z.string().describe('The destination name (city, place, or event like "Wedding" or "Himalayas")'),
                        category: z.string().describe('Trip category: Wedding/Formal Event, Adventure, Beach/Vacation, Business Trip, Party/Nightlife, or Casual Trip'),
                        gender: z.string().optional().describe('Gender of the traveler (Men, Women, Boys, Girls) if mentioned or implied')
                    })
                }
            )

            const modelWithTools = model.bindTools([extractDestinationTool])

            const systemPrompt = `You are a trip planning assistant. Extract the trip destination, category, and gender from the user's message.

If the user mentions an event (like "wedding") but no specific place, use the event name as the destination.

Categories:
- Wedding/Formal Event
- Adventure (Himalayas, Trekking, Camping)
- Beach/Vacation
- Business Trip
- Party/Nightlife
- Casual Trip

Gender:
- Extract 'Men', 'Women', 'Boys', or 'Girls' if mentioned or implied (e.g., "guy", "lady", "husband", "wife").
- If not mentioned, leave empty.

You MUST call the extract_destination tool with destination, category, and gender (if found).`

            const response = await modelWithTools.invoke([
                { role: 'system', content: systemPrompt },
                { role: 'user', content: `User message: "${message}"\n\nExtract destination, category, and gender:` }
            ])

            console.log('[Trip Planner] LangChain Response:', JSON.stringify(response, null, 2))
            console.log('[Trip Planner] Tool Calls:', response.tool_calls)
            console.log('[Trip Planner] Tool Calls Length:', response.tool_calls?.length)

            // Extract tool calls from response
            const toolCalls = response.tool_calls || []

            if (toolCalls.length > 0) {
                console.log('[Trip Planner] First Tool Call:', toolCalls[0])
                console.log('[Trip Planner] Tool Call Args:', toolCalls[0].args)

                if (toolCalls[0].args) {
                    const extracted = toolCalls[0].args as { destination: string, category: string, gender?: string }

                    console.log('[Trip Planner] Extracted:', extracted)

                    if (extracted.destination) {
                        let replyMessage = `Great! You're going to ${extracted.destination}.`

                        if (!extracted.gender) {
                            replyMessage += " Who is this trip for? (Men, Women, Family, etc.) And how many days will you be there?"
                        } else {
                            replyMessage += " How many days will you be there?"
                        }

                        return NextResponse.json({
                            message: replyMessage,
                            conversationState: {
                                step: 2,
                                destination: extracted.destination,
                                category: extracted.category || 'Casual Trip',
                                gender: extracted.gender
                            }
                        })
                    }
                }
            }

            console.error('[Trip Planner] Failed to extract destination from:', message)
            console.error('[Trip Planner] Tool calls were:', toolCalls)
            return NextResponse.json({
                message: "I couldn't quite understand that. Could you tell me more about your trip? For example: 'I'm going to a wedding' or 'Himalayas for trekking'",
                conversationState: { step: 1 }
            })
        }

        // Step 2: Extract Duration & Gender (if missing)
        if (state.step === 2) {
            const extractDurationTool = tool(
                async ({ duration, gender }) => {
                    return { duration, gender }
                },
                {
                    name: 'extract_duration',
                    description: 'Extract trip duration in days and optionally gender',
                    schema: z.object({
                        duration: z.number().describe('Number of days for the trip'),
                        gender: z.string().optional().describe('Gender of the traveler (Men, Women, Boys, Girls) if mentioned')
                    })
                }
            )

            const modelWithTools = model.bindTools([extractDurationTool])

            const response = await modelWithTools.invoke([
                { role: 'system', content: 'Extract the number of days from the user\'s message. Convert words to numbers (e.g., "three days" → 3). ALSO extract gender if mentioned (e.g., "for men", "girls trip"). You MUST call the extract_duration tool.' },
                { role: 'user', content: `User message: "${message}"\n\nExtract duration and gender:` }
            ])

            const toolCalls = response.tool_calls || []

            if (toolCalls.length > 0 && toolCalls[0].args) {
                const extracted = toolCalls[0].args as { duration: number, gender?: string }

                console.log('[Trip Planner] Duration/Gender Extracted:', extracted)

                if (extracted.duration) {
                    // Use extracted gender or fall back to existing state
                    const finalGender = extracted.gender || state.gender

                    return NextResponse.json({
                        message: `Perfect! Planning a ${extracted.duration}-day trip to ${state.destination} for ${finalGender || 'you'}. Let me create a clothing plan... 🎒`,
                        conversationState: {
                            step: 3,
                            destination: state.destination,
                            category: state.category,
                            gender: finalGender,
                            duration: extracted.duration
                        },
                        startPlanning: true
                    })
                }
            }

            return NextResponse.json({
                message: "How many days will you be there? (e.g., '3 days')",
                conversationState: state
            })
        }

        return NextResponse.json({ error: 'Invalid state' }, { status: 400 })

    } catch (error) {
        console.error('[Trip Planner] Error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}

// GET endpoint for plan generation
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url)
        const userId = searchParams.get('userId')
        const destination = searchParams.get('destination')
        const category = searchParams.get('category')
        const duration = parseInt(searchParams.get('duration') || '0')
        const gender = searchParams.get('gender') // Extract gender

        if (!userId || !destination || !duration) {
            return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
        }

        console.log(`[Trip Planner] Generating plan for ${duration}-day trip to ${destination} (${category}) [Gender: ${gender || 'Not specified'}]`)

        const createPlanTool = tool(
            async ({ plan }) => {
                return plan
            },
            {
                name: 'create_plan',
                description: 'Create day-by-day clothing plan',
                schema: z.object({
                    plan: z.array(z.object({
                        day: z.number(),
                        morning: z.array(z.string()),
                        evening: z.array(z.string()),
                        night: z.array(z.string()),
                        accessories: z.array(z.string()).optional()
                    }))
                })
            }
        )

        const modelWithTools = model.bindTools([createPlanTool])

        // Fetch user preferences (Cart & Recent Interactions)
        let userPreferences = ''
        try {
            // 1. Get Cart Items
            const cartItems: any[] = db.prepare(`
                SELECT name FROM cart WHERE user_id = ? ORDER BY added_at DESC LIMIT 5
            `).all(userId)

            // 2. Get Recent Interactions (Clicks/Purchases)
            const interactions: any[] = db.prepare(`
                SELECT product_name, interaction_type 
                FROM user_interactions 
                WHERE user_id = ? AND product_name IS NOT NULL
                ORDER BY created_at DESC LIMIT 10
            `).all(userId)

            if (cartItems.length > 0 || interactions.length > 0) {
                const cartNames = cartItems.map(i => i.name).join(', ')
                const likedItems = interactions
                    .filter(i => i.interaction_type === 'click' || i.interaction_type === 'add_to_cart')
                    .map(i => i.product_name)
                    .slice(0, 5) // Top 5 recent interests
                    .join(', ')

                userPreferences = `
User Style Profile:
- Currently in Cart: ${cartNames}
- Recently Interested In: ${likedItems}
- Use this context to suggest similar styles (e.g., if they like shorts, suggest more shorts).
`
            }
        } catch (e) {
            console.error('[Trip Planner] Failed to fetch user preferences:', e)
        }

        const systemPrompt = `You are a fashion expert. Create a day-by-day clothing plan for a ${duration}-day trip to ${destination} (${category}).
${gender ? `\nIMPORTANT: The traveler is ${gender}. Suggest ONLY clothing appropriate for ${gender}.` : ''}
${userPreferences}

For each day, suggest:
- Morning outfit (2-3 clothing items)
- Evening outfit (1-2 clothing items)
- Night outfit (1 item, usually nightwear)
- Accessories (optional, if needed for the trip type)

Product types to use:
- Jeans, Shirts, Tops, Tshirts, Jackets, Sweaters, Dresses (ONLY if female), Shorts, Track Pants
- Casual Shoes, Sports Shoes, Formal Shoes
- Watches, Sunglasses, Caps, Gloves, Scarves
- Innerwear, Nightsuits

You MUST call the create_plan tool with the complete plan.`

        const response = await modelWithTools.invoke([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Create a ${duration}-day clothing plan for ${destination} (${category}):` }
        ])

        const toolCalls = response.tool_calls || []

        if (toolCalls.length > 0 && toolCalls[0].args) {
            let plan = toolCalls[0].args.plan as DayPlan[]

            if (plan && plan.length > 0) {
                // ✅ NORMALIZE PRODUCT NAMES
                plan = plan.map(day => ({
                    ...day,
                    morning: day.morning.map(normalizeProductName),
                    evening: day.evening.map(normalizeProductName),
                    night: day.night.map(normalizeProductName),
                    accessories: day.accessories?.map(normalizeProductName)
                }))

                // ✅ PRINT THE PLAN TO TERMINAL
                console.log('\n' + '='.repeat(80))
                console.log(`📋 LLM GENERATED ${duration}-DAY PLAN FOR ${destination.toUpperCase()} (${category})`)
                console.log('='.repeat(80))

                plan.forEach((day, index) => {
                    console.log(`\n📅 DAY ${day.day}:`)
                    console.log(`  🌅 Morning: ${day.morning.join(', ')}`)
                    console.log(`  🌆 Evening: ${day.evening.join(', ')}`)
                    console.log(`  🌙 Night: ${day.night.join(', ')}`)
                    if (day.accessories && day.accessories.length > 0) {
                        console.log(`  ✨ Accessories: ${day.accessories.join(', ')}`)
                    }
                })

                console.log('\n' + '='.repeat(80))
                console.log('✅ Plan generation complete!\n')

                // Save plan to database
                const planId = uuidv4()
                db.prepare(`
                    INSERT INTO trip_plans (id, user_id, destination, duration, plan)
                    VALUES (?, ?, ?, ?, ?)
                `).run(planId, userId, destination, duration, JSON.stringify(plan))

                console.log(`[Trip Planner] ✅ Saved plan to database with ID: ${planId}`)
                console.log(`[Trip Planner] 📊 Plan has ${plan.length} days\n`)

                return NextResponse.json({
                    planId,
                    plan,
                    destination,
                    duration
                })
            }
        }

        console.error('[Trip Planner] ❌ Failed to generate plan - no tool calls or empty plan')
        return NextResponse.json({ error: 'Failed to generate plan' }, { status: 500 })

    } catch (error) {
        console.error('[Trip Planner] ❌ Error generating plan:', error)

        // Check for API key issues
        if (error instanceof Error) {
            if (error.message.includes('API key') || error.message.includes('GOOGLE_API_KEY')) {
                console.error('[Trip Planner] 🔑 ERROR: GOOGLE_API_KEY not found or invalid!')
                console.error('[Trip Planner] Please check your .env file has: GOOGLE_API_KEY=your-key')
            }
        }

        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
