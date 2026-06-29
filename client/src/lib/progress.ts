import type { ProgressStore, SessionStats, Tone } from '../types'
import { ALL_TONES } from './tones'

const STORAGE_KEY = 'mtt:progress:v1'
const VERSION = 1

/** Minimum exposures before a tone's miss-rate is considered meaningful. */
export const WEAKEST_MIN_ATTEMPTS = 3

function emptyToneRecord(): Record<Tone, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
}

export function emptyProgress(): ProgressStore {
  return {
    version: VERSION,
    sessions: 0,
    wordsPassed: 0,
    wordsSkipped: 0,
    toneAttempts: emptyToneRecord(),
    toneMisses: emptyToneRecord(),
    updatedAt: new Date(0).toISOString(),
  }
}

/** Read the lifetime store; tolerant of missing/corrupt/older data. */
export function loadProgress(): ProgressStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw) as Partial<ProgressStore>
    if (!parsed || parsed.version !== VERSION) return emptyProgress()
    const base = emptyProgress()
    return {
      ...base,
      ...parsed,
      toneAttempts: { ...base.toneAttempts, ...parsed.toneAttempts },
      toneMisses: { ...base.toneMisses, ...parsed.toneMisses },
    }
  } catch {
    return emptyProgress()
  }
}

function saveProgress(store: ProgressStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Storage unavailable (private mode / quota) — fail silently; stats are non-critical.
  }
}

/** Fold a finished session into the lifetime store and persist it. */
export function recordSession(stats: SessionStats): ProgressStore {
  const prev = loadProgress()
  const next: ProgressStore = {
    version: VERSION,
    sessions: prev.sessions + 1,
    wordsPassed: prev.wordsPassed + stats.passed,
    wordsSkipped: prev.wordsSkipped + stats.skipped,
    toneAttempts: emptyToneRecord(),
    toneMisses: emptyToneRecord(),
    updatedAt: new Date().toISOString(),
  }
  for (const t of ALL_TONES) {
    next.toneAttempts[t] = prev.toneAttempts[t] + stats.toneAttempts[t]
    next.toneMisses[t] = prev.toneMisses[t] + stats.toneMisses[t]
  }
  saveProgress(next)
  return next
}

export function resetProgress(): ProgressStore {
  const fresh = emptyProgress()
  saveProgress(fresh)
  return fresh
}

export interface ToneWeakness {
  tone: Tone
  attempts: number
  misses: number
  rate: number // misses / attempts, 0..1
}

/**
 * Rank tones worst-first by miss rate, ignoring tones with too few exposures
 * to be reliable. Used for the lifetime "focus areas" panel.
 */
export function weakestTones(
  attempts: Record<Tone, number>,
  misses: Record<Tone, number>,
  minAttempts = WEAKEST_MIN_ATTEMPTS,
): ToneWeakness[] {
  return ALL_TONES.map((tone) => ({
    tone,
    attempts: attempts[tone],
    misses: misses[tone],
    rate: attempts[tone] > 0 ? misses[tone] / attempts[tone] : 0,
  }))
    .filter((t) => t.attempts >= minAttempts && t.misses > 0)
    .sort((a, b) => b.rate - a.rate || b.misses - a.misses)
}
