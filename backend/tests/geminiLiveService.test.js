import { jest } from '@jest/globals'
import {
  connectLiveTranscription,
  createLiveTranscriptionConfig,
  getTranscriptionEvents,
  LIVE_TRANSCRIPTION_MODEL,
} from '../src/services/geminiLiveService.js'

describe('Gemini Live transcription service', () => {
  test('connects to the documented live transcription model with automatic language detection', async () => {
    const session = { close: jest.fn() }
    const client = {
      live: { connect: jest.fn().mockResolvedValue(session) },
    }
    const callbacks = { onmessage: jest.fn() }

    await expect(connectLiveTranscription({ client, callbacks })).resolves.toBe(session)
    expect(client.live.connect).toHaveBeenCalledWith({
      model: LIVE_TRANSCRIPTION_MODEL,
      config: {
        responseModalities: ['TEXT'],
        inputAudioTranscription: {},
      },
      callbacks,
    })
  })

  test('forwards interim and finalized transcription events separately', () => {
    expect(
      getTranscriptionEvents({
        serverContent: {
          interimInputTranscription: { text: 'Namaste' },
          inputTranscription: { text: 'Namaste, hello.' },
        },
      }),
    ).toEqual([
      { type: 'interim', text: 'Namaste' },
      { type: 'final', text: 'Namaste, hello.' },
    ])
  })
})
