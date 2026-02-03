"use client"

import { useState, useEffect, useCallback, useRef } from "react"

// Web Speech API Type Declarations (Browser Native API)
interface SpeechRecognitionEvent extends Event {
  resultIndex: number
  results: SpeechRecognitionResultList
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string
  message: string
}

interface SpeechRecognitionResultList {
  length: number
  item(index: number): SpeechRecognitionResult
  [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
  isFinal: boolean
  length: number
  item(index: number): SpeechRecognitionAlternative
  [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionAlternative {
  transcript: string
  confidence: number
}

interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
}

interface UseVoiceRecognitionOptions {
  wakeWord?: string
  continuous?: boolean
  onWakeWordDetected?: () => void
  onTranscript?: (transcript: string, isFinal: boolean) => void
  onError?: (error: string) => void
  onPermissionDenied?: () => void
}

interface VoiceRecognitionReturn {
  isListening: boolean
  isWakeWordMode: boolean
  transcript: string
  startListening: () => Promise<boolean>
  stopListening: () => void
  startWakeWordMode: () => Promise<boolean>
  stopWakeWordMode: () => void
  isSupported: boolean
  permissionState: "prompt" | "granted" | "denied" | "unknown"
  requestPermission: () => Promise<boolean>
}

export function useVoiceRecognition({
  wakeWord = "jarvis",
  continuous = true,
  onWakeWordDetected,
  onTranscript,
  onError,
  onPermissionDenied,
}: UseVoiceRecognitionOptions = {}): VoiceRecognitionReturn {
  const [isListening, setIsListening] = useState(false)
  const [isWakeWordMode, setIsWakeWordMode] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [isSupported, setIsSupported] = useState(false)
  const [permissionState, setPermissionState] = useState<"prompt" | "granted" | "denied" | "unknown">("unknown")
  
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const isWakeWordModeRef = useRef(false)
  const restartTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const hasErrorRef = useRef(false)

  // Request microphone permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Stop the stream immediately - we just needed permission
      stream.getTracks().forEach(track => track.stop())
      setPermissionState("granted")
      hasErrorRef.current = false
      return true
    } catch {
      setPermissionState("denied")
      onPermissionDenied?.()
      return false
    }
  }, [onPermissionDenied])

  // Check permission state on mount
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.permissions) {
      navigator.permissions.query({ name: "microphone" as PermissionName }).then((result) => {
        setPermissionState(result.state as "prompt" | "granted" | "denied")
        result.onchange = () => {
          setPermissionState(result.state as "prompt" | "granted" | "denied")
        }
      }).catch(() => {
        // Permission query not supported
        setPermissionState("unknown")
      })
    }
  }, [])

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition
      if (SpeechRecognitionClass) {
        setIsSupported(true)
        const recognition = new SpeechRecognitionClass()
        recognition.continuous = continuous
        recognition.interimResults = true
        recognition.lang = "en-US"
        recognitionRef.current = recognition

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          let interimTranscript = ""
          let finalTranscript = ""

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i]
            if (result.isFinal) {
              finalTranscript += result[0].transcript
            } else {
              interimTranscript += result[0].transcript
            }
          }

          const currentTranscript = finalTranscript || interimTranscript
          
          // Check for wake word if in wake word mode
          if (isWakeWordModeRef.current) {
            const lowerTranscript = currentTranscript.toLowerCase()
            if (lowerTranscript.includes(wakeWord.toLowerCase())) {
              // Wake word detected!
              onWakeWordDetected?.()
              setTranscript("")
              return
            }
          } else {
            // Normal listening mode
            setTranscript(currentTranscript)
            onTranscript?.(currentTranscript, !!finalTranscript)
          }
        }

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          // Ignore no-speech and aborted errors during continuous listening
          if (event.error === "no-speech" || event.error === "aborted") {
            return
          }
          
          // Handle audio-capture error (microphone access issue)
          if (event.error === "audio-capture" || event.error === "not-allowed") {
            // Only report once to avoid spam
            if (!hasErrorRef.current) {
              hasErrorRef.current = true
              setPermissionState("denied")
              onPermissionDenied?.()
              isWakeWordModeRef.current = false
              setIsWakeWordMode(false)
              setIsListening(false)
            }
            return
          }
          
          onError?.(event.error)
        }

        recognition.onend = () => {
          // Only restart if in wake word mode and no errors occurred
          if (isWakeWordModeRef.current && recognitionRef.current && !hasErrorRef.current) {
            restartTimeoutRef.current = setTimeout(() => {
              try {
                recognitionRef.current?.start()
              } catch {
                // Ignore if already started
              }
            }, 100)
          } else {
            setIsListening(false)
          }
        }
      }
    }

    return () => {
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current)
      }
      recognitionRef.current?.stop()
    }
  }, [wakeWord, continuous, onWakeWordDetected, onTranscript, onError, onPermissionDenied])

  const startListening = useCallback(async (): Promise<boolean> => {
    if (recognitionRef.current && !isListening) {
      // Ensure we have permission first
      if (permissionState !== "granted") {
        const granted = await requestPermission()
        if (!granted) return false
      }
      
      hasErrorRef.current = false
      isWakeWordModeRef.current = false
      setIsWakeWordMode(false)
      setTranscript("")
      try {
        recognitionRef.current.start()
        setIsListening(true)
        return true
      } catch {
        // Already started
        return false
      }
    }
    return false
  }, [isListening, permissionState, requestPermission])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      isWakeWordModeRef.current = false
      setIsWakeWordMode(false)
      recognitionRef.current.stop()
      setIsListening(false)
    }
  }, [])

  const startWakeWordMode = useCallback(async (): Promise<boolean> => {
    if (recognitionRef.current) {
      // Ensure we have permission first
      if (permissionState !== "granted") {
        const granted = await requestPermission()
        if (!granted) return false
      }
      
      hasErrorRef.current = false
      isWakeWordModeRef.current = true
      setIsWakeWordMode(true)
      setTranscript("")
      try {
        recognitionRef.current.start()
        setIsListening(true)
        return true
      } catch {
        // Already started
        return false
      }
    }
    return false
  }, [permissionState, requestPermission])

  const stopWakeWordMode = useCallback(() => {
    if (recognitionRef.current) {
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current)
      }
      isWakeWordModeRef.current = false
      setIsWakeWordMode(false)
      recognitionRef.current.stop()
      setIsListening(false)
    }
  }, [])

  return {
    isListening,
    isWakeWordMode,
    transcript,
    startListening,
    stopListening,
    startWakeWordMode,
    stopWakeWordMode,
    isSupported,
    permissionState,
    requestPermission,
  }
}
