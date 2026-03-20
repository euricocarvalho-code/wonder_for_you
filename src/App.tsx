import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import DiaryCanvas, { type DiaryCanvasHandle } from './components/DiaryCanvas'
import type { DiaryEntrySummary, EmotionAnalysis, EmotionLabel } from '../electron/types'

function dominantLabelToText(label: string) {
  return label[0].toUpperCase() + label.slice(1)
}

const EMOTION_ORDER: EmotionLabel[] = ['anger', 'disgust', 'fear', 'joy', 'neutral', 'sadness', 'surprise']

function App() {
  const [text, setText] = useState('')
  const [analysis, setAnalysis] = useState<EmotionAnalysis | null>(null)
  const [status, setStatus] = useState<string>('Ready.')
  const [entries, setEntries] = useState<DiaryEntrySummary[]>([])
  const [error, setError] = useState<string>('')

  const canvasRef = useRef<DiaryCanvasHandle | null>(null)

  const seedText = useMemo(() => text.trim() || 'empty', [text])
  const electronApiAvailable = typeof window !== 'undefined' && 'electronAPI' in window

  useEffect(() => {
    if (!electronApiAvailable) return

    window.electronAPI
      .listEntries()
      .then((items) => setEntries(items))
      .catch((e) => setError((e as Error)?.message ?? String(e)))
      .finally(() => setStatus('Ready.'))
  }, [electronApiAvailable])

  async function onGenerate() {
    setError('')
    setStatus('Analyzing emotion (offline)...')

    try {
      if (!electronApiAvailable) {
        setStatus('Open this app in Electron to analyze emotion.')
        return
      }

      const trimmed = text.trim()
      if (trimmed.length < 2) {
        setStatus('Write at least a couple of characters.')
        return
      }

      const result = await window.electronAPI.analyzeEmotion(trimmed)
      setAnalysis(result)
      setStatus(`Generated art for ${dominantLabelToText(result.dominantEmotion)}.`)
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e)
      setError(msg)
      setStatus('Could not analyze emotion.')
    }
  }

  async function onSave() {
    setError('')
    setStatus('Saving entry...')

    try {
      if (!electronApiAvailable) {
        setStatus('Open this app in Electron to save entries.')
        return
      }
      if (!analysis) {
        setStatus('Generate art first.')
        return
      }

      const artDataUrl = canvasRef.current?.toPngDataUrl()
      if (!artDataUrl) {
        setStatus('Could not capture canvas image.')
        return
      }

      const summary = await window.electronAPI.saveEntry({
        text,
        emotion: analysis,
        artPngDataUrl: artDataUrl,
      })

      setEntries((prev) => [summary, ...prev].slice(0, 20))
      setStatus('Saved. You can write a new entry now.')
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e)
      setError(msg)
      setStatus('Could not save entry.')
    }
  }

  return (
    <div className="appShell">
      <header className="topBar">
        <div className="titleBlock">
          <h1 className="appTitle">Reflects</h1>
          <div className="subTitle">Diary to emotion to color art (offline)</div>
        </div>
        <div className="statusBlock">
          <div className="status">{status}</div>
          {error ? <div className="error">{error}</div> : null}
        </div>
      </header>

      <main className="layout">
        <section className="leftPane">
          <label className="label">
            Your entry
            <textarea
              className="textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write what you feel... (offline emotion analysis)"
              rows={8}
            />
          </label>

          <div className="actions">
            <button className="btn" onClick={onGenerate} disabled={!text.trim()}>
              Generate art
            </button>
            <button className="btn secondary" onClick={onSave} disabled={!analysis}>
              Save entry
            </button>
          </div>

          <div className="analysisPanel">
            <div className="analysisTitle">Detected emotion</div>
            {analysis ? (
              <div className="analysisBody">
                <div className="bigEmotion">
                  {dominantLabelToText(analysis.dominantEmotion)}
                </div>
                <div className="scores">
                  {EMOTION_ORDER.map((label) => {
                    const score = analysis.scores[label]
                    return (
                      <div key={label} className="scoreRow">
                        <span className="scoreLabel">
                          {dominantLabelToText(label)}
                        </span>
                        <span className="scoreBarWrap">
                          <span
                            className="scoreBar"
                            style={{
                              width: `${Math.round(score * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="scoreValue">{score.toFixed(2)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="emptyState">
                Click <b>Generate art</b> to analyze your text and draw your color piece.
              </div>
            )}
          </div>
        </section>

        <section className="rightPane">
          <div className="canvasWrap">
            <DiaryCanvas
              ref={canvasRef}
              analysis={analysis}
              seedText={seedText}
            />
          </div>

          <div className="history">
            <div className="historyTitle">Saved entries</div>
            {entries.length === 0 ? (
              <div className="emptyStateSmall">Nothing saved yet.</div>
            ) : (
              <div className="historyGrid">
                {entries.slice(0, 8).map((e) => (
                  <div className="historyCard" key={e.id}>
                    <img className="historyImg" src={e.artUrl} alt="" />
                    <div className="historyMeta">
                      <div className="historyEmotion">
                        {dominantLabelToText(e.dominantEmotion)}
                      </div>
                      <div className="historyPreview">{e.previewText}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
