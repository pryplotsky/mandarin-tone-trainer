import { useMemo, useRef, useState } from 'react'
import type { CardResult, SessionStats, Tone, Word } from '../types'
import { useNativeAudio } from '../hooks/useNativeAudio'
import {
  MicPermissionError,
  MicUnavailableError,
  useRecorder,
} from '../hooks/useRecorder'
import { useCardShortcuts } from '../hooks/useCardShortcuts'
import { isPass, scoreRecording, type ScoreResult } from '../lib/scoring'
import { NoSpeechError } from '../lib/audio'
import { extractSyllableContours, type SyllableContour } from '../lib/pitch'
import { WordDisplay } from './WordDisplay'
import { ProgressBar } from './ProgressBar'
import { ResultBreakdown } from './ResultBreakdown'
import { KeyboardHints } from './KeyboardHints'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react'

type CardPhase = 'ready' | 'scoring' | 'pass' | 'fail'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function emptyToneRecord(): Record<Tone, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
}

export function SessionView({
  words,
  onFinish,
  onQuit,
}: {
  words: Word[]
  onFinish: (stats: SessionStats) => void
  onQuit: () => void
}) {
  const deck = useMemo(() => shuffle(words), [words])
  const { play, playing } = useNativeAudio()
  const recorder = useRecorder()

  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<CardResult[]>([])
  const [toneMisses, setToneMisses] = useState<Record<Tone, number>>(
    emptyToneRecord,
  )
  const [toneAttempts, setToneAttempts] = useState<Record<Tone, number>>(
    emptyToneRecord,
  )
  const [retries, setRetries] = useState(0)

  const [attempts, setAttempts] = useState(0)
  const [showMeaning, setShowMeaning] = useState(true)
  const [phase, setPhase] = useState<CardPhase>('ready')
  const [result, setResult] = useState<ScoreResult | null>(null)
  const [contours, setContours] = useState<(SyllableContour | null)[] | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const word = deck[index]

  function advance(next: CardResult) {
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    const nextResults = [...results, next]
    if (index + 1 >= deck.length) {
      finish(nextResults)
      return
    }
    setResults(nextResults)
    setIndex((i) => i + 1)
    setAttempts(0)
    setPhase('ready')
    setResult(null)
    setContours(null)
    setError(null)
  }

  function finish(allResults: CardResult[]) {
    const passed = allResults.filter((r) => r.outcome === 'passed').length
    const skipped = allResults.filter((r) => r.outcome === 'skipped').length
    onFinish({
      total: allResults.length,
      passed,
      skipped,
      accuracy: allResults.length ? passed / allResults.length : 0,
      retries,
      toneMisses,
      toneAttempts,
    })
  }

  async function handleRecord() {
    setError(null)
    try {
      await recorder.start()
    } catch (err) {
      setError(
        err instanceof MicPermissionError
          ? 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.'
          : err instanceof MicUnavailableError
            ? err.message
            : 'Couldn’t start recording on this device.',
      )
    }
  }

  async function handleStop() {
    const blob = await recorder.stop()
    setPhase('scoring')
    try {
      const { result: r, contours: scoredContours } = await scoreRecording(
        word,
        blob,
      )
      setResult(r)
      setToneAttempts((prev) => {
        const next = { ...prev }
        for (const s of r.syllables) next[s.expectedTone] += 1
        return next
      })
      if (isPass(r)) {
        setPhase('pass')
        advanceTimer.current = setTimeout(
          () => advance({ wordId: word.id, outcome: 'passed', attempts }),
          1100,
        )
      } else {
        setPhase('fail')
        setAttempts((a) => a + 1)
        setRetries((n) => n + 1)
        setToneMisses((prev) => {
          const next = { ...prev }
          for (const s of r.syllables) if (!s.toneCorrect) next[s.expectedTone] += 1
          return next
        })
        if (scoredContours) {
          setContours(scoredContours)
        } else {
          extractSyllableContours(blob, word.syllables.length)
            .then(setContours)
            .catch(() => setContours(null))
        }
      }
    } catch (err) {
      setPhase('ready')
      setError(
        err instanceof NoSpeechError
          ? 'No speech detected — get closer to the mic and try again.'
          : err instanceof TypeError
            ? 'Can’t reach the scoring server. Check your connection and retry.'
            : err instanceof Error
              ? err.message
              : 'Scoring failed. Check the connection and retry.',
      )
    }
  }

  function handleRetry() {
    setPhase('ready')
    setResult(null)
    setContours(null)
    setError(null)
  }

  function handleSkip() {
    advance({ wordId: word.id, outcome: 'skipped', attempts })
  }

  const recording = recorder.state === 'recording'
  const requesting = recorder.state === 'requesting'
  const busy = phase === 'scoring' || requesting

  useCardShortcuts({
    onRecordToggle: () => {
      if (recording) {
        void handleStop()
      } else if (!busy && phase !== 'pass') {
        if (phase === 'fail') handleRetry()
        void handleRecord()
      }
    },
    onHearNative: () => {
      if (!playing && !recording && !busy) void play(word)
    },
    onSkip: () => {
      if (phase === 'pass' || recording || busy) return
      handleSkip()
    },
  })

  const cardAnim =
    phase === 'pass'
      ? 'animate-success'
      : phase === 'fail'
        ? 'animate-fail'
        : 'animate-card-enter'

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onQuit}
          aria-label="End session"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <X className="size-5" />
        </button>
        <div className="flex-1">
          <ProgressBar current={index + 1} total={deck.length} />
        </div>
      </div>

      <Card
        key={`${word.id}-${index}`}
        className={`px-4 py-6 transition-shadow duration-300 ${cardAnim} ${
          recording ? 'recording-ring border-record/30' : ''
        }`}
      >
        <WordDisplay word={word} />

        <div className="mt-4 min-h-5 text-center">
          {showMeaning ? (
            <p className="text-sm font-medium text-ink-muted">
              {word.definition}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setShowMeaning(true)}
              className="inline-flex items-center gap-1 text-sm text-brand focus:outline-none focus-visible:underline"
            >
              <Eye className="size-3.5" />
              Show meaning
            </button>
          )}
        </div>

        {recording && (
          <div
            role="status"
            className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-record"
          >
            <span className="recording-dot inline-block size-2.5 rounded-full bg-record" />
            Listening…
          </div>
        )}

        {phase === 'scoring' && (
          <div
            role="status"
            className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-ink-muted"
          >
            <Loader2 className="size-4 animate-spin" />
            Scoring…
          </div>
        )}

        {phase === 'pass' && (
          <div className="animate-success mt-4 flex items-center justify-center gap-2 rounded-2xl bg-tone-3/10 px-4 py-3 text-tone-3">
            <CheckCircle2 className="size-5" />
            <div className="text-left">
              <p className="text-sm font-bold">Nice! {result?.overall}/100</p>
              <p className="text-xs opacity-80">Next card…</p>
            </div>
          </div>
        )}

        {phase === 'fail' && result && (
          <div className="mt-4 border-t border-border/60 pt-4">
            <ResultBreakdown result={result} contours={contours} />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-amber-50 px-3 py-2.5 text-center text-sm text-amber-800"
          >
            {error}
          </div>
        )}
      </Card>

      {/* Primary CTA: Record — secondary: Hear native */}
      <div className="flex flex-col gap-2">
        {phase === 'fail' ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={handleSkip}>
              Skip
            </Button>
            <Button variant="primary" size="lg" onClick={handleRetry}>
              <RotateCcw className="size-5" />
              Retry
            </Button>
          </div>
        ) : recording ? (
          <Button variant="danger" size="lg" onClick={handleStop}>
            <Square className="size-4 fill-current" />
            Stop &amp; score
          </Button>
        ) : (
          <Button
            variant="danger"
            size="lg"
            onClick={handleRecord}
            disabled={busy || phase === 'pass'}
          >
            {requesting ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Allow microphone…
              </>
            ) : phase === 'scoring' ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Scoring…
              </>
            ) : (
              <>
                <Mic className="size-5" />
                Record
              </>
            )}
          </Button>
        )}

        <Button
          variant="secondary"
          size="md"
          onClick={() => play(word)}
          disabled={playing || recording || busy}
          className="w-full"
        >
          <Volume2 className="size-4" />
          {playing ? 'Playing…' : 'Hear native'}
        </Button>

        {phase !== 'fail' && (
          <div className="flex items-center justify-between px-1 pt-1">
            <button
              type="button"
              onClick={() => setShowMeaning((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:underline"
            >
              {showMeaning ? (
                <>
                  <EyeOff className="size-3.5" />
                  Hide meaning
                </>
              ) : (
                <>
                  <Eye className="size-3.5" />
                  Show meaning
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={recording || busy}
              className="text-xs font-semibold text-ink-muted transition-colors hover:text-ink disabled:opacity-40 focus:outline-none focus-visible:underline"
            >
              Skip
            </button>
          </div>
        )}

        <KeyboardHints />
      </div>
    </section>
  )
}
