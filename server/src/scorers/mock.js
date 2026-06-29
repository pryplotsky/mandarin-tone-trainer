import { parseReference, delay } from './reference.js'

const OTHER_TONES = [1, 2, 3, 4]

/**
 * Legacy random mock — no longer used for scoring when `mocked: true`.
 * The browser runs pitch-based scoring instead (see client/src/lib/localScoring.ts).
 */
export class MockScorer {
  mocked = true

  async score({ referencePinyin, referenceHanzi }) {
    const expected = parseReference(referencePinyin, referenceHanzi)

    const syllables = expected.map(({ char, expectedTone }) => {
      const toneCorrect = Math.random() < 0.82
      let detectedTone = expectedTone
      if (!toneCorrect) {
        const opts = OTHER_TONES.filter((t) => t !== expectedTone)
        detectedTone = opts[Math.floor(Math.random() * opts.length)]
      }
      const segmentScore = toneCorrect
        ? 78 + Math.floor(Math.random() * 21) // 78..98
        : 40 + Math.floor(Math.random() * 26) // 40..65
      return { char, expectedTone, detectedTone, toneCorrect, segmentScore }
    })

    const overall = Math.round(
      syllables.reduce((sum, s) => sum + s.segmentScore, 0) / syllables.length,
    )

    await delay(550) // simulate network/processing latency
    return { overall, syllables, mocked: true }
  }
}
