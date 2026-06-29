import type { SyllablePracticeAnalysis } from '../lib/localScoring'
import { analyzeTone } from '../lib/pitch'
import { TONE_BG, TONE_BG_SOFT, TONE_TEXT } from '../lib/tones'
import { PitchGraph } from './PitchGraph'
import { Lightbulb } from 'lucide-react'

export function PracticeVisualization({
  syllables,
}: {
  syllables: SyllablePracticeAnalysis[]
}) {
  return (
    <div className="w-full">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
        Your pitch vs. target
      </p>
      <ul className="flex flex-col gap-2">
        {syllables.map((s, i) => {
          const analysis = analyzeTone(s.expectedTone, s.contour)
          const hasPitch = s.contour.points.length >= 2
          const matches =
            s.detectedTone !== null && s.detectedTone === s.expectedTone

          return (
            <li
              key={i}
              className={`rounded-2xl border p-3 ${
                matches
                  ? 'border-tone-3/25 bg-tone-3/5'
                  : 'border-border/80 bg-surface-muted/50'
              }`}
            >
              <div className="mb-2 flex items-center gap-2">
                <span
                  className={`font-hanzi text-xl font-semibold ${TONE_TEXT[s.expectedTone]}`}
                >
                  {s.char}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONE_BG_SOFT[s.expectedTone]} ${TONE_TEXT[s.expectedTone]}`}
                >
                  {s.pinyin}
                </span>
                <span className="ml-auto text-[10px] font-semibold text-ink-muted">
                  Target: T{s.expectedTone}
                  {s.detectedTone != null && (
                    <span className={matches ? ' text-tone-3' : ''}>
                      {' · '}You: T{s.detectedTone}
                    </span>
                  )}
                </span>
              </div>

              {hasPitch ? (
                <div className="flex flex-col items-center gap-2">
                  <PitchGraph
                    tone={s.expectedTone}
                    contour={s.contour}
                    drift={analysis.drift}
                    width={280}
                  />
                  <div className="flex gap-4 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={`inline-block size-2 rounded-full ${TONE_BG[s.expectedTone]}`}
                      />
                      your pitch
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="inline-block h-0 w-4 border-t-2 border-dashed border-ink-muted" />
                      target
                    </span>
                  </div>
                  <p className="flex items-start gap-1.5 self-start text-xs text-ink-muted">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                    {analysis.tip}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">
                  Speak louder and closer to the mic for a clearer reading.
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
