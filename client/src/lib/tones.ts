import type { Tone } from '../types'

/**
 * Tone color-coding — single source of truth, mirrors the CSS @theme tokens.
 * NOTE: class strings are written as LITERALS (not `text-tone-${t}`) so
 * Tailwind's source scanner detects and emits them.
 */
export const TONE_TEXT: Record<Tone, string> = {
  1: 'text-tone-1',
  2: 'text-tone-2',
  3: 'text-tone-3',
  4: 'text-tone-4',
  5: 'text-tone-5',
}

export const TONE_BG: Record<Tone, string> = {
  1: 'bg-tone-1',
  2: 'bg-tone-2',
  3: 'bg-tone-3',
  4: 'bg-tone-4',
  5: 'bg-tone-5',
}

export const TONE_NAME: Record<Tone, string> = {
  1: 'high level',
  2: 'rising',
  3: 'dipping',
  4: 'falling',
  5: 'neutral',
}

/** Raw hex values — for the canvas pitch-contour graph. Matches @theme tones. */
export const TONE_HEX: Record<Tone, string> = {
  1: '#d95a52',
  2: '#d4924a',
  3: '#2da871',
  4: '#5b8fd9',
  5: '#94a3b8',
}

/** Soft background tint per tone — pills & badges */
export const TONE_BG_SOFT: Record<Tone, string> = {
  1: 'bg-tone-1/12',
  2: 'bg-tone-2/12',
  3: 'bg-tone-3/12',
  4: 'bg-tone-4/12',
  5: 'bg-tone-5/12',
}

export const ALL_TONES: Tone[] = [1, 2, 3, 4, 5]
