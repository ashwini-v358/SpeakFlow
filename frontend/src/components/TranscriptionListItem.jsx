import { ArrowUpRight, Clock3, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatDuration } from '../lib/formatters.js'

export default function TranscriptionListItem({ transcription, onDelete }) {
  return (
    <article className="transcription-row">
      <Link className="transcription-row-main" to={`/transcriptions/${transcription.id}`}>
        <span className="transcription-row-icon"><ArrowUpRight size={17} /></span>
        <span className="transcription-row-copy">
          <strong>{transcription.title}</strong>
          <span className="transcription-excerpt">
            {transcription.transcriptText.slice(0, 150)}
            {transcription.transcriptText.length > 150 ? '…' : ''}
          </span>
          <span className="transcription-row-meta">
            <span>{formatDate(transcription.createdAt)}</span>
            <span className="meta-divider">·</span>
            <span>{transcription.language || 'Language not set'}</span>
            <span className="meta-divider">·</span>
            <span className="duration-meta"><Clock3 size={13} /> {formatDuration(transcription.duration)}</span>
          </span>
        </span>
      </Link>
      {onDelete && (
        <button
          className="icon-button row-delete"
          type="button"
          aria-label={`Delete ${transcription.title}`}
          onClick={() => onDelete(transcription)}
        >
          <Trash2 size={16} />
        </button>
      )}
    </article>
  )
}
