"use client"

import { useRef, useEffect } from "react"
import { cn } from "@/lib/utils"
import { HudFrame } from "./hud-frame"

export interface TranscriptMessage {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
}

interface TranscriptDisplayProps {
  messages: TranscriptMessage[]
  className?: string
}

export function TranscriptDisplay({ messages, className }: TranscriptDisplayProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  return (
    <HudFrame title="Conversation Log" className={cn("h-full", className)}>
      <div
        ref={scrollRef}
        className="h-[300px] overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-neon-cyan/20 scrollbar-track-transparent pr-2"
      >
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground font-mono text-sm">
            <span className="animate-pulse">Awaiting voice input...</span>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex flex-col gap-1",
                message.role === "user" ? "items-end" : "items-start"
              )}
            >
              <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan/50">
                {message.role === "user" ? "You" : "JARVIS"} -{" "}
                {message.timestamp.toLocaleTimeString()}
              </span>
              <div
                className={cn(
                  "max-w-[85%] px-4 py-2 rounded-lg font-mono text-sm leading-relaxed",
                  message.role === "user"
                    ? "bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/30"
                    : "bg-neon-blue/10 text-foreground border border-neon-blue/30"
                )}
              >
                {message.content}
              </div>
            </div>
          ))
        )}
      </div>
    </HudFrame>
  )
}
