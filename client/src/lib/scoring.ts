import type { Tone, Word } from '../types'
import type { SyllableContour } from './pitch'
import { toWav16kMono } from './audio'
import { localPitchScore } from './localScoring'

/** ---- Pass/fail configuration (tune here) ---- */
export const PASS_THRESHOLD = 70 // overall score 0..100
export const REQUIRE_ALL_TONES = true // every syllable's tone must be correct

export interface SyllableScore {
  char: string
  expectedTone: Tone
  detectedTone: Tone | null
  toneCorrect: boolean
  segmentScore: number // 0..100
}

export interface ScoreResult {
  overall: number // 0..100
  syllables: SyllableScore[]
  /** True when scored offline (no SpeechSuper / Speechace key). */
  mocked?: boolean
  /** Which offline/online provider produced this result. */
  provider?: 'local-pitch' | 'speechsuper' | 'speechace' | 'mock'
}

export interface ScoreOutcome {
  result: ScoreResult
  /** Pre-computed pitch contours (local scorer only; avoids re-analysis on fail). */
  contours: (SyllableContour | null)[] | null
}

/** The §6 rule: overall >= threshold AND (optionally) all tones correct. */
export function isPass(result: ScoreResult): boolean {
  if (result.overall < PASS_THRESHOLD) return false
  if (REQUIRE_ALL_TONES && result.syllables.some((s) => !s.toneCorrect))
    return false
  return true
}

/**
 * Score a recording entirely in the browser via pitch analysis (pitchy).
 * The deployed app is fully static — there is no backend, so all scoring is local.
 */
export async function scoreRecording(
  word: Word,
  recording: Blob,
): Promise<ScoreOutcome> {
  // Validate the clip has decodable speech before analyzing.
  await toWav16kMono(recording)
  return localPitchScore(word, recording)
}
