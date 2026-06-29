import { useState, type ReactNode } from 'react'
import type { ProgressStore, SessionStats, Tone } from '../types'
import { ALL_TONES, TONE_BG, TONE_NAME } from '../lib/tones'
import { resetProgress, weakestTones, type ToneWeakness } from '../lib/progress'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import { PartyPopper, RotateCcw, Trophy } from 'lucide-react'

export function SessionSummary({
  stats,
  lifetime,
  onRestart,
}: {
  stats: SessionStats
  lifetime: ProgressStore
  onRestart: () => void
}) {
  const accuracyPct = Math.round(stats.accuracy * 100)
  const [progress, setProgress] = useState(lifetime)

  const sessionWeakest = ALL_TONES.map((tone) => ({
    tone,
    misses: stats.toneMisses[tone],
  }))
    .filter((t) => t.misses > 0)
    .sort((a, b) => b.misses - a.misses)
    .slice(0, 3)

  const lifetimeWeakest = weakestTones(
    progress.toneAttempts,
    progress.toneMisses,
  ).slice(0, 3)

  return (
    <section className="flex flex-col gap-4 animate-screen-enter">
      <header className="text-center">
        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand">
          <PartyPopper className="size-7" strokeWidth={2} />
        </div>
        <h2 className="text-xl font-bold text-ink">Session complete</h2>
        <p className="mt-1 text-sm text-ink-muted">Here’s how you did.</p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Passed" value={stats.passed} className="text-tone-3" />
        <Stat label="Skipped" value={stats.skipped} className="text-ink-muted" />
        <Stat label="Accuracy" value={`${accuracyPct}%`} className="text-brand" />
      </div>

      <Panel title="Weakest tones · this session" icon={Trophy}>
        {sessionWeakest.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No tone misses — clean session!
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessionWeakest.map(({ tone, misses }) => (
              <li key={tone} className="flex items-center gap-3">
                <ToneDot tone={tone} />
                <span className="text-sm font-medium text-ink">
                  Tone {tone} · {TONE_NAME[tone]}
                </span>
                <span className="ml-auto text-xs font-semibold text-ink-muted">
                  {misses} {misses === 1 ? 'miss' : 'misses'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Focus areas · ${progress.sessions} sessions`}>
        {lifetimeWeakest.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Keep practicing to reveal your weak tones.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lifetimeWeakest.map((w: ToneWeakness) => (
              <li key={w.tone} className="flex items-center gap-3">
                <ToneDot tone={w.tone} />
                <span className="text-sm font-medium text-ink">
                  Tone {w.tone} · {TONE_NAME[w.tone]}
                </span>
                <span className="ml-auto text-xs font-semibold text-ink-muted">
                  {Math.round(w.rate * 100)}% ({w.misses}/{w.attempts})
                </span>
              </li>
            ))}
          </ul>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border/60 pt-3 text-sm">
          <Mini label="Words passed" value={progress.wordsPassed} />
          <Mini label="Words skipped" value={progress.wordsSkipped} />
        </dl>
      </Panel>

      <Button variant="primary" size="lg" onClick={onRestart} className="w-full">
        <RotateCcw className="size-5" />
        New session
      </Button>
      <button
        type="button"
        onClick={() => {
          if (confirm('Reset all lifetime progress? This can’t be undone.')) {
            setProgress(resetProgress())
          }
        }}
        className="text-xs font-medium text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:underline"
      >
        Reset lifetime progress
      </button>
    </section>
  )
}

function ToneDot({ tone }: { tone: Tone }) {
  return (
    <span
      className={`inline-block size-3.5 rounded-full ${TONE_BG[tone]} shadow-soft`}
      aria-hidden
    />
  )
}

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon?: typeof Trophy
  children: ReactNode
}) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
        {Icon && <Icon className="size-3.5" />}
        {title}
      </h3>
      {children}
    </Card>
  )
}

function Stat({
  label,
  value,
  className,
}: {
  label: string
  value: string | number
  className: string
}) {
  return (
    <Card className="p-3 text-center">
      <div className={`text-2xl font-bold ${className}`}>{value}</div>
      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
        {label}
      </div>
    </Card>
  )
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-bold text-ink">{value}</dd>
    </div>
  )
}
