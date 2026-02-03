"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { JarvisOrb, type JarvisState } from "./jarvis-orb"
import { HudFrame } from "./hud-frame"
import { TranscriptDisplay, type TranscriptMessage } from "./transcript-display"
import { useVoiceRecognition } from "@/hooks/use-voice-recognition"
import { useTextToSpeech } from "@/hooks/use-text-to-speech"
import { Mic, MicOff, Volume2, VolumeX, Power } from "lucide-react"
import { cn } from "@/lib/utils"

export function JarvisAssistant() {
  const [jarvisState, setJarvisState] = useState<JarvisState>("idle")
  const [messages, setMessages] = useState<TranscriptMessage[]>([])
  const [isActivated, setIsActivated] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTranscript, setCurrentTranscript] = useState("")
  const [permissionError, setPermissionError] = useState(false)
  const processingRef = useRef(false)
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null)

  const { speak, stop: stopSpeaking, isSpeaking } = useTextToSpeech({
    onStart: () => setJarvisState("speaking"),
    onEnd: () => {
      setJarvisState("idle")
      // Resume wake word listening after speaking
      if (isActivated) {
        startWakeWordMode()
      }
    },
    onError: (error) => {
      console.error("TTS error:", error)
      setJarvisState("idle")
      if (isActivated) {
        startWakeWordMode()
      }
    },
  })

  const handleWakeWordDetected = useCallback(() => {
    if (processingRef.current) return
    stopWakeWordMode()
    setJarvisState("listening")
    setCurrentTranscript("")
    startListening()
  }, [])

  const processQuery = useCallback(
    async (query: string) => {
      if (!query.trim() || processingRef.current) return

      processingRef.current = true
      setJarvisState("thinking")

      // Add user message
      const userMessage: TranscriptMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: query,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMessage])

      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        })

        if (!response.ok) throw new Error("Failed to get response")

        const data = await response.json()
        const assistantMessage: TranscriptMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.text,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, assistantMessage])

        // Speak the response if not muted
        if (!isMuted) {
          await speak(data.text)
        } else {
          setJarvisState("idle")
          if (isActivated) {
            startWakeWordMode()
          }
        }
      } catch (error) {
        console.error("Error processing query:", error)
        const errorMessage: TranscriptMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "I apologize, but I encountered an error processing your request.",
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, errorMessage])
        setJarvisState("idle")
        if (isActivated) {
          startWakeWordMode()
        }
      } finally {
        processingRef.current = false
      }
    },
    [isMuted, speak, isActivated]
  )

  const handleTranscript = useCallback(
    (transcript: string, isFinal: boolean) => {
      setCurrentTranscript(transcript)

      // Clear any existing silence timer
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
      }

      if (isFinal && transcript.trim()) {
        // Process immediately on final transcript
        stopListening()
        setCurrentTranscript("")
        processQuery(transcript)
      } else if (transcript.trim()) {
        // Set a silence timer - if no new speech for 2 seconds, process what we have
        silenceTimerRef.current = setTimeout(() => {
          if (transcript.trim() && !processingRef.current) {
            stopListening()
            setCurrentTranscript("")
            processQuery(transcript)
          }
        }, 2000)
      }
    },
    [processQuery]
  )

  const {
    isListening,
    isWakeWordMode,
    startListening,
    stopListening,
    startWakeWordMode,
    stopWakeWordMode,
    isSupported,
    permissionState,
    requestPermission,
  } = useVoiceRecognition({
    wakeWord: "jarvis",
    onWakeWordDetected: handleWakeWordDetected,
    onTranscript: handleTranscript,
    onError: (error) => console.error("Voice recognition error:", error),
    onPermissionDenied: () => {
      setPermissionError(true)
      setIsActivated(false)
      setJarvisState("idle")
    },
  })

  // Update jarvis state based on speaking
  useEffect(() => {
    if (isSpeaking) {
      setJarvisState("speaking")
    }
  }, [isSpeaking])

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
      }
    }
  }, [])

  const toggleActivation = useCallback(async () => {
    if (isActivated) {
      // Deactivate
      stopWakeWordMode()
      stopListening()
      stopSpeaking()
      setJarvisState("idle")
      setIsActivated(false)
    } else {
      // Clear any previous permission error
      setPermissionError(false)
      
      // Activate - start wake word listening (will request permission if needed)
      const started = await startWakeWordMode()
      if (started) {
        setIsActivated(true)
      }
    }
  }, [isActivated, stopWakeWordMode, stopListening, stopSpeaking, startWakeWordMode])

  const toggleMute = useCallback(() => {
    if (!isMuted && isSpeaking) {
      stopSpeaking()
    }
    setIsMuted(!isMuted)
  }, [isMuted, isSpeaking, stopSpeaking])

  const manualListen = useCallback(async () => {
    if (isListening) {
      stopListening()
      setCurrentTranscript("")
      setJarvisState("idle")
    } else {
      stopWakeWordMode()
      setJarvisState("listening")
      setCurrentTranscript("")
      const started = await startListening()
      if (!started) {
        setJarvisState("idle")
      }
    }
  }, [isListening, stopListening, stopWakeWordMode, startListening])

  if (!isSupported) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <HudFrame title="System Error" className="max-w-md">
          <p className="text-destructive font-mono">
            Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.
          </p>
        </HudFrame>
      </div>
    )
  }

  if (permissionError || permissionState === "denied") {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <HudFrame title="Microphone Access Required" className="max-w-md">
          <div className="space-y-4">
            <p className="text-foreground font-mono text-sm">
              JARVIS requires microphone access for voice interaction. Please grant microphone permission in your browser settings.
            </p>
            <button
              onClick={async () => {
                setPermissionError(false)
                const granted = await requestPermission()
                if (granted) {
                  setPermissionError(false)
                }
              }}
              className="w-full py-2 px-4 rounded border-2 border-neon-cyan text-neon-cyan font-mono text-sm hover:bg-neon-cyan/20 transition-colors"
            >
              Request Permission
            </button>
          </div>
        </HudFrame>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-background overflow-hidden">
      {/* Background grid effect */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,200,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,200,255,0.03)_1px,transparent_1px)] bg-[size:50px_50px]" />

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 gap-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl md:text-5xl font-mono tracking-[0.3em] text-neon-cyan uppercase">
            JARVIS
          </h1>
          <p className="text-sm font-mono text-muted-foreground tracking-widest">
            Just A Rather Very Intelligent System
          </p>
        </div>

        {/* Main orb */}
        <div className="relative">
          <JarvisOrb state={jarvisState} />

          {/* Current transcript overlay */}
          {isListening && currentTranscript && (
            <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-80">
              <HudFrame className="text-center">
                <p className="font-mono text-sm text-neon-cyan animate-pulse">
                  {currentTranscript}
                </p>
              </HudFrame>
            </div>
          )}
        </div>

        {/* Wake word hint */}
        {isActivated && isWakeWordMode && (
          <div className="text-center animate-pulse">
            <p className="font-mono text-sm text-muted-foreground">
              Say &ldquo;JARVIS&rdquo; to activate
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-4">
          {/* Power button */}
          <button
            onClick={toggleActivation}
            className={cn(
              "p-4 rounded-full border-2 transition-all duration-300",
              "hover:scale-110 active:scale-95",
              isActivated
                ? "border-neon-cyan bg-neon-cyan/20 text-neon-cyan shadow-[0_0_20px_rgba(0,200,255,0.5)]"
                : "border-muted-foreground/30 text-muted-foreground hover:border-neon-cyan/50"
            )}
            aria-label={isActivated ? "Deactivate JARVIS" : "Activate JARVIS"}
          >
            <Power className="w-6 h-6" />
          </button>

          {/* Manual mic button */}
          <button
            onClick={manualListen}
            disabled={!isActivated || jarvisState === "thinking" || jarvisState === "speaking"}
            className={cn(
              "p-4 rounded-full border-2 transition-all duration-300",
              "hover:scale-110 active:scale-95",
              "disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100",
              isListening
                ? "border-neon-cyan bg-neon-cyan/20 text-neon-cyan shadow-[0_0_20px_rgba(0,200,255,0.5)] animate-pulse"
                : "border-muted-foreground/30 text-muted-foreground hover:border-neon-cyan/50"
            )}
            aria-label={isListening ? "Stop listening" : "Start listening"}
          >
            {isListening ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
          </button>

          {/* Mute button */}
          <button
            onClick={toggleMute}
            className={cn(
              "p-4 rounded-full border-2 transition-all duration-300",
              "hover:scale-110 active:scale-95",
              isMuted
                ? "border-destructive/50 text-destructive"
                : "border-muted-foreground/30 text-muted-foreground hover:border-neon-cyan/50"
            )}
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
          </button>
        </div>

        {/* Transcript display */}
        <div className="w-full max-w-2xl">
          <TranscriptDisplay messages={messages} />
        </div>
      </div>

      {/* Corner decorations */}
      <div className="absolute top-4 left-4 w-16 h-16 border-l-2 border-t-2 border-neon-cyan/30 rounded-tl-lg" />
      <div className="absolute top-4 right-4 w-16 h-16 border-r-2 border-t-2 border-neon-cyan/30 rounded-tr-lg" />
      <div className="absolute bottom-4 left-4 w-16 h-16 border-l-2 border-b-2 border-neon-cyan/30 rounded-bl-lg" />
      <div className="absolute bottom-4 right-4 w-16 h-16 border-r-2 border-b-2 border-neon-cyan/30 rounded-br-lg" />
    </div>
  )
}
