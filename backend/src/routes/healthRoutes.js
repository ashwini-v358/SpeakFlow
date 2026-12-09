import { Router } from 'express'
import { isLiveTranscriptionConfigured, LIVE_TRANSCRIPTION_MODEL } from '../services/geminiLiveService.js'

const router = Router()

router.get('/health', (request, response) => {
  response.status(200).json({ status: 'ok', service: 'SpeakFlow API' })
})

router.get('/live/status', (request, response) => {
  response.status(200).json({
    available: isLiveTranscriptionConfigured(),
    model: LIVE_TRANSCRIPTION_MODEL,
  })
})

export default router
