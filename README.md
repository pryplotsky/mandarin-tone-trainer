# Mandarin Tone Trainer

A web app that drills Mandarin pronunciation — with a focus on **tones** — via a
flashcard loop. Pick a category and word length, see a tone-color-coded card,
record yourself, get scored, and retry or skip. Personal-use v1: no accounts, no
database, no payments.

## Stack

- **Client** — React + TypeScript + Vite + Tailwind CSS v4 (`client/`)
- **Server** — thin Express proxy that hides the scoring-API key and serves the
  word dataset (`server/`)
- **Scoring** — SpeechSuper Mandarin assessment (behind a `Scorer` interface)
- **Pitch viz** — `pitchy` for client-side F0 detection + a canvas contour graph

## Getting started

```bash
npm install                 # installs client + server workspaces
cp .env.example .env        # then fill in keys as you get them
npm run dev                 # runs client (:5173) + server (:3001) together
```

Open http://localhost:5173. The browser only ever talks to the Vite dev server,
which proxies `/api/*` to the Express backend — the scoring key never reaches the
client bundle.

### Individual processes

```bash
npm run dev:client    # Vite only
npm run dev:server    # Express only
```

## Word data layer (P1)

The dataset is generated from a curated seed, with all phonetics derived by
`pinyin-pro` (tones are never hand-typed):

```bash
npm run build:words   # scripts/seed-words.json -> data/words.json
npm run build:audio   # optional: Azure Neural TTS clips -> client/public/audio/
```

- Edit `scripts/seed-words.json` (hanzi + definition + categories) to grow the
  deck — pinyin, tone numbers, and per-syllable tones are filled automatically.
- `build:audio` is a no-op without `AZURE_TTS_KEY`; the app then falls back to
  the browser's `speechSynthesis` (zh-CN) at runtime.
- The server serves the dataset at `GET /api/words` (read per-request, so a
  rebuild shows up without restarting).
- Tones are **citation (dictionary) tones** — no sandhi applied in v1 (brief §9).

## Scoring (P3)

The browser records audio (`MediaRecorder`), converts it to 16 kHz mono WAV
client-side, and POSTs it to `POST /api/score`. The backend picks a provider
behind a single `Scorer` interface:

- **Local pitch** — default when no API key: pitchy analyzes your recording in
  the browser and compares each syllable's contour to ideal tone shapes.
- `SpeechSuperScorer` — when real keys are configured (best accuracy).
- `SpeechaceScorer` — stub implementing the same interface.

Provider is chosen by `SCORER_PROVIDER`. Without real SpeechSuper keys the
browser scores locally and `GET /api/health` reports `scoringMocked: true`.

**Pass rule** (`client/src/lib/scoring.ts`, tune here): pass if
`overall >= PASS_THRESHOLD` (70) **and**, when `REQUIRE_ALL_TONES` is true,
every syllable's tone is correct. Pass → auto-advance; fail → per-syllable
breakdown + Retry/Skip.

## Suggestions & pitch graph (P4)

On a failed attempt the recording is analyzed client-side (`client/src/lib/pitch.ts`):

1. decode → mono samples → `pitchy` F0 per 20 ms frame (confident voiced frames only),
2. convert Hz → **semitones relative to the speaker's own log-mean** (tones are relative),
3. split the voiced contour into equal-time per-syllable segments,
4. for each wrong syllable, compare to an idealized target shape and pick the
   largest drift region + a rule-based tip (§7).

`PitchGraph` (a small `<canvas>`, no chart lib) overlays the user's contour
(solid) on the target tone shape (dashed) and shades the drift region. Alignment
is approximate (equal-time split, no forced alignment) — a known v1 limitation.

## Progress & coaching (P5)

Lifetime progress persists in `localStorage` (`client/src/lib/progress.ts`,
key `mtt:progress:v1`) and survives across sessions:

- Every scored syllable counts as a per-tone **exposure**; wrong tones count as
  **misses** — so the store tracks a miss *rate*, not just raw counts.
- At the end of a session, `recordSession()` folds the session into the lifetime
  store (sessions, words passed/skipped, per-tone attempts/misses).
- The summary shows **this-session** weakest tones (raw miss counts) and
  **lifetime focus areas** — tones ranked by miss rate, gated by a minimum
  exposure count (`WEAKEST_MIN_ATTEMPTS`) so a single bad attempt doesn't skew it.
- A "Reset lifetime progress" control clears the store. Reads are corruption- and
  version-tolerant; writes fail silently if storage is unavailable.

## Polish & resilience (P6)

- **Mobile** — safe-area insets (notch-aware via `viewport-fit=cover`), and word
  display scales down for 3-character entries so they don't overflow.
- **Accessibility** — `prefers-reduced-motion` neutralizes transitions/animations
  (including the listening pulse); visible focus rings throughout; `role="status"`
  / `role="alert"` on live regions.
- **Error paths** — every failure has a plain-language message + recovery:
  - word load fails → "Try again" button (distinguishes server-down from HTTP errors),
  - mic permission denied vs. no mic vs. mic busy → distinct guidance,
  - empty/undecodable/silent recording → "No speech detected",
  - scoring network failure → "Can't reach the scoring server".

## Secrets & safety

- All API keys live in **server-side** env vars (`.env`, git-ignored).
- The browser → backend proxy → scoring API. Keys never ship to the client.
- `.env.example` documents the required variables with placeholders.

## Build phases

- [x] **P0** — scaffold (Vite/React/TS/Tailwind) + Express proxy + health check
- [x] **P1** — `words.json` build script (pinyin-pro) + optional TTS clips
- [x] **P2** — core flow: category → length → card deck (manual pass/fail)
- [x] **P3** — recording + scoring (mock-first; SpeechSuper adapter ready)
- [x] **P4** — per-syllable suggestions + pitch-contour graph (pitchy)
- [x] **P5** — localStorage progress + session summary (weakest tones)
- [x] **P6** — mobile polish + full error handling

## Tone color-coding

| Tone | Contour    | Color     |
| ---- | ---------- | --------- |
| 1    | high level | `#E0463F` |
| 2    | rising     | `#E08A24` |
| 3    | dipping    | `#1F9E66` |
| 4    | falling    | `#3D77D6` |
| 5    | neutral    | `#8A9499` |

## Attribution

Word data derives from [CC-CEDICT](https://cc-cedict.org/) (CC BY-SA) and public
HSK word lists. Share-alike and attribution requirements apply to the dataset.
