import { useCallback, useRef, useState } from 'react'

export type RecorderState = 'idle' | 'requesting' | 'recording'

export class MicPermissionError extends Error {
  constructor() {
    super('Microphone permission denied')
    this.name = 'MicPermissionError'
  }
}

/** No microphone present, or it's already in use by another app. */
export class MicUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MicUnavailableError'
  }
}

const MAX_MS = 6000 // safety auto-stop

function pickMimeType(): string | undefined {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return candidates.find((t) => MediaRecorder.isTypeSupported?.(t))
}

/**
 * Microphone capture via MediaRecorder. `start()` requests permission and
 * begins recording; `stop()` resolves with the captured audio Blob. Tracks
 * are released after every recording.
 */
export function useRecorder() {
  const [state, setState] = useState<RecorderState>('idle')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const stopResolveRef = useRef<((blob: Blob) => void) | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cleanupStream = useCallback(() => {
    recorderRef.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Recording is not supported in this browser')
    }
    setState('requesting')
    let stream: MediaStream
    try {
      // Disable the browser's voice-processing: AGC, noise suppression, and
      // echo cancellation all distort the raw F0 contour we measure for tones.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })
    } catch (err) {
      setState('idle')
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
          throw new MicPermissionError()
        }
        if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
          throw new MicUnavailableError('No microphone was found on this device.')
        }
        if (err.name === 'NotReadableError' || err.name === 'AbortError') {
          throw new MicUnavailableError(
            'Your microphone is busy — close other apps using it and try again.',
          )
        }
      }
      throw err
    }

    const mimeType = pickMimeType()
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    chunksRef.current = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data)
    }
    recorder.onstop = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      cleanupStream()
      const blob = new Blob(chunksRef.current, {
        type: recorder.mimeType || 'audio/webm',
      })
      setState('idle')
      stopResolveRef.current?.(blob)
      stopResolveRef.current = null
    }
    recorderRef.current = recorder
    recorder.start()
    setState('recording')
    timerRef.current = setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop()
    }, MAX_MS)
  }, [cleanupStream])

  const stop = useCallback((): Promise<Blob> => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current
      if (!recorder || recorder.state !== 'recording') {
        resolve(new Blob([], { type: 'audio/webm' }))
        return
      }
      stopResolveRef.current = resolve
      recorder.stop()
    })
  }, [])

  return { state, start, stop }
}
