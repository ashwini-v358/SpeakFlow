const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (response.status === 204) return null

  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const error = new Error(payload?.error || 'The request could not be completed.')
    error.status = response.status
    error.details = payload?.details || []
    throw error
  }

  return payload
}

export function getLiveWebSocketUrl() {
  const url = new URL(`${API_BASE_URL}/live`, window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export function getLiveStatus() {
  return request('/live/status')
}

export function getTranscriptions(query = {}) {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  })
  const search = params.toString()
  return request(`/transcriptions${search ? `?${search}` : ''}`)
}

export function getTranscription(id) {
  return request(`/transcriptions/${encodeURIComponent(id)}`)
}

export function createTranscription(transcription) {
  return request('/transcriptions', {
    method: 'POST',
    body: JSON.stringify(transcription),
  })
}

export function updateTranscription(id, changes) {
  return request(`/transcriptions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(changes),
  })
}

export function deleteTranscription(id) {
  return request(`/transcriptions/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
