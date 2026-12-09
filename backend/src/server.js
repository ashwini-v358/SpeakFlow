import { createServer } from 'node:http'
import app from './app.js'
import { closeDatabase, connectDatabase } from './config/database.js'
import { env } from './config/env.js'
import { attachLiveWebSocket } from './services/liveWebSocket.js'

async function startServer() {
  await connectDatabase()

  const server = createServer(app)
  const liveWebSocket = attachLiveWebSocket(server)
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening)
      reject(error)
    }
    const onListening = () => {
      server.off('error', onError)
      resolve()
    }

    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(env.port)
  })

  console.info(`SpeakFlow API listening on port ${env.port}.`)

  const shutdown = (signal) => {
    liveWebSocket.close()
    server.close(async (error) => {
      if (error) {
        console.error(`HTTP server failed to close after ${signal}.`)
        process.exitCode = 1
      }

      try {
        await closeDatabase()
      } catch {
        console.error('PostgreSQL connection failed to close cleanly.')
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

startServer().catch((error) => {
  console.error(`SpeakFlow startup failed: ${error.message}`)
  process.exitCode = 1
})
