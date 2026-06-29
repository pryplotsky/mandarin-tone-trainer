import { useEffect, useRef } from 'react'

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  )
}

/** R = record/stop, H = hear native, S = skip; optional ←/→ for word navigation. */
export function useCardShortcuts({
  onRecordToggle,
  onHearNative,
  onSkip,
  onPrevWord,
  onNextWord,
  enabled = true,
}: {
  onRecordToggle: () => void
  onHearNative: () => void
  onSkip?: () => void
  onPrevWord?: () => void
  onNextWord?: () => void
  enabled?: boolean
}) {
  const recordRef = useRef(onRecordToggle)
  const hearRef = useRef(onHearNative)
  const skipRef = useRef(onSkip)
  const prevRef = useRef(onPrevWord)
  const nextRef = useRef(onNextWord)
  recordRef.current = onRecordToggle
  hearRef.current = onHearNative
  skipRef.current = onSkip
  prevRef.current = onPrevWord
  nextRef.current = onNextWord

  useEffect(() => {
    if (!enabled) return

    function onKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return

      switch (e.key.toLowerCase()) {
        case 'r':
          e.preventDefault()
          recordRef.current()
          break
        case 'h':
          e.preventDefault()
          hearRef.current()
          break
        case 's':
          if (skipRef.current) {
            e.preventDefault()
            skipRef.current()
          }
          break
        case 'arrowleft':
          if (prevRef.current) {
            e.preventDefault()
            prevRef.current()
          }
          break
        case 'arrowright':
          if (nextRef.current) {
            e.preventDefault()
            nextRef.current()
          }
          break
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
