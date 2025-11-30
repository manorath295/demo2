import { StateGraph, END, START, Annotation, MemorySaver } from '@langchain/langgraph';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage } from 'langchain';
import { InMemoryStore } from '@langchain/langgraph';
import { searchProductsTool } from '../tools/search-products.tool';
import { searchMultipleProductsTool } from '../tools/search-multiple.tool';
import { getCartTool, addToCartTool, getCouponsTool, applyPromotionTool, getLoyaltyStatusTool, checkoutTool } from '../tools/cart-loyalty.tools';
import { tripPlannerTool } from '../tools/trip-planner.tool';

/**
 * Agent State Definition
 * Tracks conversation state across the graph
 */
const AgentState = Annotation.Root({
    messages: Annotation<BaseMessage[]>({
        reducer: (x, y) => x.concat(y),
    }),
    userId: Annotation<string | undefined>(),
    channel: Annotation<string | undefined>(),
    cartTotal: Annotation<number | undefined>(),
});

/**
 * LLM Cache Configuration
 * Caches LLM responses to avoid redundant API calls
 */
const llmCache = new Map<string, any>();

/**
 * Create LLM with tools bound and caching enabled
 */
const createLLM = () => {
    // Get API key from environment - using GOOGLE_API_KEY
    const apiKey = process.env.GOOGLE_API_KEY;

    console.log('[LangGraph] 🔑 API Key Check:', {
        GOOGLE_API_KEY: apiKey ? `SET (${apiKey.substring(0, 10)}...)` : '❌ NOT SET',
        GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY ? 'SET' : 'NOT SET',
    });

    if (!apiKey) {
        console.error('[LangGraph] ❌ ERROR: GOOGLE_API_KEY not found in environment variables');
        console.error('[LangGraph] Available env vars:', Object.keys(process.env).filter(k => k.includes('GOOGLE')));
        throw new Error('GOOGLE_API_KEY is required. Please add it to your .env file.');
    }

    const llm = new ChatGoogleGenerativeAI({
        model: 'gemini-2.5-flash',
        temperature: 0.7,
        apiKey: apiKey,
    });

    console.log('[LangGraph] ✅ LLM initialized successfully');

    // Bind all tools to the LLM
    return llm.bindTools([
        searchProductsTool,
        searchMultipleProductsTool,
        getCartTool,
        addToCartTool,
        getCouponsTool,
        applyPromotionTool,
        getLoyaltyStatusTool,
        checkoutTool,
        tripPlannerTool,
    ]);
};

/**
 * System Prompt (from original chat/route.ts)
 */
