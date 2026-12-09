import { Sequelize } from 'sequelize'
import { env } from './env.js'
import { createTranscriptionModel } from '../models/Transcription.js'

export function getDatabaseOptions(configuration) {
  return {
    dialect: 'postgres',
    logging: false,
    pool: {
      max: configuration.nodeEnv === 'test' ? 1 : 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  }
}

export function createSequelize(configuration = env) {
  return new Sequelize(configuration.databaseUrl, getDatabaseOptions(configuration))
}

export const sequelize = createSequelize()
export const Transcription = createTranscriptionModel(sequelize)

export async function connectDatabase() {
  try {
    await sequelize.authenticate()
  } catch (error) {
    const code = error?.original?.code
    console.error(
      'PostgreSQL connection failed.',
      typeof code === 'string' ? code : 'Check the configured URL and database availability.',
    )
    throw new Error(
      'Could not connect to PostgreSQL. Verify the configured database URL and server availability.',
    )
  }
}

export function closeDatabase() {
  return sequelize.close()
}
