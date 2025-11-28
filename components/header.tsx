"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { Bot, Globe, Smartphone, Monitor, MessageCircle, Mic, ShoppingCart, Menu, Sparkles, User, LogOut, Backpack } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import type { Channel, Customer } from "@/lib/types"

const channelIcons: Record<Channel, React.ReactNode> = {
  web: <Globe className="h-4 w-4" />,
  mobile: <Smartphone className="h-4 w-4" />,
  kiosk: <Monitor className="h-4 w-4" />,
  whatsapp: <MessageCircle className="h-4 w-4" />,
  voice: <Mic className="h-4 w-4" />,
}

const channelLabels: Record<Channel, string> = {
  web: "Web Chat",
  mobile: "Mobile App",
  kiosk: "In-Store Kiosk",
  whatsapp: "WhatsApp",
  voice: "Voice Assistant",
}

interface HeaderProps {
  currentChannel: Channel
  onChannelChange: (channel: Channel) => void
  customer: Customer
  cartItemCount: number
  onToggleSidebar: () => void
}

export function Header({ currentChannel, onChannelChange, customer, cartItemCount, onToggleSidebar }: HeaderProps) {
  const channels: Channel[] = ["web", "mobile", "kiosk", "whatsapp", "voice"]
  const router = useRouter()
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const storedUser = localStorage.getItem("user")
    if (storedUser) {
      setUser(JSON.parse(storedUser))
    }
  }, [])

  const handleLogout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    setUser(null)
    router.push("/login")
  }

  return (
    <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <Bot className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-none">Sales AI Agent</h1>
            <p className="text-xs text-muted-foreground">Omnichannel Shopping Assistant</p>
          </div>
        </div>
        <Badge variant="secondary" className="hidden gap-1 sm:flex">
          <Sparkles className="h-3 w-3" />
          AI Powered
        </Badge>
      </div>

      <div className="flex items-center gap-1 rounded-lg bg-secondary p-1">
        {channels.map((channel) => (
          <Button
            key={channel}
            variant={currentChannel === channel ? "default" : "ghost"}
            size="sm"
            className="gap-1.5 px-2 text-xs sm:px-3"
            onClick={() => onChannelChange(channel)}
          >
            {channelIcons[channel]}
            <span className="hidden lg:inline">{channelLabels[channel]}</span>
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="gap-2 bg-transparent"
          onClick={() => router.push('/recommendations')}
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">For You</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-white border-none hover:from-indigo-600 hover:to-purple-600"
          onClick={() => router.push('/trip-planner')}
        >
          <Backpack className="h-4 w-4" />
          <span className="hidden sm:inline">Plan a Trip</span>
        </Button>
        <Button variant="outline" size="icon" className="relative bg-transparent" onClick={onToggleSidebar}>
          <ShoppingCart className="h-4 w-4" />
          {cartItemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
              {cartItemCount}
            </span>
          )}
        </Button>
        {user ? (
          <>
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary/20 text-primary text-xs">
                  {user.name
                    ? user.name.split(" ").map((n: string) => n[0]).join("")
                    : user.email?.[0]?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="text-right">
                <p className="text-sm font-medium leading-none">{user.name || user.email}</p>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </>
        ) : (
          <Button variant="default" size="sm" onClick={() => router.push("/login")} className="gap-1">
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">Login</span>
          </Button>
        )}
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={onToggleSidebar}>
          <Menu className="h-5 w-5" />
        </Button>
      </div>
    </header>
  )
}
