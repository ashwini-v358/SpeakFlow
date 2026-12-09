import dotenv from 'dotenv'

dotenv.config()
process.env.NODE_ENV = 'test'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be configured before running backend tests.')
}
