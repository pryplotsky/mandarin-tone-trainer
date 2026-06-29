import express from 'express'
import cors from 'cors'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeScorer } from './scorers/index.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const WORDS_PATH = resolve(__dirname, '../../data/words.json')

// Pick the scoring provider once at startup (falls back to mock when unusable).
const { scorer, provider: activeProvider, mocked } = makeScorer()
console.log(`[scorer] provider=${activeProvider} mocked=${mocked}`)

const app = express()
// API_PORT (not PORT): some dev launchers inject PORT for the *frontend*, and
// Node's --env-file won't override an already-set var. A dedicated name avoids
// the backend accidentally binding the frontend's port.
const PORT = process.env.API_PORT || 3001

// The client posts audio blobs for scoring; allow a generous body limit.
app.use(cors())
app.use(express.json({ limit: '10mb' }))

/**
 * Health check — proves the proxy is up and reports which scoring provider
 * is configured (without ever leaking the key itself).
 */
app.get('/api/health', (_req, res) => {
  const provider = process.env.SCORER_PROVIDER || 'none'
  const hasKey = Boolean(
    process.env.SPEECHSUPER_APP_KEY && process.env.SPEECHSUPER_SECRET_KEY,
  )
  res.json({
    status: 'ok',
    provider,
    activeProvider,
    scoringConfigured: hasKey,
    scoringMocked: mocked,
    time: new Date().toISOString(),
  })
})

/**
 * Serve the generated word dataset. Read per-request so `npm run build:words`
 * is picked up without restarting the server.
 */
app.get('/api/words', async (_req, res) => {
  try {
    const raw = await readFile(WORDS_PATH, 'utf8')
    res.type('application/json').send(raw)
  } catch {
    res.status(503).json({
      error: 'Word dataset not built yet.',
      hint: 'Run `npm run build:words` from the repo root.',
    })
  }
})

/**
 * Score a recording. The browser sends base64 audio + the reference; the key
 * (when present) lives only here. Returns a ScoreResult (see scorers/).
 */
app.post('/api/score', async (req, res) => {
  const { audioBase64, mime, referencePinyin, referenceHanzi } = req.body ?? {}
  if (!referencePinyin || !referenceHanzi) {
    res.status(400).json({ error: 'referencePinyin and referenceHanzi are required' })
    return
  }
  try {
    const result = await scorer.score({
      audioBase64,
      mime,
      referencePinyin,
      referenceHanzi,
    })
    res.json(result)
  } catch (err) {
    console.error('[score] failed:', err)
    res.status(502).json({
      error: 'Scoring failed',
      detail: err instanceof Error ? err.message : String(err),
    })
  }
})

app.listen(PORT, () => {
  console.log(`[server] proxy listening on http://localhost:${PORT}`)
})
