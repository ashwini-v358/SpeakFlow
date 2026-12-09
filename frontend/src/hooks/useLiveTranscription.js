import { useCallback, useEffect, useRef, useState } from 'react'
import { getLiveWebSocketUrl } from '../lib/api.js'
import { float32ToPcm16 } from '../services/audioUtils.js'

function logLiveDiagnostic(level, event, details = {}) {
  console[level](`[SpeakFlow live] ${event}`, details)
}

function safeCloseReason(reason) {
  return String(reason || '')
    .replace(/((?:[?&]key|api[_-]?key)\s*[=:]\s*)["']?[^&\s"'`]+["']?/gi, '$1[REDACTED]')
    .slice(0, 300)
}

function getMicrophoneError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return 'Microphone access was denied. Allow microphone access in your browser and try again.'
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return 'No microphone was found. Connect a microphone and try again.'
  }
  if (error?.name === 'NotReadableError') {
    return 'The microphone is busy or unavailable to this browser.'
  }
  return error?.message || 'Could not start microphone recording.'
}

export function useLiveTranscription() {
  const [status, setStatus] = useState('idle')
  const [finalText, setFinalText] = useState('')
  const [interimText, setInterimText] = useState('')
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')
  const statusRef = useRef('idle')
  const mountedRef = useRef(false)
  const resourcesRef = useRef({})
  const startedAtRef = useRef(0)
  const elapsedBeforeStartRef = useRef(0)
  const timerRef = useRef(null)
  const stopRequestedRef = useRef(false)

  const setCurrentStatus = useCallback((nextStatus) => {
    statusRef.current = nextStatus
    if (mountedRef.current) setStatus(nextStatus)
  }, [])

  const releaseAudio = useCallback(() => {
    const { stream, source, processor, gain, context } = resourcesRef.current
    resourcesRef.current = {}

    if (processor) {
      processor.onaudioprocess = null
      processor.disconnect()
    }
    source?.disconnect()
    gain?.disconnect()
    stream?.getTracks().forEach((track) => track.stop())
    if (context && context.state !== 'closed') {
      context.close().catch(() => {
        console.warn('Audio capture context did not close cleanly.')
      })
    }
    clearInterval(timerRef.current)
    timerRef.current = null
  }, [])

  const handleSocketMessage = useCallback((message) => {
    if (message.type === 'interim') {
      logLiveDiagnostic('debug', 'Interim transcription received', { characters: message.text.length })
      setInterimText(message.text)
    } else if (message.type === 'final') {
      logLiveDiagnostic('info', 'Final transcription received', { characters: message.text.length })
      setFinalText((previous) => [previous, message.text].filter(Boolean).join(' '))
      setInterimText('')
    } else if (message.type === 'ready') {
      logLiveDiagnostic('info', 'Backend and Gemini session ready', { model: message.model })
    } else if (message.type === 'error') {
      logLiveDiagnostic('error', 'Live relay returned an error', {
        code: message.code,
        message: safeCloseReason(message.message),
      })
      stopRequestedRef.current = false
      setError(message.message || 'Live transcription stopped unexpectedly.')
      setCurrentStatus('error')
      releaseAudio()
    }
  }, [releaseAudio, setCurrentStatus])

  const connectSocket = useCallback(() => new Promise((resolve, reject) => {
    const url = getLiveWebSocketUrl()
    const socket = new WebSocket(url)
    socket.binaryType = 'arraybuffer'
    resourcesRef.current.socket = socket

    let settled = false
    const readyTimeout = setTimeout(() => {
      if (!settled) {
        settled = true
        reject(new Error('The live transcription service did not become ready in time.'))
        socket.close()
      }
    }, 15000)

    socket.onopen = () => {
    logLiveDiagnostic('info', 'Browser-to-backend WebSocket opened', {
      path: new URL(url).pathname,
    })
    }

    socket.onmessage = (event) => {
      let message
      try {
        message = JSON.parse(event.data)
      } catch {
      logLiveDiagnostic('error', 'Backend returned a non-JSON WebSocket message')
        if (!settled) {
          settled = true
          clearTimeout(readyTimeout)
          reject(new Error('The live transcription service returned an invalid response.'))
        }
        return
      }

      handleSocketMessage(message)
      if (message.type === 'ready' && !settled) {
        settled = true
        clearTimeout(readyTimeout)
        resolve(socket)
      } else if (message.type === 'error' && !settled) {
        settled = true
        clearTimeout(readyTimeout)
        reject(new Error(message.message || 'The live transcription service is unavailable.'))
      }
    }

    socket.onerror = () => {
      logLiveDiagnostic('error', 'Browser-to-backend WebSocket error')
      if (!settled) {
        settled = true
        clearTimeout(readyTimeout)
        reject(new Error('Could not connect to the live transcription service.'))
      } else if (['connecting', 'recording', 'paused'].includes(statusRef.current)) {
        setError('The live transcription connection encountered an error.')
        setCurrentStatus('error')
        releaseAudio()
      }
    }

    socket.onclose = (event) => {
      logLiveDiagnostic('warn', 'Browser-to-backend WebSocket closed', {
        code: event.code,
        reason: safeCloseReason(event.reason),
        wasClean: event.wasClean,
      })
      if (!settled) {
        settled = true
        clearTimeout(readyTimeout)
        reject(new Error('The live transcription connection closed before it was ready.'))
      } else if (statusRef.current === 'stopping' || stopRequestedRef.current) {
        stopRequestedRef.current = false
        setCurrentStatus('stopped')
        releaseAudio()
      } else if (['connecting', 'recording', 'paused'].includes(statusRef.current)) {
        setError('The live transcription connection was lost. Start a new recording to continue.')
        setCurrentStatus('error')
        releaseAudio()
      }
    }
  }), [handleSocketMessage, releaseAudio, setCurrentStatus])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording requires a supported browser and a secure connection.')
      setCurrentStatus('error')
      return
    }

    setError('')
    setFinalText('')
    setInterimText('')
    setDuration(0)
    elapsedBeforeStartRef.current = 0
    stopRequestedRef.current = false
    setCurrentStatus('connecting')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      resourcesRef.current.stream = stream
      logLiveDiagnostic('info', 'Microphone access granted', {
        audioTracks: stream.getAudioTracks().length,
      })

      const socket = await connectSocket()
      if (socket.readyState !== WebSocket.OPEN || statusRef.current === 'error') {
        throw new Error('The live transcription connection closed before audio capture started.')
      }
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext
      if (!AudioContextConstructor) {
        throw new Error('This browser does not support audio capture.')
      }

      const context = new AudioContextConstructor({ sampleRate: 16000 })
      resourcesRef.current.context = context
      await context.resume()
      if (socket.readyState !== WebSocket.OPEN || statusRef.current === 'error') {
        throw new Error('The live transcription connection closed before audio capture started.')
      }

      const source = context.createMediaStreamSource(stream)
      const processor = context.createScriptProcessor(2048, 1, 1)
      const gain = context.createGain()
      gain.gain.value = 0
      resourcesRef.current.source = source
      resourcesRef.current.processor = processor
      resourcesRef.current.gain = gain

      let audioChunkCount = 0
      processor.onaudioprocess = (event) => {
        if (statusRef.current !== 'recording' || socket.readyState !== WebSocket.OPEN) return
        try {
          const pcm = float32ToPcm16(event.inputBuffer.getChannelData(0), context.sampleRate)
          if (pcm.length > 0) {
            socket.send(pcm)
            audioChunkCount += 1
            if (audioChunkCount === 1 || audioChunkCount % 100 === 0) {
              logLiveDiagnostic('debug', 'PCM audio chunk sent to backend', {
                chunks: audioChunkCount,
                bytes: pcm.byteLength,
                sourceSampleRate: context.sampleRate,
                targetSampleRate: 16000,
                format: 'pcm_s16le',
              })
            }
          }
        } catch (audioError) {
          logLiveDiagnostic('error', 'Microphone audio chunk send failed', {
            name: audioError?.name || 'Error',
            message: safeCloseReason(audioError?.message),
          })
          setError('Microphone audio could not be sent to live transcription.')
          setCurrentStatus('error')
          releaseAudio()
          if (socket.readyState < WebSocket.CLOSING) socket.close()
        }
      }

      source.connect(processor)
      processor.connect(gain)
      gain.connect(context.destination)

      logLiveDiagnostic('info', 'PCM audio capture configured', {
        sampleRate: context.sampleRate,
        processorFrames: processor.bufferSize,
        expectedBytesPerChunk: processor.bufferSize * 2,
      })
      startedAtRef.current = Date.now()
      setCurrentStatus('recording')
      timerRef.current = setInterval(() => {
        const elapsed = elapsedBeforeStartRef.current
          + (statusRef.current === 'recording' ? Date.now() - startedAtRef.current : 0)
        setDuration(Math.floor(elapsed / 1000))
      }, 250)
    } catch (startError) {
      const socket = resourcesRef.current.socket
      logLiveDiagnostic('error', 'Recording start failed', {
        name: startError?.name || 'Error',
        message: safeCloseReason(startError?.message),
      })
      releaseAudio()
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
      setError(getMicrophoneError(startError))
      setCurrentStatus('error')
    }
  }, [connectSocket, releaseAudio, setCurrentStatus])

  const pause = useCallback(() => {
    if (statusRef.current !== 'recording') return
    elapsedBeforeStartRef.current += Date.now() - startedAtRef.current
    const socket = resourcesRef.current.socket
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'pause' }))
    }
    setCurrentStatus('paused')
  }, [setCurrentStatus])

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return
    const socket = resourcesRef.current.socket
    if (socket?.readyState !== WebSocket.OPEN) {
      setError('The live transcription connection is no longer available.')
      setCurrentStatus('error')
      releaseAudio()
      return
    }
    startedAtRef.current = Date.now()
    socket.send(JSON.stringify({ type: 'resume' }))
    setCurrentStatus('recording')
  }, [releaseAudio, setCurrentStatus])

  const stop = useCallback(() => {
    if (!['recording', 'paused'].includes(statusRef.current)) return

    if (statusRef.current === 'recording') {
      elapsedBeforeStartRef.current += Date.now() - startedAtRef.current
    }
    setDuration(Math.floor(elapsedBeforeStartRef.current / 1000))
    setCurrentStatus('stopping')
    stopRequestedRef.current = true

    const socket = resourcesRef.current.socket
    releaseAudio()
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'stop' }))
    } else {
      stopRequestedRef.current = false
      setCurrentStatus('stopped')
    }
  }, [releaseAudio, setCurrentStatus])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      const socket = resourcesRef.current.socket
      releaseAudio()
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
    }
  }, [releaseAudio])

  return {
    status,
    finalText,
    interimText,
    transcriptText: [finalText, interimText].filter(Boolean).join(' '),
    duration,
    error,
    start,
    pause,
    resume,
    stop,
  }
}
