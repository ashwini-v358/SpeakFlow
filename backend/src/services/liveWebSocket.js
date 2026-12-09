import { randomUUID } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import { z } from 'zod'
import { env } from '../config/env.js'
import {
  connectLiveTranscription,
  getTranscriptionEvents,
} from './geminiLiveService.js'

const controlSchema = z.object({
  type: z.enum(['pause', 'resume', 'stop']),
}).strict()
const MAX_AUDIO_CHUNK_BYTES = 64 * 1024
const MAX_SESSION_DURATION_MS = 9 * 60 * 1000
const STOP_GRACE_PERIOD_MS = 1200
const BILLING_REQUIRED_MESSAGE =
  'Gemini Live requires billing to be enabled for the Google project associated with the backend API key.'

function safeDiagnostic(value) {
  let text = String(value ?? '')
  if (env.geminiApiKey) text = text.replaceAll(env.geminiApiKey, '[REDACTED]')
  return text
    .replace(/((?:[?&]key|api[_-]?key)\s*[=:]\s*)["']?[^&\s"'`]+["']?/gi, '$1[REDACTED]')
    .replace(/wss?:\/\/[^\s"'`]+/gi, '[WebSocket URL]')
    .slice(0, 500)
}

function describeError(error) {
  return {
    name: safeDiagnostic(error?.name || error?.constructor?.name || 'Error'),
    code: safeDiagnostic(error?.code),
    status: error?.status ?? error?.response?.status ?? null,
    message: safeDiagnostic(
      typeof error === 'string' ? error : error?.message || 'No error message provided.',
    ),
  }
}

function sendJson(socket, value) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(value))
  }
}

