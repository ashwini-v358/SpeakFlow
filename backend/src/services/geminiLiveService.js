import { GoogleGenAI, Modality } from '@google/genai'
import { env } from '../config/env.js'

export const LIVE_TRANSCRIPTION_MODEL = 'gemini-3.5-transcribe-live'

export function isLiveTranscriptionConfigured() {
  return Boolean(env.geminiApiKey)
}

export function createLiveApiClient() {
  if (!env.geminiApiKey) {
    const error = new Error('Gemini Live is not configured on the backend.')
    error.code = 'GEMINI_API_KEY_MISSING'
    throw error
  }

  return new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: { apiVersion: 'v1beta' },
  })
}

export function createLiveTranscriptionConfig() {
  return {
    responseModalities: [Modality.TEXT],
    // The installed SDK rejects `languageCodes` for the Gemini API; an empty config retains auto-detection.
    inputAudioTranscription: {},
  }
}

export function getTranscriptionEvents(message) {
  const content = message?.serverContent
  const events = []
  const interimText = content?.interimInputTranscription?.text
  const finalText = content?.inputTranscription?.text

  if (typeof interimText === 'string') {
    events.push({ type: 'interim', text: interimText })
  }
  if (typeof finalText === 'string') {
    events.push({ type: 'final', text: finalText })
  }

  return events
}

export function connectLiveTranscription({ client = createLiveApiClient(), callbacks }) {
  return client.live.connect({
    model: LIVE_TRANSCRIPTION_MODEL,
    config: createLiveTranscriptionConfig(),
    callbacks,
  })
}
