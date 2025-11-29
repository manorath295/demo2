import { NextRequest, NextResponse } from 'next/server';
import { AIMessage, SystemMessage, HumanMessage } from "langchain";
import { salesAgentGraph } from '@/lib/graph/sales-agent-graph';
import db from '@/lib/db';

/**
 * LangChain-powered Chat API with Persistent Checkpointing
 * Maintains conversation state across sessions using thread IDs
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { messages, userId, channel = 'web', conversationId } = body;

        console.log('[LangChain API] Received request:', {
            userId,
            channel,
            conversationId,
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

        // Trim messages BEFORE sending to LLM to prevent hallucinations
        const MAX_MESSAGES = 20;
        console.log(`[LangChain API] 📊 Total messages in history: ${result.messages.length}`);
        if (result.messages.length > MAX_MESSAGES) {
            console.log(`[LangChain API] ✂️ Trimming: ${result.messages.length} → ${MAX_MESSAGES} messages`);
            result.messages = result.messages.slice(-MAX_MESSAGES);
        }
        console.log(`[LangChain API] 🤖 Final message count: ${result.messages.length}`);

        console.log('[LangChain API] Graph execution complete');
        console.log('[LangChain API] Total messages:', result.messages.length);

        // Extract products and checkout URL from tool results (ONLY from current turn)
        const products: any[] = [];
        let finalResponse = '';
        let checkoutUrl: string | null = null;
        let tripPlan: any = null;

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

                    // Extract trip plan if present
                    if (toolResult.dailyPlans && Array.isArray(toolResult.dailyPlans)) {
                        tripPlan = toolResult;
                        console.log('[LangChain API] ✅ Found trip plan:', tripPlan.duration, 'days');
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

        // Save conversation and messages to database
        if (conversationId && userId) {
            try {
                const now = Math.floor(Date.now() / 1000);

                // Check if conversation exists
                const existingConv = db.prepare('SELECT id, title FROM conversations WHERE id = ?').get(conversationId) as any;

                if (!existingConv) {
                    // Create new conversation with auto-generated title
                    const title = generateTitle(lastUserMessage);
                    db.prepare(`
                        INSERT INTO conversations (id, user_id, title, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?)
                    `).run(conversationId, userId, title, now, now);
                    console.log('[Chat] Created conversation:', conversationId, 'with title:', title);
                } else {
                    // Update conversation timestamp
                    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);
                }

                // Save user message
                db.prepare(`
                    INSERT INTO messages (id, conversation_id, user_id, role, content, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                `).run(
                    `msg_${Date.now()}_user`,
                    conversationId,
                    userId,
                    'user',
                    lastUserMessage,
                    now
                );

                // Save AI response
                db.prepare(`
                    INSERT INTO messages (id, conversation_id, user_id, role, content, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                `).run(
                    `msg_${Date.now()}_ai`,
                    conversationId,
                    userId,
                    'assistant',
                    finalResponse,
                    now
                );

                console.log('[Chat] Saved messages to conversation:', conversationId);
            } catch (error) {
                console.error('[Chat] Failed to save conversation:', error);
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
            products: products.slice(0, 20), // Show up to 20 products
            tripPlan, // Include trip plan if present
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

// Helper function to generate conversation title from first message
function generateTitle(message: string): string {
    // Take first 50 characters or first sentence
    const truncated = message.length > 50 ? message.substring(0, 50) + '...' : message;
    const firstSentence = truncated.split(/[.!?]/)[0];
    return firstSentence || 'New Chat';
}
