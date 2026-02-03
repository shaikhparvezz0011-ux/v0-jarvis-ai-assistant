"use client"

import { cn } from "@/lib/utils"

export type JarvisState = "idle" | "listening" | "thinking" | "speaking"

interface JarvisOrbProps {
  state: JarvisState
  className?: string
}

export function JarvisOrb({ state, className }: JarvisOrbProps) {
  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {/* Outer glow effect */}
      <div
        className={cn(
          "absolute w-72 h-72 rounded-full blur-3xl transition-all duration-700",
          state === "idle" && "bg-neon-cyan/10",
          state === "listening" && "bg-neon-cyan/30 animate-pulse",
          state === "thinking" && "bg-neon-blue/30 animate-pulse",
          state === "speaking" && "bg-neon-cyan/40"
        )}
      />

      {/* Rotating outer ring */}
      <div
        className={cn(
          "absolute w-64 h-64 rounded-full border border-neon-cyan/30",
          state !== "idle" && "animate-spin",
          state === "thinking" ? "[animation-duration:2s]" : "[animation-duration:8s]"
        )}
      >
        {/* Ring markers */}
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute w-2 h-2 bg-neon-cyan/60 rounded-full"
            style={{
              top: "50%",
              left: "50%",
              transform: `rotate(${i * 45}deg) translateY(-128px) translate(-50%, -50%)`,
            }}
          />
        ))}
      </div>

      {/* Middle rotating ring - opposite direction */}
      <div
        className={cn(
          "absolute w-52 h-52 rounded-full border border-neon-cyan/20",
          state !== "idle" && "animate-spin [animation-direction:reverse]",
          state === "thinking" ? "[animation-duration:1.5s]" : "[animation-duration:6s]"
        )}
      >
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-4 bg-neon-cyan/40 rounded-full"
            style={{
              top: "50%",
              left: "50%",
              transform: `rotate(${i * 30}deg) translateY(-104px) translate(-50%, -50%)`,
            }}
          />
        ))}
      </div>

      {/* Inner ring with tick marks */}
      <div
        className={cn(
          "absolute w-40 h-40 rounded-full border-2 border-neon-cyan/40 transition-all duration-300",
          state === "listening" && "border-neon-cyan/70",
          state === "speaking" && "border-neon-cyan",
          state !== "idle" && "animate-spin [animation-duration:4s]"
        )}
      >
        {[...Array(24)].map((_, i) => (
          <div
            key={i}
            className={cn(
              "absolute w-0.5 rounded-full transition-all duration-200",
              i % 3 === 0 ? "h-3 bg-neon-cyan/70" : "h-2 bg-neon-cyan/40"
            )}
            style={{
              top: "50%",
              left: "50%",
              transform: `rotate(${i * 15}deg) translateY(-80px) translate(-50%, -50%)`,
            }}
          />
        ))}
      </div>

      {/* Core orb */}
      <div
        className={cn(
          "relative w-32 h-32 rounded-full transition-all duration-500",
          "bg-gradient-to-br from-neon-cyan/30 via-neon-blue/20 to-neon-cyan/30",
          "shadow-[0_0_60px_rgba(0,200,255,0.3),inset_0_0_30px_rgba(0,200,255,0.2)]",
          state === "listening" && "shadow-[0_0_80px_rgba(0,200,255,0.5),inset_0_0_40px_rgba(0,200,255,0.3)] scale-105",
          state === "thinking" && "shadow-[0_0_80px_rgba(100,150,255,0.5),inset_0_0_40px_rgba(100,150,255,0.3)]",
          state === "speaking" && "shadow-[0_0_100px_rgba(0,200,255,0.6),inset_0_0_50px_rgba(0,200,255,0.4)] scale-110"
        )}
      >
        {/* Inner core pattern */}
        <div className="absolute inset-4 rounded-full bg-gradient-to-br from-neon-cyan/10 to-transparent" />
        
        {/* Pulsing center */}
        <div
          className={cn(
            "absolute inset-8 rounded-full bg-neon-cyan/40 transition-all duration-300",
            state !== "idle" && "animate-pulse"
          )}
        />

        {/* Sound wave visualization for speaking state */}
        {state === "speaking" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="w-1 bg-neon-cyan rounded-full animate-pulse"
                  style={{
                    height: `${12 + Math.random() * 20}px`,
                    animationDelay: `${i * 0.1}s`,
                    animationDuration: "0.5s",
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Status indicator */}
      <div className="absolute -bottom-16 flex flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "w-2 h-2 rounded-full transition-all duration-300",
              state === "idle" && "bg-neon-cyan-dim",
              state === "listening" && "bg-neon-cyan animate-pulse",
              state === "thinking" && "bg-neon-blue animate-pulse",
              state === "speaking" && "bg-neon-cyan"
            )}
          />
          <span className="text-sm font-mono uppercase tracking-widest text-neon-cyan/80">
            {state === "idle" && "Ready"}
            {state === "listening" && "Listening..."}
            {state === "thinking" && "Processing..."}
            {state === "speaking" && "Speaking..."}
          </span>
        </div>
      </div>
    </div>
  )
}
