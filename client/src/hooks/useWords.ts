import { useCallback, useEffect, useState } from 'react'
import type { Word } from '../types'

interface State {
  words: Word[]
  loading: boolean
  error: string | null
  reload: () => void
}

/** Loads the word dataset from the backend proxy, with a manual reload. */
export function useWords(): State {
  const [data, setData] = useState<{ words: Word[]; error: string | null }>({
    words: [],
    error: null,
  })
  const [loading, setLoading] = useState(true)
  const [nonce, setNonce] = useState(0)

  const reload = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetch('/words.json')
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => null)
          throw new Error(body?.hint ?? `Couldn’t load words (HTTP ${r.status})`)
        }
        return r.json() as Promise<Word[]>
      })
      .then((words) => {
        if (alive) setData({ words, error: null })
      })
      .catch((e: unknown) => {
        if (alive)
          setData({
            words: [],
            error:
              e instanceof TypeError
                ? 'Couldn’t load the word list. Try reloading the page.'
                : e instanceof Error
                  ? e.message
                  : 'Failed to load words.',
          })
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [nonce])

  return { ...data, loading, reload }
}
