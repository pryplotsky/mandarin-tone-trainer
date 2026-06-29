import crypto from 'node:crypto'
import { parseReference } from './reference.js'

/**
 * SpeechSuper Mandarin word/sentence assessment adapter.
 *
 * ⚠️ STRUCTURAL but UNTESTED: the auth signing + request envelope follow
 * SpeechSuper's documented recipe, but the exact response field mapping must
 * be confirmed against a real response once credentials are available. Until
 * then `SCORER_PROVIDER=speechsuper` without keys falls back to the mock.
 *
 * coreType "word.eval.cn" scores a single Mandarin word with tone evaluation.
 */
export class SpeechSuperScorer {
  mocked = false

  constructor({ appKey, secretKey, baseUrl }) {
    this.appKey = appKey
    this.secretKey = secretKey
    this.baseUrl = baseUrl || 'https://api.speechsuper.com'
    this.coreType = 'word.eval.cn'
  }

  #sig(parts) {
    return crypto.createHash('sha1').update(parts.join('')).digest('hex')
  }

  async score({ audioBase64, referencePinyin, referenceHanzi }) {
    if (!audioBase64) throw new Error('SpeechSuper: missing audio')
    const timestamp = String(Math.floor(Date.now() / 1000))
    const userId = 'mtt-user'

    const connectSig = this.#sig([this.appKey, timestamp, this.secretKey])
    const startSig = this.#sig([this.appKey, timestamp, userId, this.secretKey])

    const params = {
      connect: {
        cmd: 'connect',
        param: {
          sdk: { version: 16777472, source: 9, protocol: 2 },
          app: { applicationId: this.appKey, sig: connectSig, alg: 'sha1', timestamp },
        },
      },
      start: {
        cmd: 'start',
        param: {
          app: { applicationId: this.appKey, sig: startSig, alg: 'sha1', timestamp, userId },
          audio: { audioType: 'wav', sampleRate: 16000, channel: 1, sampleBytes: 2 },
          request: { coreType: this.coreType, refText: referenceHanzi, tokenId: 'tokenId' },
        },
      },
    }

    const form = new FormData()
    form.append('text', JSON.stringify(params))
    const bytes = Buffer.from(audioBase64, 'base64')
    form.append(
      'audio',
      new Blob([bytes], { type: 'audio/wav' }),
      'audio.wav',
    )

    const res = await fetch(`${this.baseUrl}/${this.coreType}`, {
      method: 'POST',
      headers: { 'Request-Index': '0' },
      body: form,
    })
    if (!res.ok) {
      throw new Error(`SpeechSuper HTTP ${res.status}: ${await res.text()}`)
    }
    const json = await res.json()
    return this.#mapResult(json, referencePinyin, referenceHanzi)
  }

  /**
   * Map SpeechSuper's response onto our ScoreResult.
   * NOTE: field paths below are best-effort and must be verified against a real
   * payload. We fall back to expected tones from the reference where the API
   * does not give a clear detected tone.
   */
  #mapResult(json, referencePinyin, referenceHanzi) {
    // SpeechSuper returns errId/errMsg on auth/config failures — don't silently
    // map those to 0/100 or the UI looks like "your tones are always wrong".
    const errId = json.errId ?? json.errorId
    const errMsg = json.errMsg ?? json.error ?? json.message
    if (errId != null && Number(errId) !== 0) {
      throw new Error(`SpeechSuper error ${errId}: ${errMsg ?? 'unknown'}`)
    }
    if (json.error && !json.result) {
      throw new Error(`SpeechSuper: ${json.error}`)
    }

    const result = json.result ?? json
    const expected = parseReference(referencePinyin, referenceHanzi)
    const words = result.words ?? result.details ?? []

    const syllables = expected.map(({ char, expectedTone }, i) => {
      const w = words[i] ?? {}
      const segmentScore =
        typeof w.scores?.overall === 'number'
          ? Math.round(w.scores.overall)
          : typeof w.overall === 'number'
            ? Math.round(w.overall)
            : 0
      // SpeechSuper exposes tone info per word/char; exact key TBD.
      const detectedTone = w.tone ?? w.tones?.user ?? null
      const toneCorrect =
        detectedTone == null ? segmentScore >= 70 : detectedTone === expectedTone
      return { char, expectedTone, detectedTone, toneCorrect, segmentScore }
    })

    const overall =
      typeof result.overall === 'number'
        ? Math.round(result.overall)
        : Math.round(
            syllables.reduce((s, x) => s + x.segmentScore, 0) /
              Math.max(syllables.length, 1),
          )

    return { overall, syllables, mocked: false }
  }
}
