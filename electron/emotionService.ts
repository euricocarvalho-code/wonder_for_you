import path from 'node:path'
import { env, pipeline } from '@xenova/transformers'
import { app } from 'electron'
import type { EmotionAnalysis, EmotionLabel, EmotionScores } from './types'

const MODEL_ID = 'affectively-ai/emotion-english-distilroberta-base-onnx'
const LABELS: EmotionLabel[] = ['anger', 'disgust', 'fear', 'joy', 'neutral', 'sadness', 'surprise']

type ClassifierResult = Array<{ label: string; score: number }>
type Classifier = (text: string, options?: { topk: number | null }) => Promise<ClassifierResult>

let classifierPromise: Promise<Classifier> | null = null

function ensureEnvConfigured(userDataDir: string) {
  const hfCacheDir = path.join(userDataDir, 'hf-cache')

  // Offline-first: use local models if present, otherwise fail.
  env.cacheDir = hfCacheDir
  env.localModelPath = hfCacheDir
  env.allowLocalModels = true
  env.allowRemoteModels = process.env.ALLOW_MODEL_DOWNLOAD === 'true'
}

async function getClassifier() {
  if (!classifierPromise) {
    const userDataDir = app.getPath('userData')
    ensureEnvConfigured(userDataDir)

    classifierPromise = pipeline('text-classification', MODEL_ID) as unknown as Promise<Classifier>
  }

  return classifierPromise
}

export async function analyzeEmotion(text: string): Promise<EmotionAnalysis> {
  const trimmed = text.trim()
  if (!trimmed) {
    const zeroScores = Object.fromEntries(LABELS.map((l) => [l, 0])) as EmotionScores
    return { dominantEmotion: 'neutral', scores: zeroScores }
  }

  const classifier = await getClassifier()
  try {
    const results = await classifier(trimmed, { topk: null })

    const scores: Partial<EmotionScores> = {}
    for (const r of results) {
      // The model labels are expected to be one of our known EmotionLabel strings.
      if (LABELS.includes(r.label as EmotionLabel)) {
        scores[r.label as EmotionLabel] = r.score
      }
    }

    // Fill missing labels with 0.
    for (const l of LABELS) {
      scores[l] ??= 0
    }

    const typedScores = scores as EmotionScores
    let dominantEmotion: EmotionLabel = 'neutral'
    let best = -Infinity
    for (const l of LABELS) {
      if (typedScores[l] > best) {
        best = typedScores[l]
        dominantEmotion = l
      }
    }

    return { dominantEmotion, scores: typedScores }
  } catch (e) {
    const allowRemote = process.env.ALLOW_MODEL_DOWNLOAD === 'true'
    if (!allowRemote) {
      throw new Error(
        'Emotion model not available offline. Run once with ALLOW_MODEL_DOWNLOAD=true to download the Hugging Face model, then restart for offline use.',
      )
    }
    throw e
  }
}

