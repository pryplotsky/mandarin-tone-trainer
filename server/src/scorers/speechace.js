/**
 * Speechace adapter — stub. Implements the same Scorer interface so it can be
 * swapped in later via SCORER_PROVIDER=speechace.
 */
export class SpeechaceScorer {
  mocked = false

  constructor({ apiKey }) {
    this.apiKey = apiKey
  }

  async score() {
    throw new Error('SpeechaceScorer not implemented yet')
  }
}
