import type { Word } from '../types'
import { TONE_BG_SOFT, TONE_TEXT } from '../lib/tones'

/**
 * Hero word display — hanzi is the focal point; pinyin sits in soft tone pills.
 */
export function WordDisplay({ word }: { word: Word }) {
  const charSize =
    word.syllables.length >= 3
      ? 'text-[3.25rem] leading-none sm:text-6xl'
      : 'text-6xl leading-none sm:text-7xl'

  return (
    <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-3">
      {word.syllables.map((s, i) => (
        <div key={i} className="flex flex-col items-center gap-2">
          <span
            className={`font-hanzi ${charSize} font-semibold tracking-tight ${TONE_TEXT[s.tone]}`}
          >
            {s.char}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium tracking-wide ${TONE_BG_SOFT[s.tone]} ${TONE_TEXT[s.tone]}`}
          >
            {s.pinyin}
          </span>
        </div>
      ))}
    </div>
  )
}
