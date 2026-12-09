import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config()

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional(),
  TEST_DATABASE_URL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
})

function getPostgresUrl(value, variableName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${variableName} is required for this environment.`)
  }

  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL connection URL.`)
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error(`${variableName} must be a valid PostgreSQL connection URL.`)
  }

  return value
}

export function parseEnvironment(source) {
  const parsed = environmentSchema.safeParse(source)
  if (!parsed.success) {
    const invalidKeys = [
      ...new Set(parsed.error.issues.map((issue) => issue.path[0]).filter(Boolean)),
    ]
    throw new Error(`Invalid environment configuration: ${invalidKeys.join(', ')}.`)
  }

  const configuration = parsed.data
  const databaseVariable =
    configuration.NODE_ENV === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL'

  return Object.freeze({
    nodeEnv: configuration.NODE_ENV,
    port: configuration.PORT,
    frontendOrigin: configuration.FRONTEND_ORIGIN,
    databaseUrl: getPostgresUrl(configuration[databaseVariable], databaseVariable),
    geminiApiKey: configuration.GEMINI_API_KEY?.trim() || null,
  })
}

export const env = parseEnvironment(process.env)
