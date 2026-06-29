import { useCallback, useState } from 'react'
import type { Word } from '../types'

/** Try a pre-generated clip; resolves true on success, false on any failure. */
function tryClip(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(url)
    audio.onended = () => resolve(true)
    audio.onerror = () => resolve(false)
    audio.play().catch(() => resolve(false))
  })
}

/** Speak hanzi via the browser's zh-CN voice (fallback when no clip exists). */
function speakSynth(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve()
      return
    }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'zh-CN'
    utter.rate = 0.85
    const zh = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('zh'))
    if (zh) utter.voice = zh
    utter.onend = () => resolve()
    utter.onerror = () => resolve()
    window.speechSynthesis.speak(utter)
  })
}

/**
 * Plays the native reference for a word: pre-generated clip if available,
 * otherwise browser speechSynthesis. Exposes a `playing` flag for UI state.
 */
export function useNativeAudio() {
  const [playing, setPlaying] = useState(false)

  const play = useCallback(async (word: Word) => {
    setPlaying(true)
    try {
      if (word.audioUrl && (await tryClip(word.audioUrl))) return
      await speakSynth(word.hanzi)
    } finally {
      setPlaying(false)
    }
  }, [])

  return { play, playing }
}
