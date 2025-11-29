"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { MessageSquare, Plus, Trash2, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface Conversation {
    id: string
    title: string
    message_count: number
    created_at: number
    updated_at: number
}

interface ChatHistorySidebarProps {
    currentConversationId?: string
    onSelectConversation: (id: string) => void
    onNewConversation: () => void
}

export function ChatHistorySidebar({
    currentConversationId,
    onSelectConversation,
    onNewConversation
}: ChatHistorySidebarProps) {
    const [conversations, setConversations] = useState<Conversation[]>([])
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(true)

    // Load state from localStorage after component mounts
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('chatHistoryOpen')
            if (saved !== null) {
                setOpen(JSON.parse(saved))
            }
        }
    }, [])

    useEffect(() => {
        loadConversations()
    }, [])

    // Save state to localStorage
    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('chatHistoryOpen', JSON.stringify(open))
        }
    }, [open])

    const loadConversations = async () => {
        try {
            const token = localStorage.getItem("token")
            if (!token) {
                setLoading(false)
                return
            }

            const response = await fetch("/api/conversations", {
                headers: { "Authorization": `Bearer ${token}` }
            })

            if (response.ok) {
                const data = await response.json()
                setConversations(data.conversations || [])
            }
        } catch (error) {
            console.error('[Chat History] Failed to load:', error)
        } finally {
            setLoading(false)
        }
    }

    const deleteConversation = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation()

        if (!confirm('Delete this conversation?')) return

        try {
            const token = localStorage.getItem("token")
            const response = await fetch(`/api/conversations?id=${id}`, {
                method: "DELETE",
                headers: { "Authorization": `Bearer ${token}` }
            })

            if (response.ok) {
                setConversations(conversations.filter(c => c.id !== id))

                // If deleting current conversation, create new one
                if (id === currentConversationId) {
                    onNewConversation()
                }
            }
        } catch (error) {
            console.error('[Chat History] Failed to delete:', error)
        }
    }

    const formatDate = (timestamp: number) => {
        const date = new Date(timestamp * 1000)
        const now = new Date()
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

        if (diffDays === 0) return 'Today'
        if (diffDays === 1) return 'Yesterday'
        if (diffDays < 7) return `${diffDays} days ago`
        return date.toLocaleDateString()
    }

    return (
        <>
            {/* Sidebar */}
            <div
                className={cn(
                    "fixed left-0 top-0 h-full w-64 bg-background border-r z-50 transition-transform duration-300",
                    open ? "translate-x-0" : "-translate-x-full"
                )}
            >
                <div className="flex flex-col h-full">
                    {/* Header */}
                    <div className="p-4 border-b">
                        <Button
                            onClick={onNewConversation}
                            className="w-full"
                            size="sm"
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            New Chat
                        </Button>
                    </div>

                    {/* Conversations List */}
                    <ScrollArea className="flex-1">
                        {loading ? (
                            <div className="p-4 text-center text-sm text-muted-foreground">
                                Loading...
                            </div>
                        ) : conversations.length === 0 ? (
                            <div className="p-4 text-center text-sm text-muted-foreground">
                                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                <p>No conversations yet</p>
                            </div>
                        ) : (
                            <div className="p-2 space-y-1">
                                {conversations.map(conv => (
                                    <div
                                        key={conv.id}
                                        className={cn(
                                            "group relative p-3 rounded-lg cursor-pointer transition-colors",
                                            "hover:bg-accent",
                                            currentConversationId === conv.id && "bg-accent"
                                        )}
                                        onClick={() => onSelectConversation(conv.id)}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-sm truncate">
                                                    {conv.title}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {conv.message_count} messages · {formatDate(conv.updated_at)}
                                                </p>
                                            </div>

                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                                onClick={(e) => deleteConversation(conv.id, e)}
                                            >
                                                <Trash2 className="h-3 w-3 text-destructive" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ScrollArea>
                </div>
            </div>

            {/* Toggle Button */}
            <Button
                variant="outline"
                size="icon"
                className={cn(
                    "fixed top-4 z-50 transition-all duration-300",
                    open ? "left-[272px]" : "left-4"
                )}
                onClick={() => setOpen(!open)}
            >
                {open ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>

            {/* Overlay for mobile */}
            {open && (
                <div
                    className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
                    onClick={() => setOpen(false)}
                />
            )}
        </>
    )
}
