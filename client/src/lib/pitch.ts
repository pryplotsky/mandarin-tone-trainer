import { PitchDetector } from 'pitchy'
import type { Tone } from '../types'

/** A pitch sample: time (s) + fundamental frequency (Hz). */
export interface ContourPoint {
  time: number
  hz: number
}

/** A per-syllable contour, normalized to x∈[0,1] and pitch in semitones. */
export interface SyllableContour {
  points: { x: number; semi: number }[]
}

const WINDOW = 2048
const HOP_S = 0.02 // 20 ms hop
const MIN_CLARITY = 0.85
const MIN_HZ = 70
const MAX_HZ = 500

type AudioCtor = typeof AudioContext

function getAudioContext(): AudioContext {
  const Ctor: AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: AudioCtor }).webkitAudioContext
  return new Ctor()
}

/** Decode a recording and mix it down to mono Float32 samples. */
async function decodeMono(
  blob: Blob,
): Promise<{ samples: Float32Array; sampleRate: number }> {
  const buf = await blob.arrayBuffer()
  const ctx = getAudioContext()
  let audio: AudioBuffer
  try {
    audio = await ctx.decodeAudioData(buf)
  } finally {
    void ctx.close()
  }
  const channels = audio.numberOfChannels
  const out = new Float32Array(audio.length)
  for (let c = 0; c < channels; c++) {
    const data = audio.getChannelData(c)
    for (let i = 0; i < audio.length; i++) out[i] += data[i] / channels
  }
  return { samples: out, sampleRate: audio.sampleRate }
}

/** Run pitchy over the samples, keeping confident voiced frames in vocal range. */
function extractContour(
  samples: Float32Array,
  sampleRate: number,
): ContourPoint[] {
  const detector = PitchDetector.forFloat32Array(WINDOW)
  const hop = Math.max(1, Math.floor(sampleRate * HOP_S))
  const points: ContourPoint[] = []
  for (let i = 0; i + WINDOW <= samples.length; i += hop) {
    const frame = samples.subarray(i, i + WINDOW)
    const [hz, clarity] = detector.findPitch(frame, sampleRate)
    if (clarity >= MIN_CLARITY && hz >= MIN_HZ && hz <= MAX_HZ) {
      points.push({ time: i / sampleRate, hz })
    }
  }
  return points
}

/**
 * Convert Hz to semitones relative to the speaker's own mean — tones are
 * relative, not absolute. Uses the geometric (log) mean as the 0 reference.
 */
function toSemitones(points: ContourPoint[]): { time: number; semi: number }[] {
  if (points.length === 0) return []
  const meanLog =
    points.reduce((s, p) => s + Math.log2(p.hz), 0) / points.length
  return points.map((p) => ({ time: p.time, semi: 12 * (Math.log2(p.hz) - meanLog) }))
}

/** Split the voiced contour into `n` equal-time syllable segments. */
function splitSyllables(
  pts: { time: number; semi: number }[],
  n: number,
): SyllableContour[] {
  const segments: SyllableContour[] = Array.from({ length: n }, () => ({
    points: [],
  }))
  if (pts.length === 0) return segments

  const tMin = pts[0].time
  const tMax = pts[pts.length - 1].time
  const span = tMax - tMin || 1

  for (const p of pts) {
    const norm = (p.time - tMin) / span // 0..1 across the whole utterance
    let idx = Math.floor(norm * n)
    if (idx >= n) idx = n - 1
    const x = norm * n - idx // 0..1 within the segment
    segments[idx].points.push({ x, semi: p.semi })
  }
  return segments
}

/**
 * Full pipeline: recording blob -> per-syllable normalized contours.
 * Returns null on decode failure (caller falls back to tips-only).
 */
export async function extractSyllableContours(
  blob: Blob,
  syllableCount: number,
): Promise<SyllableContour[] | null> {
  try {
    const { samples, sampleRate } = await decodeMono(blob)
    const contour = toSemitones(extractContour(samples, sampleRate))
    return splitSyllables(contour, syllableCount)
  } catch {
    return null
  }
}

/** Idealized target contours per tone (x∈[0,1], y in semitones, mean≈0). */
export const TARGET_SHAPES: Record<Tone, { x: number; y: number }[]> = {
  1: [
    { x: 0, y: 3 },
    { x: 1, y: 3 },
  ],
  2: [
    { x: 0, y: -4 },
    { x: 1, y: 4 },
  ],
  3: [
    { x: 0, y: -1 },
    { x: 0.45, y: -6 },
    { x: 1, y: 2 },
  ],
  4: [
    { x: 0, y: 5 },
    { x: 1, y: -5 },
  ],
  5: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ],
}

/** Linear-interpolate a target shape at position x∈[0,1]. */
export function interpShape(shape: { x: number; y: number }[], x: number): number {
  if (x <= shape[0].x) return shape[0].y
  if (x >= shape[shape.length - 1].x) return shape[shape.length - 1].y
  for (let i = 1; i < shape.length; i++) {
    if (x <= shape[i].x) {
      const a = shape[i - 1]
      const b = shape[i]
      const t = (x - a.x) / (b.x - a.x)
      return a.y + t * (b.y - a.y)
    }
  }
  return shape[shape.length - 1].y
}

const TONE_TIP: Record<Tone, string> = {
  1: 'Keep it high and flat — let it not drift down.',
  2: 'It should climb steadily — push the pitch up.',
  3: 'Dip to your lowest in the middle, then come back up.',
  4: 'Start high and drop fast.',
  5: 'Keep it short and light.',
}

const DRIFT_THRESHOLD = 2.5 // semitones of deviation from the target

export interface ToneAnalysis {
  tip: string
  /** Largest contiguous x-range [x0,x1] where the user drifts from target, or null. */
  drift: [number, number] | null
}

/**
 * Rule-based suggestion (§7): always returns the per-tone tip, plus the largest
 * region where the user's contour deviates from the (mean-aligned) target.
 */
export function analyzeTone(tone: Tone, seg: SyllableContour): ToneAnalysis {
  const tip = TONE_TIP[tone]
  const pts = seg.points
  if (pts.length < 3) return { tip, drift: null }

  const shape = TARGET_SHAPES[tone]
  const userMean = pts.reduce((s, p) => s + p.semi, 0) / pts.length
  const targetMean =
    pts.reduce((s, p) => s + interpShape(shape, p.x), 0) / pts.length

  // residual after aligning target mean to user mean
  const residuals = pts.map((p) => ({
    x: p.x,
    r: p.semi - (interpShape(shape, p.x) - targetMean + userMean),
  }))

  // largest contiguous run exceeding the threshold
  let best: [number, number] | null = null
  let runStart: number | null = null
  let bestLen = 0
  for (let i = 0; i < residuals.length; i++) {
    const over = Math.abs(residuals[i].r) > DRIFT_THRESHOLD
    if (over && runStart === null) runStart = residuals[i].x
    if ((!over || i === residuals.length - 1) && runStart !== null) {
      const end = residuals[i].x
      if (end - runStart >= bestLen) {
        bestLen = end - runStart
        best = [runStart, end]
      }
      runStart = null
    }
  }
  return { tip, drift: best }
}
