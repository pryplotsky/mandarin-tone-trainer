import { useEffect, useRef } from 'react'
import type { Tone } from '../types'
import type { SyllableContour } from '../lib/pitch'
import { interpShape, TARGET_SHAPES } from '../lib/pitch'
import { TONE_HEX } from '../lib/tones'

/**
 * Lightweight canvas graph: the target tone shape (dashed) vs. the user's
 * detected F0 contour (solid), with the drifting region shaded. Pitch axis is
 * in semitones relative to the speaker's own mean (higher = up).
 */
export function PitchGraph({
  tone,
  contour,
  drift,
  width = 280,
  height = 90,
}: {
  tone: Tone
  contour: SyllableContour
  drift: [number, number] | null
  width?: number
  height?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const pad = 10
    const w = width - pad * 2
    const h = height - pad * 2
    const color = TONE_HEX[tone]
    const shape = TARGET_SHAPES[tone]
    const user = contour.points

    // Align target mean to user mean so both sit on the same vertical scale.
    const userMean = user.length
      ? user.reduce((s, p) => s + p.semi, 0) / user.length
      : 0
    const targetMean = user.length
      ? user.reduce((s, p) => s + interpShape(shape, p.x), 0) / user.length
      : 0
    const targetAt = (x: number) => interpShape(shape, x) - targetMean + userMean

    // Y range across both curves (with padding).
    const ys: number[] = []
    for (let i = 0; i <= 20; i++) ys.push(targetAt(i / 20))
    for (const p of user) ys.push(p.semi)
    let yMin = Math.min(...ys)
    let yMax = Math.max(...ys)
    if (yMax - yMin < 6) {
      const mid = (yMax + yMin) / 2
      yMin = mid - 3
      yMax = mid + 3
    }
    const yPad = (yMax - yMin) * 0.15
    yMin -= yPad
    yMax += yPad

    const sx = (x: number) => pad + x * w
    const sy = (v: number) => pad + (1 - (v - yMin) / (yMax - yMin)) * h

    // Drift band.
    if (drift) {
      ctx.fillStyle = `${color}22`
      ctx.fillRect(sx(drift[0]), pad, sx(drift[1]) - sx(drift[0]), h)
    }

    // Baseline (user mean = 0 reference relative line).
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(pad, sy(userMean))
    ctx.lineTo(pad + w, sy(userMean))
    ctx.stroke()

    // Target shape — dashed.
    ctx.strokeStyle = `${color}99`
    ctx.lineWidth = 2
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const x = i / 40
      const py = sy(targetAt(x))
      if (i === 0) ctx.moveTo(sx(x), py)
      else ctx.lineTo(sx(x), py)
    }
    ctx.stroke()
    ctx.setLineDash([])

    // User contour — solid.
    if (user.length >= 2) {
      const sorted = [...user].sort((a, b) => a.x - b.x)
      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.lineJoin = 'round'
      ctx.beginPath()
      sorted.forEach((p, i) => {
        const px = sx(p.x)
        const py = sy(p.semi)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
    }
  }, [tone, contour, drift, width, height])

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      role="img"
      aria-label={`Pitch contour: your attempt vs. the target tone-${tone} shape`}
    />
  )
}
