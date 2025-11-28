import { NextRequest, NextResponse } from 'next/server';
import { AIMessage, SystemMessage, HumanMessage } from "langchain";
import { salesAgentGraph } from '@/lib/graph/sales-agent-graph';

/**
 * LangChain-powered Chat API with Persistent Checkpointing
 * Maintains conversation state across sessions using thread IDs
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { messages, userId, channel = 'web' } = body;

        console.log('[LangChain API] Received request:', {
            userId,
            channel,
            messageCount: messages.length,
        });

        // Get last user message
        const lastUserMessage = messages[messages.length - 1]?.content || '';

        // Create thread ID for conversation persistence
        const threadId = userId || `guest_${Date.now()}`;

        console.log('[LangChain API] Thread ID:', threadId);
        console.log('[LangChain API] Invoking graph with message:', lastUserMessage);

        // Invoke the graph with checkpointing config
        const result = await salesAgentGraph.invoke(
            {
                messages: [new HumanMessage({ content: lastUserMessage })],
                userId,
                channel,
            },
            {
                configurable: {
                    thread_id: threadId,
                },
            }
        );

        console.log('[LangChain API] Graph execution complete');
        console.log('[LangChain API] Total messages:', result.messages.length);

        // Extract products and checkout URL from tool results (ONLY from current turn)
        const products: any[] = [];
        let finalResponse = '';
        let checkoutUrl: string | null = null;

        // Log all messages for debugging
        result.messages.forEach((msg: any, index: number) => {
            console.log(`[LangChain API] Message ${index}:`, {
                type: msg.constructor.name,
                hasToolCallId: 'tool_call_id' in msg,
                hasToolCalls: 'tool_calls' in msg,
            });
        });

        // Find the index of the last HumanMessage (current user query)
        let lastHumanMessageIndex = -1;
        for (let i = result.messages.length - 1; i >= 0; i--) {
            if (result.messages[i].constructor.name === 'HumanMessage') {
                lastHumanMessageIndex = i;
                break;
            }
        }

        console.log('[LangChain API] Last HumanMessage index:', lastHumanMessageIndex);

        // Only process messages AFTER the last HumanMessage (current turn only)
        const currentTurnMessages = lastHumanMessageIndex >= 0
            ? result.messages.slice(lastHumanMessageIndex)
            : result.messages;

        console.log('[LangChain API] Processing', currentTurnMessages.length, 'messages from current turn');

        for (const message of currentTurnMessages) {
            // Check if message is a tool result
            if ('tool_call_id' in message && message.content) {
                try {
                    const toolResult = JSON.parse(message.content as string);

                    // Check for checkout URL
                    if (toolResult.checkoutUrl) {
                        checkoutUrl = toolResult.checkoutUrl;
                        console.log('[LangChain API] ✅ Found checkout URL:', checkoutUrl);
                    }

                    // Extract products if present
                    if (toolResult.products && Array.isArray(toolResult.products)) {
                        console.log('[LangChain API] ✅ Found products:', toolResult.products.length);
                        products.push(...toolResult.products);
                    }
                } catch (e) {
                    console.log('[LangChain API] ❌ Parse error');
                }
            }

            // Get final AI response (from current turn)
            if (message.constructor.name === 'AIMessage' && !('tool_calls' in message && message.tool_calls && message.tool_calls.length > 0)) {
                finalResponse = message.content as string;
            }
        }

        console.log('\n╔════════════════════════════════════════════════════════════════╗');
        console.log('║                    🎯 API RESPONSE START                      ║');
        console.log('╚════════════════════════════════════════════════════════════════╝\n');
        console.log('[LangChain API] ===== RESULT =====');
        console.log('[LangChain API] Products:', products.length);
        console.log('[LangChain API] Checkout URL:', checkoutUrl);
        console.log('[LangChain API] Response length:', finalResponse.length);

        // Return response in format compatible with frontend
        return NextResponse.json({
            message: finalResponse || "Here's what I found for you!",
            products: products.slice(0, 8),
            checkoutUrl, // Include checkout URL for automatic redirect
            success: true,
            source: 'langchain',
            threadId,
        });

    } catch (error) {
        console.error('[LangChain API] Error:', error);
        return NextResponse.json(
            {
                error: 'Internal server error',
                message: 'Sorry, I encountered an error. Please try again.',
                success: false,
            },
            { status: 500 }
        );
    }
}
