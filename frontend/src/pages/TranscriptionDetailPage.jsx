import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Edit3, Save, Trash2, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteTranscription, getTranscription, updateTranscription } from '../lib/api.js'
import { formatDate, formatDuration } from '../lib/formatters.js'

export default function TranscriptionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [transcription, setTranscription] = useState(null)
  const [draft, setDraft] = useState(null)
  const [editing, setEditing] = useState(false)
  const [loadedId, setLoadedId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    getTranscription(id)
      .then((result) => {
        if (!active) return
        setTranscription(result.data)
        setError('')
        setDraft({
          title: result.data.title,
          transcriptText: result.data.transcriptText,
          language: result.data.language || '',
        })
        setLoadedId(id)
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message)
          setLoadedId(id)
        }
      })
    return () => {
      active = false
    }
  }, [id])

  async function saveChanges(event) {
    event?.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await updateTranscription(id, {
        ...draft,
        language: draft.language.trim() || null,
      })
      setTranscription(result.data)
      setDraft({
        title: result.data.title,
        transcriptText: result.data.transcriptText,
        language: result.data.language || '',
      })
      setEditing(false)
      setNotice('Transcript updated.')
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeTranscription() {
    if (!window.confirm(`Delete “${transcription.title}”? This cannot be undone.`)) return
    try {
      await deleteTranscription(id)
      navigate('/history')
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  if (loadedId !== id) {
    return <div className="loading-state page-loading"><span className="spinner" /> Loading transcript…</div>
  }

  if (!transcription) {
    return (
      <div className="page-stack">
        <Link className="text-link back-link" to="/history"><ArrowLeft size={16} /> Back to history</Link>
        <div className="alert alert-error" role="alert">{error || 'Transcription not found.'}</div>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <Link className="text-link back-link" to="/history"><ArrowLeft size={16} /> Back to history</Link>
      <section className="detail-header">
        <div>
          <span className="eyebrow">TRANSCRIPT DETAILS</span>
          {editing ? (
            <label className="sr-only" htmlFor="detail-title">Transcript title</label>
          ) : null}
          {editing ? (
            <input
              id="detail-title"
              className="detail-title-input"
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              maxLength={200}
              required
            />
          ) : (
            <h1>{transcription.title}</h1>
          )}
          <div className="detail-meta">
            <span>{formatDate(transcription.createdAt)}</span>
            <span className="meta-divider">·</span>
            <span>{transcription.language || 'Language not set'}</span>
            <span className="meta-divider">·</span>
            <span>{formatDuration(transcription.duration)}</span>
          </div>
        </div>
        <div className="detail-actions">
          {editing ? (
            <>
              <button
                className="button button-primary"
                type="button"
                onClick={saveChanges}
                disabled={saving || !draft.title.trim() || !draft.transcriptText.trim()}
              >
                <Save size={16} /> {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setDraft({
                    title: transcription.title,
                    transcriptText: transcription.transcriptText,
                    language: transcription.language || '',
                  })
                  setEditing(false)
                  setError('')
                }}
              >
                <X size={16} /> Cancel
              </button>
            </>
          ) : (
            <>
              <button className="button button-secondary" type="button" onClick={() => setEditing(true)}>
                <Edit3 size={16} /> Edit
              </button>
              <button className="button button-danger-outline" type="button" onClick={removeTranscription}>
                <Trash2 size={16} /> Delete
              </button>
            </>
          )}
        </div>
      </section>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status"><Check size={17} /> {notice}</div>}

      <section className="detail-transcript-panel">
        <div className="detail-panel-heading">
          <div>
            <span className="eyebrow">TRANSCRIPTION</span>
            <h2>Recognized speech</h2>
          </div>
          <span className="transcript-language-badge">{transcription.language || 'Unspecified'}</span>
        </div>
        {editing ? (
          <form onSubmit={saveChanges}>
            <label className="field-label" htmlFor="detail-language">Language label</label>
            <input
              id="detail-language"
              className="detail-language-input"
              value={draft.language}
              onChange={(event) => setDraft({ ...draft, language: event.target.value })}
              maxLength={64}
            />
            <label className="field-label transcript-edit-label" htmlFor="detail-transcript">Transcript text</label>
            <textarea
              id="detail-transcript"
              className="transcript-editor"
              value={draft.transcriptText}
              onChange={(event) => setDraft({ ...draft, transcriptText: event.target.value })}
              required
            />
          </form>
        ) : (
          <div className="detail-transcript-text">{transcription.transcriptText}</div>
        )}
      </section>
    </div>
  )
}