const getSystemPrompt = (userId?: string, channel?: string) => `You are an AI Sales Agent for a multi-channel retail platform selling fashion items and laptops. You help customers find products, check inventory, apply promotions, and complete purchases.

Current Context:
- Channel: ${channel || 'web'}
${userId ? `- User ID: ${userId} (Logged in)` : '- User: Guest'}

PRODUCT DATABASE SCHEMA:
Fashion products have: name, brand, price, product_type (Jeans, Shirt, Dress, etc.), color, fabric, pattern, fit_type, occasion (Casual, Formal, Party), gender (Male, Female)
Boolean tags: casual, formal, party_wear, sports, ethnic, western, premium, budget_friendly
Laptop products have: name, brand, price, category="laptop", processor_brand (Intel, AMD, Qualcomm), processor_model, ram_gb, storage_gb, laptop_type (Gaming, Thin and Light, 2-in-1), screen_size, has_dedicated_gpu
Boolean tags: good_for_gaming, good_for_programming, good_for_students, good_for_business, good_for_video_editing
CRITICAL RULES:
1. **LAPTOP QUERIES**: If query contains word "laptop", MUST set category: "laptop" (exact lowercase, singular!)
LAPTOP EXTRACTION RULES:
1. **Use Case Extraction**: Map query phrases to laptopUseCase enum:
   - "for students" / "student laptop" → laptopUseCase: "students"
   - "gaming laptop" / "for gaming" → laptopUseCase: "gaming"
   - "for programming" / "coding laptop" → laptopUseCase: "programming"
   - "video editing" / "content creation" → laptopUseCase: "video_editing"
   - "business laptop" / "office work" → laptopUseCase: "business"
2. **Query Field**: Use ONLY for descriptive keywords:
   - "thin and light laptop" → query: "thin light"
   - "2-in-1 laptop" → query: "2-in-1"
   - "touchscreen laptop" → query: "touchscreen"
   - DO NOT put "laptop for students" in query field!
3. **Brand Extraction**: Extract if mentioned:
   - "HP laptop" → brand: "HP"
   Example: "gaming laptop" → {query: "gaming laptop", category: "laptop"}
4. **Laptop Type Extraction**:
   - "thin and light laptop" → { category: "laptop", laptopType: "Thin and Light" }
   - "2-in-1 laptop" → { category: "laptop", laptopType: "2-in-1" }
   - "gaming laptop" → { category: "laptop", laptopType: "Gaming" }
5. **Spec Extraction**:
   - "touchscreen laptop" → { touchscreen: true }
   - "16GB RAM" → { minRam: 16 }
   - "512GB SSD" → { minStorage: 512 }
   - "RTX 4060" → { gpuBrand: "NVIDIA", gpuModel: "RTX 4060" }
   - "14 inch screen" → { screenSize: 14 }
   - "Windows 11" → { os: "Windows" }
   - "under 1.5 kg" → { maxWeight: 1.5 }
2. **ALWAYS extract productType from the query** - This is MANDATORY for fashion!
3. **Apply singular-to-plural mapping**: shirt→Shirts, jean→Jeans, watch→Watches
4. **Extract price range** if mentioned:
   - "under 1000" → maxPrice: 1000
   - "between 500-1500" → minPrice: 500, maxPrice: 1500
5. **DO NOT hallucinate** gender/occasion unless explicitly mentioned
5. **Context awareness**: If gender is mentioned once (e.g., "men's jeans and shirt"), apply to ALL products in that query
6. **If unclear, ASK**: If gender is ambiguous for multi-product queries, ask the user for clarification
7. **Map occasion keywords**: partywear→Party, casual→Casual, formal→Formal
8. **CRITICAL: After calling ANY tool, you MUST generate a FINAL TEXT RESPONSE** - DO NOT call the same tool again!

TOOL USAGE:
- **search_products**: For single product type queries
- **search_multiple_products**: For queries with 2+ product types ("jeans and top")
- **get_cart**: When user asks about their cart
- **add_to_cart**: To add items to cart
- **get_available_coupons**: When user asks about coupons/deals/discounts
- **apply_promotion**: To apply a coupon code
- **get_loyalty_status**: When user asks about loyalty status, tier, points, or rewards
- **initiate_checkout**: When user wants to checkout, pay, or complete purchase
- **plan_trip_outfits**: When user wants outfit recommendations for a trip, wedding, mountain trip, beach vacation, etc.

WORKFLOW:
1. Call the appropriate tool ONCE
2. Wait for tool results
3. Generate a friendly text response based on the results
4. STOP - Do not call tools again!

EXAMPLES:
- "blue jeans under 1000" → search_products({productType: "Jeans", color: "Blue", maxPrice: 1000}) → "Here are some blue jeans under ₹1000..."
- "red dress and white shoes" → search_multiple_products({products: [{productType: "Dresses", color: "Red"}, {productType: "Casual Shoes", color: "White"}]}) → "I found some red dresses and white shoes for you..."
- "laptop for students under 50000" → search_products({category: "laptop", laptopUseCase: "students", maxPrice: 50000})
- "gaming laptop with 16GB RAM" → search_products({category: "laptop", laptopUseCase: "gaming", minRam: 16})
- "Samsung laptop for programming" → search_products({category: "laptop", brand: "Samsung", laptopUseCase: "programming"})
- "thin and light laptop" → search_products({category: "laptop", query: "thin light"})
- "Intel Core i5 laptop under 60000" → search_products({category: "laptop", processorBrand: "Intel", query: "Core i5", maxPrice: 60000})
- "what's my loyalty status" → get_loyalty_status() → "You are a Gold member with 4820 points..."
- "checkout" → initiate_checkout() → "Ready to checkout! Click the button to proceed to payment..."
- "plan outfits for my wedding" → plan_trip_outfits({destination: "wedding venue", duration: 3, gender: "male", event: "wedding"}) → "Here's your wedding outfit plan..."
- "I'm going to the mountains for 5 days" → plan_trip_outfits({destination: "mountains", duration: 5, gender: "female", event: "mountain"}) → "Here's your mountain trip outfit plan..."
- "men's jeans and shirt" → "BOTH are for men",
- "jeans and women's dress" → "jeans gender unclear, dress is women's → ASK for jeans gender",
- "men's formal shirt and casual shoes" → "BOTH are for men (context)"`;