function rejectUpgrade(socket, status, message) {
  socket.write(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`)
  socket.destroy()
}

function handleLiveClient(socket, sessionFactory, connectionId) {
  let upstreamSession
  let paused = false
  let stopping = false
  let clientClosed = false
  let upstreamClosed = false
  let stopTimer
  let sessionTimer
  let audioChunkCount = 0

  const log = (level, event, details = {}) => {
    console[level](`[SpeakFlow live] ${event}`, { connectionId, ...details })
  }

  const closeUpstream = () => {
    if (!upstreamSession || upstreamClosed) return
    upstreamClosed = true
    try {
      upstreamSession.close()
      log('info', 'Gemini session close requested')
    } catch {
      log('error', 'Gemini session close failed')
    }
  }

  const finishSession = (code = 1000, reason = 'Live transcription ended.') => {
    clearTimeout(stopTimer)
    clearTimeout(sessionTimer)
    closeUpstream()
    if (socket.readyState === WebSocket.OPEN) {
      socket.close(code, reason)
    }
  }

  const failSession = (code, message, closeCode = 1011) => {
    log('error', 'Live session failed', { code, message: safeDiagnostic(message), closeCode })
    sendJson(socket, { type: 'error', code, message })
    finishSession(closeCode, message)
  }

  const callbacks = {
    onopen() {
      log('info', 'Gemini WebSocket opened')
    },
    onmessage(message) {
      log('debug', 'Gemini message received', {
        fields: Object.keys(message || {}),
      })
      if (message?.setupComplete) {
        log('info', 'Gemini setup response received')
      }
      if (message?.error) {
        log('error', 'Gemini error response', { error: describeError(message.error) })
      }

      const events = getTranscriptionEvents(message)
      if (events.length > 0) {
        log('info', 'Gemini transcription event', {
          types: events.map((event) => event.type),
          textLengths: events.map((event) => event.text.length),
        })
      }
      for (const event of events) {
        sendJson(socket, event)
      }
    },
    onerror(error) {
      log('error', 'Gemini WebSocket error', { error: describeError(error) })
      failSession('LIVE_CONNECTION_ERROR', 'The live transcription connection failed.')
    },
    onclose(event) {
      const reason = safeDiagnostic(event?.reason)
      log('warn', 'Gemini WebSocket closed', {
        code: event?.code ?? null,
        reason,
        wasClean: event?.wasClean ?? null,
      })
      if (!stopping && !clientClosed) {
        if (/free tier.{0,80}(not available|unavailable)|billing/i.test(reason)) {
          failSession('LIVE_BILLING_REQUIRED', BILLING_REQUIRED_MESSAGE)
          return
        }
        failSession('LIVE_CONNECTION_CLOSED', 'The live transcription connection closed.')
      }
    },
  }

  socket.on('close', (code, reason) => {
    clientClosed = true
    clearTimeout(stopTimer)
    clearTimeout(sessionTimer)
    log('info', 'Browser WebSocket closed', {
      code,
      reason: safeDiagnostic(reason.toString()),
    })
    closeUpstream()
  })
  socket.on('error', (error) => {
    clientClosed = true
    clearTimeout(stopTimer)
    clearTimeout(sessionTimer)
    log('warn', 'Browser WebSocket error', { error: describeError(error) })
    closeUpstream()
  })
  socket.on('message', (data, isBinary) => {
    if (!upstreamSession || stopping) {
      failSession('LIVE_SESSION_NOT_READY', 'The live transcription session is not ready.', 1008)
      return
    }

    if (isBinary) {
      const audio = Buffer.isBuffer(data) ? data : Buffer.from(data)
      if (audio.length === 0 || audio.length > MAX_AUDIO_CHUNK_BYTES || audio.length % 2 !== 0) {
        failSession('INVALID_AUDIO_CHUNK', 'Audio chunks must contain valid 16-bit PCM data.', 1009)
        return
      }
      if (paused) return

      audioChunkCount += 1
      if (audioChunkCount === 1 || audioChunkCount % 100 === 0) {
        log('debug', 'PCM audio chunk received', {
          chunks: audioChunkCount,
          bytes: audio.length,
          sampleRate: 16000,
          encoding: 'pcm_s16le',
        })
      }
      try {
        upstreamSession.sendRealtimeInput({
          audio: {
            data: audio.toString('base64'),
            mimeType: 'audio/pcm;rate=16000',
          },
        })
      } catch (error) {
        log('error', 'Audio chunk forwarding failed', { error: describeError(error) })
        failSession('LIVE_AUDIO_SEND_FAILED', 'Audio could not be sent to live transcription.')
      }
      return
    }

    let message
    try {
      message = JSON.parse(data.toString())
    } catch {
      failSession('INVALID_LIVE_MESSAGE', 'Live control messages must be valid JSON.', 1007)
      return
    }

    const parsed = controlSchema.safeParse(message)
    if (!parsed.success) {
      failSession('INVALID_LIVE_MESSAGE', 'The live control message is not supported.', 1008)
      return
    }

    if (parsed.data.type === 'pause') {
      paused = true
      log('info', 'Audio forwarding paused')
      sendJson(socket, { type: 'paused' })
    } else if (parsed.data.type === 'resume') {
      paused = false
      log('info', 'Audio forwarding resumed')
      sendJson(socket, { type: 'resumed' })
    } else {
      stopping = true
      log('info', 'Live session stop requested', { audioChunksReceived: audioChunkCount })
      try {
        upstreamSession.sendRealtimeInput({ audioStreamEnd: true })
        sendJson(socket, { type: 'stopping' })
        stopTimer = setTimeout(() => finishSession(), STOP_GRACE_PERIOD_MS)
        stopTimer.unref()
      } catch {
        failSession('LIVE_STOP_FAILED', 'The live transcription session could not be stopped.')
      }
    }
  })

  Promise.resolve()
    .then(() => {
      log('info', 'Opening Gemini Live session', { model: 'gemini-3.5-transcribe-live' })
      return sessionFactory({ callbacks })
    })
    .then((session) => {
      upstreamSession = session
      if (clientClosed || socket.readyState !== WebSocket.OPEN) {
        closeUpstream()
        return
      }

      log('info', 'Gemini Live session ready', { model: 'gemini-3.5-transcribe-live' })
      sendJson(socket, { type: 'ready', model: 'gemini-3.5-transcribe-live' })
      sessionTimer = setTimeout(() => {
        if (stopping) return
        stopping = true
        try {
          upstreamSession.sendRealtimeInput({ audioStreamEnd: true })
          sendJson(socket, {
            type: 'error',
            code: 'LIVE_SESSION_LIMIT',
            message: 'This live session reached its nine-minute limit. Start a new session to continue.',
          })
          stopTimer = setTimeout(() => finishSession(1000, 'Live session limit reached.'), STOP_GRACE_PERIOD_MS)
          stopTimer.unref()
        } catch {
          failSession('LIVE_STOP_FAILED', 'The live transcription session could not be stopped.')
        }
      }, MAX_SESSION_DURATION_MS)
      sessionTimer.unref()
    })
    .catch((error) => {
      const missingKey = error?.code === 'GEMINI_API_KEY_MISSING'
      log('error', 'Gemini Live session setup failed', { error: describeError(error) })
      failSession(
        missingKey ? 'LIVE_API_NOT_CONFIGURED' : 'LIVE_API_UNAVAILABLE',
        missingKey
          ? 'Live transcription is not configured on the backend.'
          : 'The live transcription service is currently unavailable.',
      )
    })
}

export function attachLiveWebSocket(server, {
  sessionFactory = connectLiveTranscription,
} = {}) {
  const webSocketServer = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_AUDIO_CHUNK_BYTES,
  })

  webSocketServer.on('connection', (socket) => {
    const connectionId = randomUUID()
    console.info('[SpeakFlow live] Browser WebSocket connected', { connectionId })
    handleLiveClient(socket, sessionFactory, connectionId)
  })

  const onUpgrade = (request, socket, head) => {
    let pathname
    try {
      pathname = new URL(request.url, 'http://localhost').pathname
    } catch {
      rejectUpgrade(socket, 400, 'Bad Request')
      return
    }

    if (pathname !== '/api/live') {
      console.warn('[SpeakFlow live] Rejected WebSocket upgrade', { reason: 'Unexpected path' })
      rejectUpgrade(socket, 404, 'Not Found')
      return
    }

    const expectedOrigin = new URL(env.frontendOrigin).origin
    if (request.headers.origin !== expectedOrigin) {
      console.warn('[SpeakFlow live] Rejected WebSocket upgrade', { reason: 'Origin mismatch' })
      rejectUpgrade(socket, 403, 'Forbidden')
      return
    }

    webSocketServer.handleUpgrade(request, socket, head, (client) => {
      webSocketServer.emit('connection', client, request)
    })
  }

  server.on('upgrade', onUpgrade)

  return {
    close() {
      server.off('upgrade', onUpgrade)
      for (const client of webSocketServer.clients) {
        client.close(1001, 'Server shutting down.')
      }
      webSocketServer.close()
    },
  }
}
