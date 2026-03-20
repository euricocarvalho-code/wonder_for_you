import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import p5 from 'p5'
import type { EmotionAnalysis, EmotionLabel, EmotionScores } from '../../electron/types'

export type DiaryCanvasHandle = {
  toPngDataUrl: () => string
}

const DEFAULT_SCORES: EmotionScores = {
  anger: 0,
  disgust: 0,
  fear: 0,
  joy: 0,
  neutral: 1,
  sadness: 0,
  surprise: 0,
}

const PALETTE: Record<EmotionLabel, [string, string, string]> = {
  anger: ['#ff2d2d', '#8a0000', '#2b0000'],
  disgust: ['#2ecc71', '#0d5a2a', '#062014'],
  fear: ['#9b5cff', '#3a145c', '#18051f'],
  joy: ['#ffd43b', '#ff7a18', '#2b1100'],
  neutral: ['#d6d6d6', '#7a7a7a', '#1b1b1b'],
  sadness: ['#4b6cff', '#14204b', '#060b1e'],
  surprise: ['#22d3ee', '#0b3b7a', '#04102a'],
}

function hashStringToSeed(input: string) {
  // Simple stable hash -> 32-bit unsigned int.
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function hexToAlphaColor(p: p5, hex: string, alpha01: number) {
  const c = p.color(hex)
  c.setAlpha(Math.round(255 * clamp01(alpha01)))
  return c
}

const DiaryCanvas = forwardRef<
  DiaryCanvasHandle,
  {
    analysis: EmotionAnalysis | null
    seedText: string
  }
>(function DiaryCanvas({ analysis, seedText }, ref) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const p5Ref = useRef<p5 | null>(null)
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null)

  const seed = useMemo(() => hashStringToSeed(seedText), [seedText])
  const analysisRef = useRef<EmotionAnalysis | null>(analysis)
  const seedRef = useRef<number>(seed)

  useImperativeHandle(ref, () => ({
    toPngDataUrl: () => {
      return canvasElementRef.current?.toDataURL('image/png') ?? ''
    },
  }))

  useEffect(() => {
    if (!containerRef.current) return

    // Clean up any previous instance.
    p5Ref.current?.remove()

    const w = 800
    const h = 650

    const sketch = (p: p5) => {
      p.setup = () => {
        const renderer = p.createCanvas(w, h)
        canvasElementRef.current = renderer.elt
        renderer.parent(containerRef.current as HTMLDivElement)
        p.noLoop()
      }

      function backgroundForDominant(dom: EmotionLabel, intensity: number) {
        const [c1, c2] = PALETTE[dom]
        const t = clamp01(intensity)
        // Draw a simple vertical gradient.
        for (let y = 0; y < h; y++) {
          const tt = y / (h - 1)
          const col = p.lerpColor(
            p.color(c1),
            p.color(c2),
            tt * lerp(0.6, 1.0, t),
          )
          const a = lerp(200, 255, 1 - t)
          col.setAlpha(a)
          p.stroke(col)
          p.line(0, y, w, y)
        }
      }

      p.draw = () => {
        const current = analysisRef.current
        const scores = current?.scores ?? DEFAULT_SCORES
        const dominant = (current?.dominantEmotion ?? 'neutral') as EmotionLabel
        const intensity = clamp01(scores[dominant] ?? 0.5)

        p.randomSeed(seedRef.current)
        p.noiseSeed(seedRef.current)

        backgroundForDominant(dominant, intensity)

        // Blob layer: emotion strength controls amount/size/opacity.
        const [primary, secondary] = PALETTE[dominant]
        const blobCount = Math.round(10 + intensity * 22)
        const maxR = Math.round(lerp(80, 170, intensity))

        p.noStroke()
        for (let i = 0; i < blobCount; i++) {
          const nx = p.noise(i * 0.17, 1.3)
          const ny = p.noise(i * 0.17, 8.7)
          const x = nx * w
          const y = ny * h
          const r = p.map(p.noise(i * 0.9, 3.1), 0, 1, 18, maxR) * lerp(0.55, 1.0, intensity)

          const usePrimary = p.noise(i * 2.2, 4.4) > 0.45
          const fillCol = hexToAlphaColor(p, usePrimary ? primary : secondary, lerp(0.05, 0.22, intensity))
          p.fill(fillCol)
          p.ellipse(x, y, r, r)
        }

        // Flow lines: use different “motion” based on dominant emotion.
        const lineCount = Math.round(28 + intensity * 56)
        const steps = Math.round(42 + intensity * 70)
        const stepSize = lerp(2.4, 5.2, intensity)
        const noiseScale = lerp(0.006, 0.03, intensity)

        const [linePrimary, lineSecondary] = PALETTE[dominant]
        const alpha = lerp(0.06, 0.18, intensity)

        p.noFill()
        p.strokeWeight(lerp(0.6, 2.2, intensity))
        p.stroke(hexToAlphaColor(p, linePrimary, alpha))

        const jitter = dominant === 'anger' ? lerp(0.4, 2.8, intensity) : dominant === 'fear' ? lerp(0.2, 1.4, intensity) : lerp(0, 0.7, intensity)

        for (let i = 0; i < lineCount; i++) {
          const startX = p.random(w)
          const startY = p.random(h)
          let x = startX
          let y = startY

          for (let s = 0; s < steps; s++) {
            const n = p.noise(x * noiseScale, y * noiseScale, s * 0.02)
            let angle = n * p.TWO_PI * lerp(0.9, 1.2, intensity)

            if (dominant === 'sadness') {
              // More vertical “drift”.
              angle = lerp(angle, p.PI / 2, lerp(0.25, 0.55, intensity))
            } else if (dominant === 'joy') {
              // More swirl.
              angle += p.sin(s * 0.12 + i) * lerp(0.2, 0.8, intensity)
            } else if (dominant === 'anger') {
              // More chaotic angle.
              angle += p.random(-0.7, 0.7) * jitter * 0.2
            }

            x += p.cos(angle) * stepSize + p.random(-0.35, 0.35) * jitter
            y += p.sin(angle) * stepSize + p.random(-0.35, 0.35) * jitter

            if (x < -40 || x > w + 40 || y < -40 || y > h + 40) break

            if (s % 2 === 0) {
              p.stroke(hexToAlphaColor(p, i % 3 === 0 ? lineSecondary : linePrimary, alpha))
              p.point(x, y)
            }
          }
        }

        // Title overlay (emotion label).
        p.noStroke()
        p.fill(p.color('rgba(0,0,0,0.45)'))
        p.rect(16, 16, 340, 74, 12)
        p.fill(p.color('#ffffff'))
        const domText = dominant[0].toUpperCase() + dominant.slice(1)
        p.textSize(18)
        p.text(`Emotion: ${domText}`, 28, 44)
        p.textSize(14)
        p.fill(p.color('#d1d5db'))
        p.text(`Intensity: ${intensity.toFixed(2)}`, 28, 66)
      }
    }

    const instance = new p5(sketch)
    p5Ref.current = instance

    return () => {
      instance.remove()
      p5Ref.current = null
    }
  }, [])

  useEffect(() => {
    // Update refs only in effects (React refs must not be mutated during render).
    analysisRef.current = analysis
    seedRef.current = seed
    p5Ref.current?.redraw()
  }, [analysis, seed])

  return <div ref={containerRef} />
})

export default DiaryCanvas

