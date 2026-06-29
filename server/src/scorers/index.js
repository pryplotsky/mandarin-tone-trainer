import { MockScorer } from './mock.js'
import { SpeechSuperScorer } from './speechsuper.js'
import { SpeechaceScorer } from './speechace.js'

/** Reject empty values and .env.example placeholders like `your_*_here`. */
function isConfiguredSecret(value) {
  if (!value?.trim()) return false
  const v = value.trim().toLowerCase()
  if (v.startsWith('your_') || v.endsWith('_here')) return false
  return true
}

/**
 * Select the scoring provider from env. Falls back to the mock scorer whenever
 * the requested provider isn't usable (no key / not implemented), so the app
 * always has a working loop. Returns { scorer, provider, mocked }.
 */
export function makeScorer() {
  const provider = (process.env.SCORER_PROVIDER || 'mock').toLowerCase()

  if (provider === 'speechsuper') {
    const appKey = process.env.SPEECHSUPER_APP_KEY
    const secretKey = process.env.SPEECHSUPER_SECRET_KEY
    if (isConfiguredSecret(appKey) && isConfiguredSecret(secretKey)) {
      return {
        scorer: new SpeechSuperScorer({
          appKey,
          secretKey,
          baseUrl: process.env.SPEECHSUPER_BASE_URL,
        }),
        provider: 'speechsuper',
        mocked: false,
      }
    }
    console.warn(
      '[scorer] SCORER_PROVIDER=speechsuper but keys are missing or still placeholders — using mock.',
    )
    return { scorer: new MockScorer(), provider: 'speechsuper', mocked: true }
  }

  if (provider === 'speechace') {
    if (isConfiguredSecret(process.env.SPEECHACE_API_KEY)) {
      return {
        scorer: new SpeechaceScorer({ apiKey: process.env.SPEECHACE_API_KEY }),
        provider: 'speechace',
        mocked: false,
      }
    }
    console.warn('[scorer] speechace selected but no real key — using mock.')
    return { scorer: new MockScorer(), provider: 'speechace', mocked: true }
  }

  if (provider === 'local') {
    console.log('[scorer] pitch-based scoring runs in the browser (pitchy)')
    return { scorer: new MockScorer(), provider: 'local', mocked: true }
  }

  // Default: no API key — client scores from pitch in the browser.
  console.log('[scorer] no API key — client-side pitch scoring')
  return { scorer: new MockScorer(), provider: 'local', mocked: true }
}
