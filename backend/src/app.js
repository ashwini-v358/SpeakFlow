import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import healthRoutes from './routes/healthRoutes.js'
import transcriptionRoutes from './routes/transcriptionRoutes.js'

const app = express()

app.use(helmet())
app.use(cors({ origin: env.frontendOrigin }))
app.use(express.json({ limit: '1mb' }))
app.use('/api', healthRoutes)
app.use('/api/transcriptions', transcriptionRoutes)

app.use((request, response) => {
  response.status(404).json({ error: 'Route not found.' })
})

app.use(errorHandler)

export default app
