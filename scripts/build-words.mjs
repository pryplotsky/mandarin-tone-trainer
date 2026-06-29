/**
 * Build script: seed-words.json -> data/words.json
 *
 * Phonetics are derived reliably from the hanzi with `pinyin-pro`:
 *   - pinyinMarks  (píngguǒ)
 *   - pinyinNumbers (ping2guo3)
 *   - per-syllable char / pinyin / tone (1-5; 5 = neutral)
 *
 * The seed only curates hanzi + definition + categories, so extending the
 * dataset is just appending entries — the tones are never hand-typed.
 *
 * NOTE on sources: definitions here are hand-curated for a clean themed v1.
 * A CC-CEDICT/HSK importer can later replace/augment the seed for scale; if
 * you ship CC-CEDICT-derived definitions, honor its CC BY-SA attribution.
 *
 * Tone sandhi is intentionally NOT applied — we score against citation
 * (dictionary) tones in v1. See the build brief §9.
 */
import { pinyin } from 'pinyin-pro'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SEED = join(__dirname, 'seed-words.json')
const OUT = join(ROOT, 'data', 'words.json')
// Static copy bundled into the SPA so the deployed app (no backend) can fetch
// the dataset directly from /words.json.
const PUBLIC_OUT = join(ROOT, 'client', 'public', 'words.json')
const AUDIO_DIR = join(ROOT, 'client', 'public', 'audio')

/** Extract the tone number (1-4, or 5 for neutral) from a pinyin-pro num form. */
function toneFromNum(numForm) {
  const m = numForm.match(/(\d)\s*$/)
  if (!m) return 5
  const t = Number.parseInt(m[1], 10)
  return t === 0 ? 5 : t
}

export function buildWords({ quiet = false } = {}) {
  const seed = JSON.parse(readFileSync(SEED, 'utf8'))
  const words = []
  const seenHanzi = new Set()
  const usedIds = new Set()
  const skipped = []

  for (const entry of seed) {
    const hanzi = String(entry.hanzi).trim()
    if (seenHanzi.has(hanzi)) continue
    seenHanzi.add(hanzi)

    const chars = [...hanzi]
    const length = chars.length
    if (length < 1 || length > 3) {
      skipped.push(`${hanzi} (length ${length})`)
      continue
    }

    const symArr = pinyin(hanzi, { type: 'array', toneType: 'symbol' })
    // `v: true` -> ASCII 'v' for ü (e.g. nv3), keeping pinyinNumbers + id ASCII.
    // SpeechSuper's reference pinyin expects this ASCII form.
    const numArr = pinyin(hanzi, { type: 'array', toneType: 'num', v: true })
    if (symArr.length !== length || numArr.length !== length) {
      skipped.push(`${hanzi} (syllable count mismatch)`)
      continue
    }

    const syllables = chars.map((char, i) => ({
      char,
      pinyin: symArr[i],
      tone: toneFromNum(numArr[i]),
    }))

    const pinyinMarks = symArr.join('')
    const pinyinNumbers = numArr.map((s) => s.replace(/\s+/g, '')).join('')

    // Stable, human-readable, unique id.
    let id = pinyinNumbers.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!id) id = `w${words.length}`
    let unique = id
    let n = 2
    while (usedIds.has(unique)) unique = `${id}-${n++}`
    id = unique
    usedIds.add(id)

    // Truthful audioUrl: present only if a pre-generated clip exists.
    const audioUrl = existsSync(join(AUDIO_DIR, `${id}.mp3`))
      ? `/audio/${id}.mp3`
      : null

    words.push({
      id,
      hanzi,
      pinyinMarks,
      pinyinNumbers,
      syllables,
      length,
      categories: entry.categories ?? [],
      definition: entry.definition ?? '',
      audioUrl,
    })
  }

  const serialized = `${JSON.stringify(words, null, 2)}\n`
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, serialized)
  mkdirSync(dirname(PUBLIC_OUT), { recursive: true })
  writeFileSync(PUBLIC_OUT, serialized)

  if (!quiet) {
    const byCat = {}
    const byLen = { 1: 0, 2: 0, 3: 0 }
    let withAudio = 0
    for (const w of words) {
      byLen[w.length]++
      if (w.audioUrl) withAudio++
      for (const c of w.categories) byCat[c] = (byCat[c] ?? 0) + 1
    }
    console.log(`[build-words] wrote ${words.length} words -> ${OUT}`)
    console.log(
      `[build-words] by length: 1=${byLen[1]}  2=${byLen[2]}  3=${byLen[3]}`,
    )
    console.log(
      `[build-words] by category: ${Object.entries(byCat)
        .map(([k, v]) => `${k}=${v}`)
        .join('  ')}`,
    )
    console.log(`[build-words] with native audio clip: ${withAudio}/${words.length}`)
    if (skipped.length) console.warn(`[build-words] skipped: ${skipped.join(', ')}`)
  }

  return words
}

// Run when invoked directly (not when imported by generate-audio).
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  buildWords()
}
