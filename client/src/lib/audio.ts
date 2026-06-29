/** Thrown when a recording contains no discernible speech. */
export class NoSpeechError extends Error {
  constructor() {
    super('No speech detected')
    this.name = 'NoSpeechError'
  }
}

const TARGET_RATE = 16000 // SpeechSuper expects 16 kHz mono PCM WAV
const SILENCE_PEAK = 0.012 // peak amplitude below this = effectively silence

type AudioCtor = typeof AudioContext

function getAudioContext(): AudioContext {
  const Ctor: AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: AudioCtor })
      .webkitAudioContext
  return new Ctor()
}

/**
 * Decode a recorded blob (typically WebM/Opus) and re-encode it as 16 kHz
 * mono 16-bit PCM WAV — the format pronunciation APIs expect. Throws
 * NoSpeechError if the clip is essentially silent.
 */
export async function toWav16kMono(blob: Blob): Promise<Blob> {
  // An empty/near-empty blob means the user stopped before any audio was
  // captured — treat it as silence rather than letting decode throw cryptically.
  if (blob.size < 256) throw new NoSpeechError()

  const arrayBuf = await blob.arrayBuffer()
  const ctx = getAudioContext()
  let decoded: AudioBuffer
  try {
    decoded = await ctx.decodeAudioData(arrayBuf)
  } catch {
    void ctx.close()
    throw new NoSpeechError()
  }
  void ctx.close()

  // Resample to 16 kHz mono via an offline render.
  const frames = Math.ceil(decoded.duration * TARGET_RATE)
  const offline = new OfflineAudioContext(1, Math.max(frames, 1), TARGET_RATE)
  const src = offline.createBufferSource()
  src.buffer = decoded
  src.connect(offline.destination)
  src.start()
  const rendered = await offline.startRendering()
  const samples = rendered.getChannelData(0)

  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i])
    if (a > peak) peak = a
  }
  if (peak < SILENCE_PEAK) throw new NoSpeechError()

  return encodeWav(samples, TARGET_RATE)
}

/** Encode mono Float32 samples as a 16-bit PCM WAV blob. */
function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++)
      view.setUint8(offset + i, str.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeStr(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

/** Base64 (no data: prefix) of a blob, for JSON transport. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
