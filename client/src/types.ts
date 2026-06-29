/** Shared domain types — mirror of the generated data/words.json entries. */

export type Tone = 1 | 2 | 3 | 4 | 5 // 5 = neutral
export type WordLength = 1 | 2 | 3

export interface Syllable {
  char: string
  pinyin: string
  tone: Tone
}

export interface Word {
  id: string
  hanzi: string
  pinyinMarks: string
  pinyinNumbers: string
  syllables: Syllable[]
  length: WordLength
  categories: string[]
  definition: string
  audioUrl: string | null
}

/** Outcome recorded for a single card in a session. */
export type CardOutcome = 'passed' | 'skipped'

export interface CardResult {
  wordId: string
  outcome: CardOutcome
  attempts: number // number of "needs work" marks before passing/skipping
}

export interface SessionStats {
  total: number
  passed: number
  skipped: number
  accuracy: number // passed / total, 0..1
  retries: number // total "needs work" marks across the session
  /** Per-tone miss tally — driven by real per-syllable correctness (P3+). */
  toneMisses: Record<Tone, number>
  /** Per-tone exposure tally — how many syllables of each tone were scored.
   *  Pairs with toneMisses to compute a miss *rate* rather than a raw count. */
  toneAttempts: Record<Tone, number>
}

/** Lifetime progress persisted in localStorage across sessions. */
export interface ProgressStore {
  version: number
  sessions: number
  wordsPassed: number
  wordsSkipped: number
  /** Cumulative per-tone exposures and misses across all sessions. */
  toneAttempts: Record<Tone, number>
  toneMisses: Record<Tone, number>
  updatedAt: string // ISO timestamp of last session
}