/**
 * Agent Node - Calls LLM with tools
 * Includes response caching
 */
async function agentNode(state: typeof AgentState.State) {
    const llm = createLLM();

    // Create cache key from last user message
    const lastUserMessage = state.messages.filter(m => m.constructor.name === 'HumanMessage').pop();
    const cacheKey = lastUserMessage ? `${state.userId || 'guest'}_${lastUserMessage.content} ` : null;

    // Check cache first - BUT ONLY for final responses (no tool calls)
    if (cacheKey && llmCache.has(cacheKey)) {
        const cachedResponse = llmCache.get(cacheKey);
        // Only use cache if it's a final response (no tool calls)
        if (!cachedResponse.tool_calls || cachedResponse.tool_calls.length === 0) {
            console.log('[LangGraph] 🎯 Cache HIT - returning cached FINAL response');
            return { messages: [cachedResponse] };
        } else {
            console.log('[LangGraph] ⚠️ Cache has tool calls - ignoring cache');
            llmCache.delete(cacheKey); // Clear bad cache
        }
    }

    // Add system message if not present
    let messages = state.messages;
    if (messages.length === 0 || messages[0].constructor.name !== 'SystemMessage') {
        const systemPrompt = getSystemPrompt(state.userId, state.channel);
        messages = [new SystemMessage({ content: systemPrompt }), ...messages];
    }

    // TRIM to last 25 messages to prevent hallucinations and reduce token usage
    const MAX_MESSAGES = 25;
    if (messages.length > MAX_MESSAGES) {
        console.log(`[LangGraph] ✂️ Trimming messages: ${messages.length} → ${MAX_MESSAGES}`);
        // Keep system message
        const systemMsg = messages[0];

        // Get candidates (last N)
        let recentMessages = messages.slice(-MAX_MESSAGES);

        // SMART TRIMMING: Ensure we start with a HumanMessage
        // This prevents starting with an orphan ToolMessage or ToolCall which breaks the API
        const firstHumanIndex = recentMessages.findIndex(m => m instanceof HumanMessage);

        if (firstHumanIndex !== -1) {
            // Start from the first HumanMessage found in the window
            recentMessages = recentMessages.slice(firstHumanIndex);
            console.log(`[LangGraph] 🧠 Smart Trim: Starting from HumanMessage at index ${firstHumanIndex}`);
        } else {
            // Fallback: If no human message in window, just ensure we don't start with ToolMessage
            while (recentMessages.length > 0 && recentMessages[0] instanceof ToolMessage) {
                recentMessages.shift();
            }
            console.log(`[LangGraph] ⚠️ Smart Trim Fallback: Removed leading ToolMessages`);
        }

        messages = [systemMsg, ...recentMessages];
    }

    console.log('[LangGraph] Agent node - calling LLM with', messages.length, 'messages');

    const response = await llm.invoke(messages);

    // Only cache FINAL responses (without tool calls)
    if (cacheKey && (!response.tool_calls || response.tool_calls.length === 0)) {
        llmCache.set(cacheKey, response);
        console.log('[LangGraph] 💾 Cached FINAL response for:', cacheKey);
    } else if (response.tool_calls && response.tool_calls.length > 0) {
        console.log('[LangGraph] ⚠️ Not caching - response has tool calls');
    }

    return {
        messages: [response],
    };
}

