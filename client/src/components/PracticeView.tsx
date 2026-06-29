import { useCallback, useMemo, useState } from 'react'
import type { Word } from '../types'
import { useNativeAudio } from '../hooks/useNativeAudio'
import {
  MicPermissionError,
  MicUnavailableError,
  useRecorder,
} from '../hooks/useRecorder'
import { useCardShortcuts } from '../hooks/useCardShortcuts'
import { analyzePracticeRecording } from '../lib/localScoring'
import type { SyllablePracticeAnalysis } from '../lib/localScoring'
import { WordDisplay } from './WordDisplay'
import { PracticeVisualization } from './PracticeVisualization'
import { KeyboardHints } from './KeyboardHints'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Square,
  Volume2,
} from 'lucide-react'

export function PracticeView({
  words,
  onQuit,
}: {
  words: Word[]
  onQuit: () => void
}) {
  const deck = useMemo(() => words, [words])
  const { play, playing } = useNativeAudio()
  const recorder = useRecorder()

  const [index, setIndex] = useState(0)
  const [showMeaning, setShowMeaning] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<SyllablePracticeAnalysis[] | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)

  const word = deck[index]
  const recording = recorder.state === 'recording'
  const requesting = recorder.state === 'requesting'
  const busy = analyzing || requesting

  const goPrev = useCallback(() => {
    if (index <= 0) return
    setIndex((i) => i - 1)
    setAnalysis(null)
    setError(null)
  }, [index])

  const goNext = useCallback(() => {
    if (index >= deck.length - 1) return
    setIndex((i) => i + 1)
    setAnalysis(null)
    setError(null)
  }, [index, deck.length])

  const handleHear = useCallback(() => {
    if (playing || recording || busy) return
    void play(word)
  }, [playing, recording, busy, play, word])

  const handleRecord = useCallback(async () => {
    setError(null)
    setAnalysis(null)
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
  }, [recorder])

  const handleStop = useCallback(async () => {
    const blob = await recorder.stop()
    setAnalyzing(true)
    setError(null)
    try {
      const result = await analyzePracticeRecording(word, blob)
      if (!result) {
        setError(
          'Couldn’t read pitch from that recording — speak louder and try again.',
        )
      } else {
        setAnalysis(result)
      }
    } catch {
      setError('Couldn’t analyze the recording. Try again.')
    } finally {
      setAnalyzing(false)
    }
  }, [recorder, word])

  const handleRecordToggle = useCallback(() => {
    if (recording) {
      void handleStop()
      return
    }
    if (busy) return
    void handleRecord()
  }, [recording, busy, handleStop, handleRecord])

  useCardShortcuts({
    onRecordToggle: handleRecordToggle,
    onHearNative: handleHear,
    onPrevWord: index > 0 ? goPrev : undefined,
    onNextWord: index < deck.length - 1 ? goNext : undefined,
  })

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onQuit} className="-ml-2">
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand">
          Practice · {index + 1}/{deck.length}
        </span>
      </div>

      <Card
        key={`${word.id}-${index}`}
        className={`animate-card-enter px-4 py-6 ${recording ? 'recording-ring border-record/30' : ''}`}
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

        {analyzing && (
          <div
            role="status"
            className="mt-4 flex items-center justify-center gap-2 text-sm text-ink-muted"
          >
            <Loader2 className="size-4 animate-spin" />
            Analyzing pitch…
          </div>
        )}

        {analysis && (
          <div className="mt-4 border-t border-border/60 pt-4">
            <PracticeVisualization syllables={analysis} />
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

      <div className="flex flex-col gap-2">
        {recording ? (
          <Button variant="danger" size="lg" onClick={handleStop}>
            <Square className="size-4 fill-current" />
            Stop
          </Button>
        ) : (
          <Button variant="danger" size="lg" onClick={handleRecord} disabled={busy}>
            {requesting ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Allow microphone…
              </>
            ) : analyzing ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Analyzing…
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
          onClick={handleHear}
          disabled={playing || recording || busy}
          className="w-full"
        >
          <Volume2 className="size-4" />
          {playing ? 'Playing…' : 'Hear native'}
        </Button>

        <div className="flex items-center justify-between gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={goPrev}
            disabled={index === 0 || recording || busy}
          >
            <ChevronLeft className="size-4" />
            Prev
          </Button>
          <button
            type="button"
            onClick={() => setShowMeaning((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink focus:outline-none focus-visible:underline"
          >
            {showMeaning ? (
              <>
                <EyeOff className="size-3.5" />
                Hide
              </>
            ) : (
              <>
                <Eye className="size-3.5" />
                Show
              </>
            )}
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={goNext}
            disabled={index >= deck.length - 1 || recording || busy}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <KeyboardHints practice />
      </div>
    </section>
  )
}
