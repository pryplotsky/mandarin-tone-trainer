/**
 * Shared helpers for scorer adapters.
 *
 * The Scorer interface (mirrors the build brief §6):
 *   score({ audioBase64, mime, referencePinyin, referenceHanzi }) -> ScoreResult
 *
 * ScoreResult:
 *   { overall: number,
 *     syllables: [{ char, expectedTone, detectedTone|null, toneCorrect, segmentScore }],
 *     mocked?: boolean }
 */

/**
 * Derive the expected per-syllable tones from the reference.
 * referencePinyin is the ASCII numeric form, e.g. "ping2guo3" / "nv3er2".
 */
export function parseReference(referencePinyin, referenceHanzi) {
  const chars = [...referenceHanzi]
  const segments = referencePinyin.match(/[a-zü]+\d?/gi) ?? []
  return chars.map((char, i) => {
    const seg = segments[i] ?? ''
    const m = seg.match(/(\d)$/)
    let tone = m ? Number(m[1]) : 5
    if (tone === 0 || tone > 5 || tone < 1) tone = 5
    return { char, expectedTone: tone }
  })
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
