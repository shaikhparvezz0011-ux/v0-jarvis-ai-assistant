"use client"

import { useState, useCallback, useRef } from "react"

interface UseTextToSpeechOptions {
  onStart?: () => void
  onEnd?: () => void
  onError?: (error: string) => void
}

interface UseTextToSpeechReturn {
  speak: (text: string) => Promise<void>
  stop: () => void
  isSpeaking: boolean
}

export function useTextToSpeech({
  onStart,
  onEnd,
  onError,
}: UseTextToSpeechOptions = {}): UseTextToSpeechReturn {
  const [isSpeaking, setIsSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const speak = useCallback(
    async (text: string) => {
      if (!text.trim()) return

      // Stop any current speech
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ""
      }

      // Cancel any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      abortControllerRef.current = new AbortController()
      setIsSpeaking(true)
      onStart?.()

      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ text }),
          signal: abortControllerRef.current.signal,
        })

        if (!response.ok) {
          throw new Error("TTS request failed")
        }

        const audioBlob = await response.blob()
        const audioUrl = URL.createObjectURL(audioBlob)

        const audio = new Audio(audioUrl)
        audioRef.current = audio

        audio.onended = () => {
          setIsSpeaking(false)
          onEnd?.()
          URL.revokeObjectURL(audioUrl)
        }

        audio.onerror = () => {
          setIsSpeaking(false)
          onError?.("Audio playback failed")
          URL.revokeObjectURL(audioUrl)
        }

        await audio.play()
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          // Request was cancelled, ignore
          return
        }
        setIsSpeaking(false)
        onError?.(error instanceof Error ? error.message : "TTS failed")
      }
    },
    [onStart, onEnd, onError]
  )

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ""
    }
    setIsSpeaking(false)
    onEnd?.()
  }, [onEnd])

  return {
    speak,
    stop,
    isSpeaking,
  }
}
