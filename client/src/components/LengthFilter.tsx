import { useState } from 'react'
import type { Word, WordLength } from '../types'
import { categoryMeta } from '../lib/categories'
import { ArrowLeft, ChevronRight, Dumbbell, Target } from 'lucide-react'
import { Button } from './ui/Button'

const LENGTHS: { value: WordLength; label: string; sub: string }[] = [
  { value: 1, label: '1 character', sub: 'Easiest' },
  { value: 2, label: '2 characters', sub: 'Medium' },
  { value: 3, label: '3 characters', sub: 'Harder' },
]

type Mode = 'session' | 'practice'

export function LengthFilter({
  words,
  category,
  onSelect,
  onBack,
}: {
  words: Word[]
  category: string
  onSelect: (length: WordLength, mode: Mode) => void
  onBack: () => void
}) {
  const [mode, setMode] = useState<Mode>('session')
  const meta = categoryMeta(category)
  const Icon = meta.icon
  const inCategory = words.filter((w) => w.categories.includes(category))
  const countFor = (len: WordLength) =>
    inCategory.filter((w) => w.length === len).length

  return (
    <section>
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="-ml-2 mb-2 text-ink-muted"
      >
        <ArrowLeft className="size-4" />
        Categories
      </Button>

      <div className="mb-4 flex items-center gap-3">
        <span
          className={`flex size-11 items-center justify-center rounded-2xl ${meta.iconBg} ${meta.iconColor}`}
        >
          <Icon className="size-5" strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">
            {meta.label}
          </h2>
          <p className="text-sm text-ink-muted">Choose word length</p>
        </div>
      </div>

      {/* iOS-style segmented control — clear mode without changing flow */}
      <div
        className="relative mb-4 flex rounded-2xl bg-surface-muted p-1 shadow-inner"
        role="tablist"
        aria-label="Mode"
      >
        <div
          className={`absolute inset-y-1 w-[calc(50%-4px)] rounded-xl bg-surface shadow-soft transition-all duration-300 ease-out ${
            mode === 'practice' ? 'translate-x-[calc(100%+4px)]' : 'translate-x-1'
          }`}
          aria-hidden
        />
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'session'}
          onClick={() => setMode('session')}
          className={`relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
            mode === 'session' ? 'text-ink' : 'text-ink-muted'
          }`}
        >
          <Target className="size-4" />
          Session
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'practice'}
          onClick={() => setMode('practice')}
          className={`relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
            mode === 'practice' ? 'text-ink' : 'text-ink-muted'
          }`}
        >
          <Dumbbell className="size-4" />
          Practice
        </button>
      </div>

      {mode === 'practice' && (
        <p className="mb-4 rounded-2xl bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-dark">
          Free practice — record as many times as you like and see your pitch
          contour. No scoring.
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {LENGTHS.map(({ value, label, sub }) => {
          const count = countFor(value)
          const disabled = count === 0
          return (
            <li key={value}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(value, mode)}
                className="group flex w-full items-center justify-between rounded-2xl border border-border/80 bg-surface px-4 py-3.5 text-left shadow-soft transition-all duration-200 enabled:hover:border-brand/25 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    {label}
                  </span>
                  <span className="text-xs text-ink-muted">{sub}</span>
                </span>
                <span className="flex items-center gap-2 text-sm text-ink-muted">
                  {count} {count === 1 ? 'word' : 'words'}
                  <ChevronRight className="size-4 opacity-40 transition-transform group-enabled:group-hover:translate-x-0.5" />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
