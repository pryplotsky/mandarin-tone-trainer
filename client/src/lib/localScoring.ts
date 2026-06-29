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

/**
 * Below this pitch variance (semitones²) the contour is essentially silence/noise
 * — far too little movement to be any tone — so it's treated as flat.
 */
const TINY_VARIANCE = 0.5

/**
 * A rising/falling/dipping (contour) tone is only chosen over a flat tone if it
 * explains the pitch movement clearly better — its fit error must be at most this
 * fraction of the flat-fit error (i.e. it accounts for ≳30% more of the variance).
 * This keeps gentle noise from reading as a slope while still catching real,
 * shallow Tone 3 dips that a hard variance gate used to misclassify as flat.
 */
const CONTOUR_GAIN = 0.72

/** Variance of the contour's pitch values (semitones²). */
function contourVariance(pts: { x: number; semi: number }[]): number {
  if (pts.length === 0) return 0
  const mean = pts.reduce((s, p) => s + p.semi, 0) / pts.length
  return pts.reduce((s, p) => s + (p.semi - mean) ** 2, 0) / pts.length
}

/**
 * Shape-fit error: residual after fitting the target contour to the user's with
 * a mean offset **and a non-negative scale**. Scaling makes the match amplitude-
 * independent (a gentle and an exaggerated rise both match tone 2), while the
 * non-negative constraint keeps direction meaningful (a fall can't match a rise).
 * This fixes tones 2/4 being misread as flat when produced with realistic, small
 * pitch excursions.
 */
function contourFitError(tone: Tone, seg: SyllableContour): number {
  const pts = seg.points
  if (pts.length < 2) return Infinity

  const shape = TARGET_SHAPES[tone]
  const userMean = pts.reduce((s, p) => s + p.semi, 0) / pts.length
  const targetMean =
    pts.reduce((s, p) => s + interpShape(shape, p.x), 0) / pts.length

  let num = 0
  let den = 0
  for (const p of pts) {
    const tc = interpShape(shape, p.x) - targetMean
    num += (p.semi - userMean) * tc
    den += tc * tc
  }
  // den ≈ 0 → flat target: scale is irrelevant, residual is the user's variance.
  const scale = den < 1e-6 ? 0 : Math.max(0, num / den)

  let sumSq = 0
  for (const p of pts) {
    const fit = userMean + scale * (interpShape(shape, p.x) - targetMean)
    sumSq += (p.semi - fit) ** 2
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

  const fitErrors = {} as Record<Tone, number>
  for (const t of ALL_TONES) fitErrors[t] = contourFitError(t, seg)

  // The better-fitting flat tone (1/5) is the baseline.
  const flatTone: Tone = fitErrors[5] < fitErrors[1] ? 5 : 1

  // Essentially no pitch movement → flat.
  if (contourVariance(seg.points) < TINY_VARIANCE) {
    return { detected: flatTone, fitErrors }
  }

  // Best contour (non-flat) tone candidate.
  let contourTone: Tone = 2
  let contourErr = Infinity
  for (const t of [2, 3, 4] as Tone[]) {
    if (fitErrors[t] < contourErr) {
      contourErr = fitErrors[t]
      contourTone = t
    }
  }

  // Only prefer the contour tone if it beats the flat fit by a clear margin;
  // comparing against the flat baseline (not raw variance) makes this robust to
  // how loud/expressive the speaker is.
  const detected =
    contourErr <= fitErrors[flatTone] * CONTOUR_GAIN ? contourTone : flatTone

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