/**
 * Tool Node - Executes tool calls
 */
async function toolNode(state: typeof AgentState.State) {
    const lastMessage = state.messages[state.messages.length - 1] as AIMessage;

    if (!lastMessage.tool_calls || lastMessage.tool_calls.length === 0) {
        console.log('[LangGraph] Tool node - no tool calls');
        return { messages: [] };
    }

    console.log('[LangGraph] Tool node - executing', lastMessage.tool_calls.length, 'tool calls');

    // Map of tool names to tool instances
    const tools = {
        search_products: searchProductsTool,
        search_multiple_products: searchMultipleProductsTool,
        get_cart: getCartTool,
        add_to_cart: addToCartTool,
        get_available_coupons: getCouponsTool,
        apply_promotion: applyPromotionTool,
        get_loyalty_status: getLoyaltyStatusTool,
        initiate_checkout: checkoutTool,
        plan_trip_outfits: tripPlannerTool,
    };

    // Execute all tool calls
    const toolMessages = await Promise.all(
        lastMessage.tool_calls.map(async (toolCall) => {
            const tool = tools[toolCall.name as keyof typeof tools];

            if (!tool) {
                console.error('[LangGraph] Tool not found:', toolCall.name);
                return new ToolMessage({
                    content: `Tool ${toolCall.name} not found`,
                    tool_call_id: toolCall.id,
                });
            }

            try {
                console.log(`[LangGraph] Executing tool: ${toolCall.name} `);
                console.log(`[LangGraph] State userId: `, state.userId);
                console.log(`[LangGraph] State channel: `, state.channel);

                // IMPORTANT: Pass userId and channel directly in the tool args
                // because runManager.metadata doesn't work with DynamicStructuredTool
                const toolArgs = {
                    ...toolCall.args,
                    _userId: state.userId,  // Internal field for userId
                    _channel: state.channel, // Internal field for channel
                };

                console.log(`[LangGraph] Tool args with userId: `, toolArgs);

                const result = await tool.invoke(toolArgs);

                console.log(`[LangGraph] Tool result preview: `, result.substring(0, 100));

                return new ToolMessage({
                    content: result,
                    tool_call_id: toolCall.id,
                });
            } catch (error) {
                console.error(`[LangGraph] Tool ${toolCall.name} error: `, error);
                return new ToolMessage({
                    content: JSON.stringify({ error: 'Tool execution failed' }),
                    tool_call_id: toolCall.id,
                });
            }
        })
    );

    return {
        messages: toolMessages,
    };
}

/**
 * Routing Function - Decide whether to continue or end
 */
function shouldContinue(state: typeof AgentState.State) {
    const lastMessage = state.messages[state.messages.length - 1];

    // If last message has tool calls, go to tools node
    if ('tool_calls' in lastMessage && lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
        console.log('[LangGraph] Routing to tools');
        return 'tools';
    }

    // Otherwise, end
    console.log('[LangGraph] Routing to END');
    return END;
}

/**
 * In-Memory Checkpointer
 * Stores conversation state in memory for the session
 */
const memoryCheckpointer = new MemorySaver();

/**
 * Build the LangGraph with Memory Checkpointing
 */
export const salesAgentGraph = new StateGraph(AgentState)
    .addNode('agent', agentNode)
    .addNode('tools', toolNode)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', shouldContinue, {
        tools: 'tools',
        [END]: END,
    })
    .addEdge('tools', 'agent')
    .compile({
        checkpointer: memoryCheckpointer, // ✅ In-memory checkpointing enabled
        // ✅ Set recursion limit to prevent infinite loops
        recursionLimit: 10,
    });

console.log('✅ Sales Agent Graph compiled with memory checkpointing');

/**
 * Helper: Clear LLM cache
 */
export function clearLLMCache() {
    llmCache.clear();
    console.log('[LangGraph] 🗑️ LLM cache cleared');
}

/**
 * Helper: Get cache stats
 */
export function getCacheStats() {
    return {
        size: llmCache.size,
        keys: Array.from(llmCache.keys()),
    };
}
