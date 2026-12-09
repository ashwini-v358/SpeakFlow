import { createServer } from 'node:http'
import { jest } from '@jest/globals'
import WebSocket from 'ws'
import { env } from '../src/config/env.js'
import { attachLiveWebSocket } from '../src/services/liveWebSocket.js'

let server
let liveWebSocket
let socket
let port
let session
let liveCallbacks
let receivedMessages
let waiters

function waitForMessage(type) {
  const existingIndex = receivedMessages.findIndex((message) => message.type === type)
  if (existingIndex >= 0) {
    return Promise.resolve(receivedMessages.splice(existingIndex, 1)[0])
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${type}.`)), 3000)
    waiters.push({
      type,
      resolve(message) {
        clearTimeout(timer)
        resolve(message)
      },
    })
  })
}

async function connectClient() {
  socket = new WebSocket(`ws://127.0.0.1:${port}/api/live`, {
    headers: { origin: new URL(env.frontendOrigin).origin },
  })
  receivedMessages = []
  waiters = []
  socket.on('message', (data) => {
    const message = JSON.parse(data.toString())
    const waiterIndex = waiters.findIndex((waiter) => waiter.type === message.type)
    if (waiterIndex >= 0) {
      waiters.splice(waiterIndex, 1)[0].resolve(message)
    } else {
      receivedMessages.push(message)
    }
  })
  socket.on('error', () => {})
  return waitForMessage('ready')
}

beforeAll(async () => {
  server = createServer()
  liveWebSocket = attachLiveWebSocket(server, {
    sessionFactory: async ({ callbacks }) => {
      liveCallbacks = callbacks
      return session
    },
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  port = server.address().port
})

beforeEach(() => {
  session = {
    sendRealtimeInput: jest.fn(),
    close: jest.fn(),
  }
  liveCallbacks = undefined
})

afterEach(async () => {
  if (socket && socket.readyState !== WebSocket.CLOSED) {
    await new Promise((resolve) => {
      socket.once('close', resolve)
      socket.close()
    })
  }
})

afterAll(async () => {
  liveWebSocket.close()
  await new Promise((resolve) => server.close(resolve))
})

describe('Live transcription WebSocket proxy', () => {
  test('relays binary PCM, pause/resume controls, and incremental transcription', async () => {
    const readyPromise = connectClient()
    await expect(readyPromise).resolves.toMatchObject({
      type: 'ready',
      model: 'gemini-3.5-transcribe-live',
    })

    socket.send(Buffer.from([0, 0, 1, 0]))
    socket.send(JSON.stringify({ type: 'pause' }))
    await waitForMessage('paused')
    expect(session.sendRealtimeInput).toHaveBeenCalledTimes(1)
    expect(session.sendRealtimeInput).toHaveBeenCalledWith({
      audio: { data: 'AAABAA==', mimeType: 'audio/pcm;rate=16000' },
    })

    socket.send(Buffer.from([2, 0, 3, 0]))
    socket.send(JSON.stringify({ type: 'resume' }))
    await waitForMessage('resumed')
    socket.send(Buffer.from([4, 0, 5, 0]))
    socket.send(JSON.stringify({ type: 'stop' }))
    await waitForMessage('stopping')

    expect(session.sendRealtimeInput).toHaveBeenCalledTimes(3)
    expect(session.sendRealtimeInput).toHaveBeenLastCalledWith({ audioStreamEnd: true })

    liveCallbacks.onmessage({
      serverContent: { interimInputTranscription: { text: 'Hello' } },
    })
    liveCallbacks.onmessage({
      serverContent: { inputTranscription: { text: 'Hello there.' } },
    })
    await expect(waitForMessage('interim')).resolves.toMatchObject({ text: 'Hello' })
    await expect(waitForMessage('final')).resolves.toMatchObject({ text: 'Hello there.' })
  })

  test('rejects invalid control messages and closes the client', async () => {
    const readyPromise = connectClient()
    await readyPromise
    const errorPromise = waitForMessage('error')
    socket.send(JSON.stringify({ type: 'configure', apiKey: 'not-accepted' }))

    await expect(errorPromise).resolves.toMatchObject({ code: 'INVALID_LIVE_MESSAGE' })
    expect(session.sendRealtimeInput).not.toHaveBeenCalled()
  })

  test('reports Gemini billing restrictions instead of a generic connection close', async () => {
    const readyPromise = connectClient()
    await readyPromise
    const errorPromise = waitForMessage('error')

    liveCallbacks.onclose({
      code: 1008,
      reason: 'The Gemini API free tier is not available for this project. Set up billing.',
      wasClean: true,
    })

    await expect(errorPromise).resolves.toMatchObject({
      code: 'LIVE_BILLING_REQUIRED',
      message: 'Gemini Live requires billing to be enabled for the Google project associated with the backend API key.',
    })
  })
})
