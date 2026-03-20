import { contextBridge, ipcRenderer } from 'electron'
import type { DiaryEntrySummary, EmotionAnalysis, SaveDiaryEntryPayload } from './types'

type ElectronApi = {
  analyzeEmotion: (text: string) => Promise<EmotionAnalysis>
  listEntries: () => Promise<DiaryEntrySummary[]>
  saveEntry: (payload: SaveDiaryEntryPayload) => Promise<DiaryEntrySummary>
}

const api: ElectronApi = {
  analyzeEmotion: async (text: string) => {
    return await ipcRenderer.invoke('emotion:analyze', text)
  },
  listEntries: async () => {
    return await ipcRenderer.invoke('diary:listEntries')
  },
  saveEntry: async (payload: SaveDiaryEntryPayload) => {
    return await ipcRenderer.invoke('diary:saveEntry', payload)
  },
}

contextBridge.exposeInMainWorld('electronAPI', api)

