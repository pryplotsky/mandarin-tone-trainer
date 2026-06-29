import type { Tone, Word } from '../types'
import type { ScoreResult, SyllableScore } from './scoring'
import {
  extractSyllableContours,
  interpShape,
  TARGET_SHAPES,
  type SyllableContour,
} from './pitch'

const ALL_TONES: Tone[] = [1, 2, 3, 4, 5]

/** Max mean-squared error (semitones²) to count a syllable as matching its target tone. */
const TONE_MATCH_THRESHOLD = 8

/** Minimum voiced pitch frames needed to classify a syllable. */
const MIN_PITCH_POINTS = 3

/** Mean-squared deviation from an idealized target contour (lower = better fit). */
function contourFitError(tone: Tone, seg: SyllableContour): number {
  const pts = seg.points
  if (pts.length < 2) return Infinity

  const shape = TARGET_SHAPES[tone]
  const userMean = pts.reduce((s, p) => s + p.semi, 0) / pts.length
  const targetMean =
    pts.reduce((s, p) => s + interpShape(shape, p.x), 0) / pts.length

  let sumSq = 0
  for (const p of pts) {
    const aligned = interpShape(shape, p.x) - targetMean + userMean
    const diff = p.semi - aligned
    sumSq += diff * diff
  }
  return sumSq / pts.length
}

/** Pick the tone whose ideal contour best matches the user's pitch shape. */
function classifyTone(seg: SyllableContour): {
  detected: Tone | null
  fitErrors: Record<Tone, number>
} {
  if (seg.points.length < MIN_PITCH_POINTS) {
    return {
      detected: null,
      fitErrors: { 1: Infinity, 2: Infinity, 3: Infinity, 4: Infinity, 5: Infinity },
    }
  }

  let detected: Tone = 1
  let bestErr = Infinity
  const fitErrors = {} as Record<Tone, number>

  for (const t of ALL_TONES) {
    const err = contourFitError(t, seg)
    fitErrors[t] = err
    if (err < bestErr) {
      bestErr = err
      detected = t
    }
  }

  return { detected, fitErrors }
}

/** Map contour fit error → 0..100 segment score. */
function fitErrorToScore(mse: number): number {
  if (!Number.isFinite(mse)) return 20
  return Math.round(Math.max(15, Math.min(98, 100 - mse * 5)))
}

/** Per-syllable pitch analysis for practice mode (no pass/fail). */
export interface SyllablePracticeAnalysis {
  char: string
  pinyin: string
  expectedTone: Tone
  detectedTone: Tone | null
  contour: SyllableContour
}

export async function analyzePracticeRecording(
  word: Word,
  recording: Blob,
): Promise<SyllablePracticeAnalysis[] | null> {
  const raw = await extractSyllableContours(recording, word.syllables.length)
  if (!raw) return null

  return word.syllables.map((syl, i) => {
    const contour = raw[i] ?? { points: [] }
    const { detected } = classifyTone(contour)
    return {
      char: syl.char,
      pinyin: syl.pinyin,
      expectedTone: syl.tone,
      detectedTone: detected,
      contour,
    }
  })
}

/**
 * Offline pitch-based scorer: extracts F0 with pitchy, compares each syllable's
 * contour against idealized tone shapes, and returns a ScoreResult.
 */
export async function localPitchScore(
  word: Word,
  recording: Blob,
): Promise<{ result: ScoreResult; contours: (SyllableContour | null)[] | null }> {
  const raw = await extractSyllableContours(recording, word.syllables.length)
  const contours = raw ?? word.syllables.map(() => ({ points: [] }))

  const syllables: SyllableScore[] = word.syllables.map((syl, i) => {
    const seg = contours[i] ?? { points: [] }
    const expectedTone = syl.tone
    const { detected, fitErrors } = classifyTone(seg)
    const expectedError = fitErrors[expectedTone]

    const toneCorrect =
      detected !== null &&
      detected === expectedTone &&
      expectedError <= TONE_MATCH_THRESHOLD

    // Continuous score from how well the contour fits the expected tone, with a
    // graded (not cliff) penalty: unreadable pitch is floored low, a genuinely
    // wrong tone is scaled down, a right-but-imperfect tone keeps its raw score.
    let segmentScore = fitErrorToScore(expectedError)
    if (detected === null) {
      segmentScore = Math.min(segmentScore, 40)
    } else if (detected !== expectedTone) {
      segmentScore = Math.round(segmentScore * 0.6)
    }

    return {
      char: syl.char,
      expectedTone,
      detectedTone: detected,
      toneCorrect,
      segmentScore,
    }
  })

  const overall = Math.round(
    syllables.reduce((sum, s) => sum + s.segmentScore, 0) / syllables.length,
  )

  return {
    result: {
      overall,
      syllables,
      mocked: true,
      provider: 'local-pitch',
    },
    contours,
  }
}
