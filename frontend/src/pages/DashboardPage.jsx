import { useEffect, useState } from 'react'
import { ArrowRight, AudioLines, FileAudio2, Languages, Mic2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getLiveStatus, getTranscriptions } from '../lib/api.js'
import { formatDate } from '../lib/formatters.js'
import TranscriptionListItem from '../components/TranscriptionListItem.jsx'

export default function DashboardPage() {
  const [recent, setRecent] = useState([])
  const [total, setTotal] = useState(0)
  const [liveStatus, setLiveStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([getTranscriptions({ limit: 5 }), getLiveStatus()])
      .then(([history, live]) => {
        if (!active) return
        setRecent(history.data)
        setTotal(history.pagination.totalItems)
        setLiveStatus(live)
      })
      .catch((loadError) => {
        if (active) setError(loadError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="page-stack">
      <section className="welcome-panel">
        <div className="welcome-copy">
          <span className="eyebrow">YOUR VOICE, ORGANIZED</span>
          <h1>Make every conversation <span>clear.</span></h1>
          <p>Capture your thoughts in real time, then find and revisit every transcript in one place.</p>
          <Link className="button button-primary welcome-action" to="/record">
            <Mic2 size={17} /> Start a live transcription <ArrowRight size={16} />
          </Link>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-glow" />
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-center"><AudioLines size={37} /></div>
          <span className="art-caption">EN · HI · MIXED</span>
        </div>
      </section>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <section className="stats-grid" aria-label="Workspace overview">
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon violet"><FileAudio2 size={18} /></span><span className="stat-label">Saved transcripts</span></div>
          <strong className="stat-value">{loading ? '—' : total}</strong>
          <span className="stat-footnote">In your transcription library</span>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon blue"><Languages size={18} /></span><span className="stat-label">Language support</span></div>
          <strong className="stat-value stat-value-text">English · Hindi</strong>
          <span className="stat-footnote">Automatic multilingual detection</span>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon green"><AudioLines size={18} /></span><span className="stat-label">Live engine</span></div>
          <strong className="stat-value stat-value-text">
            {liveStatus ? (liveStatus.available ? 'Configured' : 'Setup needed') : 'Checking'}
          </strong>
          <span className="stat-footnote">
            {liveStatus?.available ? 'Provider access checked when recording starts' : 'Backend API key required'}
          </span>
        </article>
      </section>

      <section className="section-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">RECENT ACTIVITY</span>
            <h2>Your latest transcripts</h2>
          </div>
          <Link className="text-link" to="/history">View history <ArrowRight size={15} /></Link>
        </div>

        {loading ? (
          <div className="loading-state"><span className="spinner" /> Loading transcripts…</div>
        ) : error ? (
          <div className="empty-state">
            <span className="empty-icon"><FileAudio2 size={22} /></span>
            <strong>Could not load your transcripts</strong>
            <p>Check that the SpeakFlow API is available, then refresh this page.</p>
          </div>
        ) : recent.length > 0 ? (
          <div className="transcription-list">
            {recent.map((transcription) => (
              <TranscriptionListItem key={transcription.id} transcription={transcription} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon"><FileAudio2 size={22} /></span>
            <strong>No transcripts yet</strong>
            <p>Your saved recordings will appear here.</p>
            <Link className="text-link" to="/record">Create your first transcript <ArrowRight size={15} /></Link>
          </div>
        )}
      </section>

      <footer className="dashboard-note">
        <span className="status-dot" />
        <span>
          {recent[0] ? `Last saved ${formatDate(recent[0].createdAt)}` : 'Ready when you are'}
        </span>
        <span className="note-separator">·</span>
        <span>English, Hindi and code-switching supported</span>
      </footer>
    </div>
  )
}
