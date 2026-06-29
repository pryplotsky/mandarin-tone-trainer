import type { ScoreResult } from '../lib/scoring'
import type { SyllableContour } from '../lib/pitch'
import { analyzeTone } from '../lib/pitch'
import { TONE_BG, TONE_BG_SOFT, TONE_NAME, TONE_TEXT } from '../lib/tones'
import { PitchGraph } from './PitchGraph'
import { Check, Lightbulb, X } from 'lucide-react'

export function ResultBreakdown({
  result,
  contours,
}: {
  result: ScoreResult
  contours: (SyllableContour | null)[] | null
}) {
  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          Breakdown
        </span>
        <span className="flex items-center gap-2 text-sm text-ink-muted">
          <span className="font-bold text-ink">{result.overall}</span>/100
          {result.mocked && (
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              {result.provider === 'local-pitch' ? 'local' : 'mock'}
            </span>
          )}
        </span>
      </div>

      <ul className="flex flex-col gap-2">
        {result.syllables.map((s, i) => {
          const contour = contours?.[i] ?? null
          const analysis = !s.toneCorrect
            ? analyzeTone(s.expectedTone, contour ?? { points: [] })
            : null
          return (
            <li
              key={i}
              className={`rounded-2xl border p-3 ${
                s.toneCorrect
                  ? 'border-tone-3/25 bg-tone-3/5'
                  : 'border-tone-1/20 bg-tone-1/5'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`font-hanzi text-2xl font-semibold ${TONE_TEXT[s.expectedTone]}`}
                >
                  {s.char}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  {s.toneCorrect ? (
                    <p className="flex items-center gap-1.5 font-medium text-tone-3">
                      <Check className="size-4 shrink-0" />
                      Tone {s.expectedTone} ({TONE_NAME[s.expectedTone]})
                    </p>
                  ) : (
                    <p className="text-ink">
                      <span className="mb-0.5 flex items-center gap-1 font-medium text-tone-1">
                        <X className="size-3.5" />
                        Expected Tone {s.expectedTone}
                      </span>
                      <span className="flex flex-wrap items-center gap-1 text-ink-muted">
                        <span
                          className={`inline-block size-2 rounded-full ${TONE_BG[s.expectedTone]}`}
                        />
                        {TONE_NAME[s.expectedTone]}
                        {s.detectedTone != null ? (
                          <>
                            {' → '}
                            <span
                              className={`inline-block size-2 rounded-full ${TONE_BG[s.detectedTone]}`}
                            />
                            Tone {s.detectedTone} ({TONE_NAME[s.detectedTone]})
                          </>
                        ) : (
                          ' — unclear'
                        )}
                      </span>
                    </p>
                  )}
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs font-bold ${TONE_BG_SOFT[s.expectedTone]} ${TONE_TEXT[s.expectedTone]}`}
                >
                  {s.segmentScore}
                </span>
              </div>

              {analysis && (
                <div className="mt-3 flex flex-col items-center gap-2 border-t border-border/50 pt-3">
                  <p className="flex items-start gap-1.5 self-start text-sm text-ink-muted">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" />
                    {analysis.tip}
                  </p>
                  {contour && contour.points.length >= 2 ? (
                    <>
                      <PitchGraph
                        tone={s.expectedTone}
                        contour={contour}
                        drift={analysis.drift}
                      />
                      <div className="flex gap-4 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <span className="inline-block h-0.5 w-4 bg-ink-muted" />
                          your pitch
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-ink-muted" />
                          target
                        </span>
                      </div>
                    </>
                  ) : (
                    <p className="self-start text-xs text-ink-muted">
                      Couldn’t read a clear pitch from this recording.
                    </p>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
