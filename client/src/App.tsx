import { useState } from 'react'
import type { ProgressStore, SessionStats, Word, WordLength } from './types'
import { useWords } from './hooks/useWords'
import { recordSession } from './lib/progress'
import { CategorySelect } from './components/CategorySelect'
import { LengthFilter } from './components/LengthFilter'
import { SessionView } from './components/SessionView'
import { PracticeView } from './components/PracticeView'
import { SessionSummary } from './components/SessionSummary'
import { ScreenTransition } from './components/ScreenTransition'
import { Button } from './components/ui/Button'
import { Languages } from 'lucide-react'

type Screen =
  | { name: 'category' }
  | { name: 'length'; category: string }
  | { name: 'session'; words: Word[] }
  | { name: 'practice'; words: Word[] }
  | { name: 'summary'; stats: SessionStats; lifetime: ProgressStore }

function screenKey(screen: Screen): string {
  if (screen.name === 'length') return `length-${screen.category}`
  if (screen.name === 'session' || screen.name === 'practice')
    return `${screen.name}-${screen.words.length}`
  if (screen.name === 'summary') return 'summary'
  return screen.name
}

export default function App() {
  const { words, loading, error, reload } = useWords()
  const [screen, setScreen] = useState<Screen>({ name: 'category' })

  function startDeck(
    category: string,
    length: WordLength,
    mode: 'session' | 'practice',
  ) {
    const deck = words.filter(
      (w) => w.categories.includes(category) && w.length === length,
    )
    if (deck.length === 0) {
      setScreen({ name: 'category' })
      return
    }
    if (mode === 'session') {
      setScreen({ name: 'session', words: deck })
    } else {
      setScreen({ name: 'practice', words: deck })
    }
  }

  return (
    <div className="safe-area mx-auto flex min-h-full max-w-md flex-col px-4 pt-6">
      <header className="mb-2 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-brand text-white shadow-soft">
          <Languages className="size-5" strokeWidth={2.25} aria-hidden />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-ink">
            Tone Trainer
          </h1>
          <p className="text-xs text-ink-muted">Mandarin pronunciation</p>
        </div>
      </header>

      {loading && (
        <p className="py-8 text-center text-sm text-ink-muted" role="status">
          Loading words…
        </p>
      )}

      {error && (
        <div className="rounded-2xl border border-tone-1/20 bg-tone-1/5 p-4 text-sm text-tone-1">
          <p>Couldn’t load the word list: {error}</p>
          <Button variant="danger" size="sm" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && (
        <ScreenTransition screenKey={screenKey(screen)}>
          {screen.name === 'category' && (
            <CategorySelect
              words={words}
              onSelect={(category) => setScreen({ name: 'length', category })}
            />
          )}

          {screen.name === 'length' && (
            <LengthFilter
              words={words}
              category={screen.category}
              onBack={() => setScreen({ name: 'category' })}
              onSelect={(length, mode) =>
                startDeck(screen.category, length, mode)
              }
            />
          )}

          {screen.name === 'session' && (
            <SessionView
              words={screen.words}
              onQuit={() => setScreen({ name: 'category' })}
              onFinish={(stats) =>
                setScreen({
                  name: 'summary',
                  stats,
                  lifetime: recordSession(stats),
                })
              }
            />
          )}

          {screen.name === 'practice' && (
            <PracticeView
              words={screen.words}
              onQuit={() => setScreen({ name: 'category' })}
            />
          )}

          {screen.name === 'summary' && (
            <SessionSummary
              stats={screen.stats}
              lifetime={screen.lifetime}
              onRestart={() => setScreen({ name: 'category' })}
            />
          )}
        </ScreenTransition>
      )}
    </div>
  )
}
