import { app } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { DiaryEntrySummary, EmotionScores, EmotionLabel } from './types'

type StoredEntry = {
  id: string
  createdAt: string
  text: string
  dominantEmotion: EmotionLabel
  emotionScores: EmotionScores
  artFileName: string
}

function ensureDirNameSafe(input: string) {
  // Keep IDs as timestamps by default.
  return input.replace(/[^a-zA-Z0-9_-]/g, '')
}

export async function storagePaths() {
  const userData = app.getPath('userData')
  const baseDir = path.join(userData, 'diary-emotion-art')
  const entriesDir = path.join(baseDir, 'entries')
  const artDir = path.join(baseDir, 'art')

  await fs.mkdir(entriesDir, { recursive: true })
  await fs.mkdir(artDir, { recursive: true })

  return { baseDir, entriesDir, artDir }
}

export async function saveDiaryEntry(params: {
  text: string
  createdAt?: Date
  dominantEmotion: EmotionLabel
  emotionScores: EmotionScores
  artPngDataUrl: string
}) {
  const { text, dominantEmotion, emotionScores, artPngDataUrl } = params
  const createdAt = params.createdAt ?? new Date()
  const id = ensureDirNameSafe(String(createdAt.getTime()))

  const { entriesDir, artDir } = await storagePaths()

  const artFileName = `art-${id}.png`
  const artAbsPath = path.join(artDir, artFileName)

  // artPngDataUrl is expected like: data:image/png;base64,.... (renderer sends it)
  const base64 = artPngDataUrl.replace(/^data:image\/png;base64,/, '')
  const buffer = Buffer.from(base64, 'base64')
  await fs.writeFile(artAbsPath, buffer)

  const entry: StoredEntry = {
    id,
    createdAt: createdAt.toISOString(),
    text,
    dominantEmotion,
    emotionScores,
    artFileName,
  }

  const entryPath = path.join(entriesDir, `entry-${id}.json`)
  await fs.writeFile(entryPath, JSON.stringify(entry, null, 2), 'utf-8')

  const artUrl = pathToFileURL(artAbsPath).toString()
  const previewText = text.trim().slice(0, 80) || '(empty)'

  const summary: DiaryEntrySummary = {
    id,
    createdAt: entry.createdAt,
    dominantEmotion,
    previewText,
    emotionScores,
    artUrl,
  }

  return summary
}

export async function listDiaryEntries(): Promise<DiaryEntrySummary[]> {
  const { entriesDir } = await storagePaths()
  const files = await fs.readdir(entriesDir)
  const entryFiles = files.filter((f) => f.endsWith('.json'))

  const entries: DiaryEntrySummary[] = []

  for (const fileName of entryFiles) {
    try {
      const raw = await fs.readFile(path.join(entriesDir, fileName), 'utf-8')
      const stored = JSON.parse(raw) as StoredEntry
      const artAbsPath = path.join(path.dirname(entriesDir), 'art', stored.artFileName)
      const artUrl = pathToFileURL(artAbsPath).toString()
      entries.push({
        id: stored.id,
        createdAt: stored.createdAt,
        dominantEmotion: stored.dominantEmotion,
        previewText: stored.text.trim().slice(0, 80) || '(empty)',
        emotionScores: stored.emotionScores,
        artUrl,
      })
    } catch {
      // Ignore broken entries rather than failing the whole list.
    }
  }

  entries.sort((a, b) => (b.createdAt < a.createdAt ? -1 : 1))
  return entries.slice(0, 20)
}

