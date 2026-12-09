import { useEffect, useState } from 'react'
import { AlertCircle, Check, CircleStop, Mic2, Pause, Play, Radio, Save, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { createTranscription, getLiveStatus } from '../lib/api.js'
import { formatDuration } from '../lib/formatters.js'
import { useLiveTranscription } from '../hooks/useLiveTranscription.js'

const languages = ['Auto-detected', 'English', 'Hindi', 'Hinglish']

function getStatusLabel(status) {
  const labels = {
    idle: 'Ready to record',
    connecting: 'Connecting to live transcription',
    recording: 'Listening',
    paused: 'Recording paused',
    stopping: 'Finalizing transcript',
    stopped: 'Recording complete',
    error: 'Recording unavailable',
  }
  return labels[status] || labels.idle
}

export default function RecordingPage() {
  const navigate = useNavigate()
  const {
    status,
    finalText,
    interimText,
    transcriptText,
    duration,
    error,
    start,
    pause,
    resume,
    stop,
  } = useLiveTranscription()
  const [liveAvailable, setLiveAvailable] = useState(null)
  const [availabilityError, setAvailabilityError] = useState('')
  const [title, setTitle] = useState('')
  const [language, setLanguage] = useState('Auto-detected')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    getLiveStatus()
      .then((result) => {
        if (active) setLiveAvailable(result.available)
      })
      .catch((statusError) => {
        if (active) setAvailabilityError(statusError.message)
      })
    return () => {
      active = false
    }
  }, [])

  const canSave = status === 'stopped' && Boolean(finalText.trim()) && !saved

  async function saveTranscript() {
    setSaving(true)
    setSaveError('')
    try {
      const result = await createTranscription({
        title: title.trim(),
        transcriptText: finalText.trim(),
        language,
        duration,
      })
      setSaved(true)
      navigate(`/transcriptions/${result.data.id}`)
    } catch (requestError) {
      setSaveError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <span className="eyebrow">LIVE CAPTURE</span>
          <h1>Live transcription</h1>
          <p>Speak naturally. Your words appear here as Gemini transcribes the audio.</p>
        </div>
        <div className={`record-status${status === 'recording' ? ' is-live' : ''}`}>
          <span className="status-dot" />
          {getStatusLabel(status)}
        </div>
      </section>

      {liveAvailable === false && (
        <div className="alert alert-warning" role="status">
          <AlertCircle size={18} />
          <span>Live transcription needs <code>GEMINI_API_KEY</code> configured in the backend environment.</span>
        </div>
      )}
      {availabilityError && <div className="alert alert-error" role="alert">{availabilityError}</div>}
      {error && <div className="alert alert-error" role="alert"><AlertCircle size={18} /> {error}</div>}
      {saveError && <div className="alert alert-error" role="alert">{saveError}</div>}

      <div className="recording-layout">
        <section className="recording-panel">
          <div className="recording-panel-top">
            <div className="live-indicator">
              <span className={`live-indicator-dot${status === 'recording' ? ' pulsing' : ''}`} />
              <span>{status === 'recording' ? 'LIVE SESSION' : 'MICROPHONE SESSION'}</span>
            </div>
            <span className="recording-clock">{formatDuration(duration)}</span>
          </div>

          <div className={`transcript-canvas${transcriptText ? ' has-transcript' : ''}`} aria-live="polite" aria-label="Live transcript">
            {finalText ? <span>{finalText}</span> : null}
            {interimText ? <span className="interim-text">{finalText ? ' ' : ''}{interimText}</span> : null}
            {!transcriptText && (
              <div className="transcript-placeholder">
                <span className="placeholder-icon"><Radio size={21} /></span>
                <strong>{status === 'recording' ? 'Listening for speech…' : 'Your transcript will appear here'}</strong>
                <p>Start recording, then speak clearly in English, Hindi, or a mix of both.</p>
              </div>
            )}
          </div>

          <div className="recording-controls">
            {status === 'idle' || status === 'stopped' || status === 'error' ? (
              <button
                className="button button-record"
                type="button"
                onClick={start}
                disabled={liveAvailable === false || liveAvailable === null || Boolean(availabilityError)}
              >
                <Mic2 size={18} /> Start recording
              </button>
            ) : status === 'connecting' ? (
              <button className="button button-record" type="button" disabled>
                <span className="spinner spinner-light" /> Connecting…
              </button>
            ) : status === 'recording' ? (
              <>
                <button className="button button-secondary" type="button" onClick={pause}>
                  <Pause size={17} /> Pause
                </button>
                <button className="button button-danger" type="button" onClick={stop}>
                  <CircleStop size={17} /> Stop
                </button>
              </>
            ) : status === 'paused' ? (
              <>
                <button className="button button-primary" type="button" onClick={resume}>
                  <Play size={17} /> Resume
                </button>
                <button className="button button-danger" type="button" onClick={stop}>
                  <CircleStop size={17} /> Stop
                </button>
              </>
            ) : (
              <button className="button button-secondary" type="button" disabled>
                <span className="spinner" /> Finalizing…
              </button>
            )}

            {canSave && (
              <div className="save-controls">
                <label className="sr-only" htmlFor="recording-title">Transcript title</label>
                <input
                  id="recording-title"
                  className="title-input"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Add a title before saving"
                  maxLength={200}
                />
                <button
                  className="button button-primary"
                  type="button"
                  onClick={saveTranscript}
                  disabled={saving || !title.trim()}
                >
                  {saved ? <Check size={17} /> : <Save size={17} />}
                  {saving ? 'Saving…' : 'Save transcript'}
                </button>
              </div>
            )}
          </div>
          <div className="recording-footnote">
            <ShieldCheck size={15} />
            <span>Audio streams securely to the backend and is not stored by SpeakFlow.</span>
          </div>
        </section>

        <aside className="recording-options">
          <div className="side-card">
            <span className="eyebrow">TRANSCRIPT DETAILS</span>
            <label className="field-label" htmlFor="language-label">Language label</label>
            <select id="language-label" value={language} onChange={(event) => setLanguage(event.target.value)}>
              {languages.map((option) => <option key={option}>{option}</option>)}
            </select>
            <p className="field-help">Gemini detects the spoken language automatically, including Hindi-English code-switching. This label is saved with the transcript.</p>
          </div>
          <div className="side-card supported-card">
            <span className="eyebrow">SUPPORTED LANGUAGES</span>
            <div className="language-chip-row">
              <span className="language-chip">English <small>en-IN</small></span>
              <span className="language-chip">Hindi <small>hi-IN</small></span>
              <span className="language-chip">Hinglish <small>mixed</small></span>
            </div>
            <p className="field-help">Live sessions are limited to 9 minutes. Stop and start a new session to continue.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
