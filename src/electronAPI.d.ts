import type { DiaryEntrySummary, EmotionAnalysis, SaveDiaryEntryPayload } from '../electron/types'

declare global {
  interface Window {
    electronAPI: {
      analyzeEmotion: (text: string) => Promise<EmotionAnalysis>
      listEntries: () => Promise<DiaryEntrySummary[]>
      saveEntry: (payload: SaveDiaryEntryPayload) => Promise<DiaryEntrySummary>
    }
  }
}

export {}

