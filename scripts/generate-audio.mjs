/**
 * Optional build step: pre-generate one native-voice MP3 per word using
 * Azure Neural TTS, cached under client/public/audio/<id>.mp3.
 *
 * Requires AZURE_TTS_KEY (+ AZURE_TTS_REGION) in the environment. If the key
 * is missing this exits cleanly with a 0 status — the app then falls back to
 * the browser's speechSynthesis (zh-CN) at runtime, so the app still works.
 *
 * Run with:  npm run build:audio
 * After generating, it re-runs the word build so audioUrl reflects new clips.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildWords } from './build-words.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const WORDS = join(ROOT, 'data', 'words.json')
const AUDIO_DIR = join(ROOT, 'client', 'public', 'audio')

const KEY = process.env.AZURE_TTS_KEY
const REGION = process.env.AZURE_TTS_REGION || 'westeurope'
const VOICE = process.env.AZURE_TTS_VOICE || 'zh-CN-XiaoxiaoNeural'

if (!KEY) {
  console.warn(
    '[generate-audio] AZURE_TTS_KEY not set — skipping clip generation.\n' +
      '  The app will fall back to browser speechSynthesis (zh-CN) at runtime.',
  )
  process.exit(0)
}

if (!existsSync(WORDS)) {
  console.error('[generate-audio] data/words.json not found — run `npm run build:words` first.')
  process.exit(1)
}

function ssml(text) {
  return (
    `<speak version="1.0" xml:lang="zh-CN">` +
    `<voice name="${VOICE}"><prosody rate="-10%">${text}</prosody></voice>` +
    `</speak>`
  )
}

async function synth(text) {
  const res = await fetch(
    `https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': KEY,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'mandarin-tone-trainer',
      },
      body: ssml(text),
    },
  )
  if (!res.ok) {
    throw new Error(`Azure TTS ${res.status}: ${await res.text()}`)
  }
  return Buffer.from(await res.arrayBuffer())
}

const words = JSON.parse(readFileSync(WORDS, 'utf8'))
mkdirSync(AUDIO_DIR, { recursive: true })

let made = 0
let skipped = 0
for (const w of words) {
  const out = join(AUDIO_DIR, `${w.id}.mp3`)
  if (existsSync(out)) {
    skipped++
    continue
  }
  try {
    const buf = await synth(w.hanzi)
    writeFileSync(out, buf)
    made++
    console.log(`[generate-audio] ${w.hanzi} -> ${w.id}.mp3`)
  } catch (err) {
    console.error(`[generate-audio] failed for ${w.hanzi}: ${err.message}`)
  }
}

console.log(`[generate-audio] done. created=${made} existing=${skipped}`)

// Refresh words.json so audioUrl now points at the new clips.
buildWords({ quiet: false })
