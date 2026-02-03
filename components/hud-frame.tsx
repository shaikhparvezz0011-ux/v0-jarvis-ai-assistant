"use client"

import React from "react"

import { cn } from "@/lib/utils"

interface HudFrameProps {
  children: React.ReactNode
  className?: string
  title?: string
}

export function HudFrame({ children, className, title }: HudFrameProps) {
  return (
    <div
      className={cn(
        "relative rounded-lg overflow-hidden",
        "bg-glass-bg backdrop-blur-xl",
        "border border-glass-border",
        "shadow-[0_0_30px_rgba(0,200,255,0.1)]",
        className
      )}
    >
      {/* Corner decorations */}
      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-neon-cyan/60 rounded-tl-lg" />
      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-neon-cyan/60 rounded-tr-lg" />
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-neon-cyan/60 rounded-bl-lg" />
      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-neon-cyan/60 rounded-br-lg" />

      {/* Title bar */}
      {title && (
        <div className="flex items-center gap-2 px-4 py-2 border-b border-glass-border">
          <div className="w-1.5 h-1.5 rounded-full bg-neon-cyan animate-pulse" />
          <span className="text-xs font-mono uppercase tracking-widest text-neon-cyan/80">
            {title}
          </span>
          <div className="flex-1 h-px bg-gradient-to-r from-neon-cyan/30 to-transparent" />
        </div>
      )}

      {/* Content */}
      <div className="p-4">{children}</div>

      {/* Scan line effect */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-neon-cyan/5 to-transparent h-[200%] animate-[scan_4s_linear_infinite] opacity-50" />
      </div>
    </div>
  )
}
