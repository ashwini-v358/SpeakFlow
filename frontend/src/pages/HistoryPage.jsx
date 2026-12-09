import { useEffect, useState } from 'react'
import { FileAudio2, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import TranscriptionListItem from '../components/TranscriptionListItem.jsx'
import { deleteTranscription, getTranscriptions } from '../lib/api.js'

const languageOptions = ['English', 'Hindi', 'Hinglish', 'Auto-detected']
const PAGE_SIZE = 8

export default function HistoryPage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [language, setLanguage] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [transcriptions, setTranscriptions] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    getTranscriptions({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch,
      language,
    })
      .then((result) => {
        if (!active) return
        setTranscriptions(result.data)
        setPagination(result.pagination)
        setError('')
        if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
          setPage(result.pagination.totalPages)
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, debouncedSearch, language, refresh])

  async function handleDelete(transcription) {
    if (!window.confirm(`Delete “${transcription.title}”? This cannot be undone.`)) return
    setLoading(true)
    setError('')
    try {
      await deleteTranscription(transcription.id)
      if (transcriptions.length === 1 && page > 1) setPage((current) => current - 1)
      else setRefresh((current) => current + 1)
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <span className="eyebrow">YOUR LIBRARY</span>
          <h1>Transcription history</h1>
          <p>Search, review, and manage your saved speech transcripts.</p>
        </div>
        <Link className="button button-primary" to="/record"><FileAudio2 size={17} /> New recording</Link>
      </section>

      <section className="section-panel history-panel">
        <div className="history-toolbar">
          <label className="search-field">
            <Search size={17} />
            <span className="sr-only">Search transcripts</span>
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
                setLoading(true)
                setError('')
              }}
              placeholder="Search title or transcript"
              maxLength={200}
            />
          </label>
          <label className="filter-field">
            <span className="sr-only">Filter by language</span>
            <select
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value)
                setPage(1)
                setLoading(true)
                setError('')
              }}
            >
              <option value="">All languages</option>
              {languageOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        </div>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {loading ? (
          <div className="loading-state"><span className="spinner" /> Loading history…</div>
        ) : transcriptions.length > 0 ? (
          <>
            <div className="transcription-list">
              {transcriptions.map((transcription) => (
                <TranscriptionListItem
                  key={transcription.id}
                  transcription={transcription}
                  onDelete={handleDelete}
                />
              ))}
            </div>
            <div className="pagination">
              <span>{pagination.totalItems} {pagination.totalItems === 1 ? 'transcript' : 'transcripts'}</span>
              <div className="pagination-actions">
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => {
                    setLoading(true)
                    setPage((current) => Math.max(1, current - 1))
                  }}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <span>Page {pagination.page} of {Math.max(1, pagination.totalPages)}</span>
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => {
                    setLoading(true)
                    setPage((current) => current + 1)
                  }}
                  disabled={page >= pagination.totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : error ? (
          <div className="empty-state">
            <span className="empty-icon"><FileAudio2 size={21} /></span>
            <strong>Could not load transcription history</strong>
            <p>Check that the SpeakFlow API is available, then try again.</p>
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon"><Search size={21} /></span>
            <strong>{search || language ? 'No matching transcripts' : 'Your library is empty'}</strong>
            <p>{search || language ? 'Try another search or clear the language filter.' : 'Record and save a conversation to see it here.'}</p>
            {!search && !language && <Link className="text-link" to="/record">Start your first recording</Link>}
          </div>
        )}
      </section>
    </div>
  )
}
