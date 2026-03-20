export type EmotionLabel =
  | 'anger'
  | 'disgust'
  | 'fear'
  | 'joy'
  | 'neutral'
  | 'sadness'
  | 'surprise'

export type EmotionScores = Record<EmotionLabel, number>

export type EmotionAnalysis = {
  dominantEmotion: EmotionLabel
  scores: EmotionScores
}

export type DiaryEntrySummary = {
  id: string
  createdAt: string
  dominantEmotion: EmotionLabel
  previewText: string
  emotionScores: EmotionScores
  artUrl: string
}

export type SaveDiaryEntryPayload = {
  text: string
  emotion: EmotionAnalysis
  artPngDataUrl: string
}

