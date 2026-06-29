/**
 * Local DIY pitch-based scorer — stub. A future fully-offline scorer that
 * extracts F0 server-side and judges tones without any external API. Same
 * Scorer interface so it is interchangeable via SCORER_PROVIDER=local.
 */
export class LocalPitchScorer {
  mocked = false

  async score() {
    throw new Error('LocalPitchScorer not implemented yet')
  }
}
