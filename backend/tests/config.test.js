import { createRequire } from 'node:module'
import { getDatabaseOptions } from '../src/config/database.js'
import { parseEnvironment } from '../src/config/env.js'

const require = createRequire(import.meta.url)
const sequelizeCliEnvironments = require('../src/config/sequelize-cli.cjs')

describe('database configuration', () => {
  test('selects TEST_DATABASE_URL in test mode, separately from development', () => {
    const configuration = parseEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://localhost:5432/speakflow_development',
      TEST_DATABASE_URL: 'postgresql://localhost:5432/speakflow_test',
    })

    expect(configuration.databaseUrl).toBe('postgresql://localhost:5432/speakflow_test')
    expect(sequelizeCliEnvironments.test.url).toBe(
      process.env.TEST_DATABASE_URL.replace(/^postgresql:/i, 'postgres:'),
    )
    expect(getDatabaseOptions(configuration)).toMatchObject({
      dialect: 'postgres',
      logging: false,
      pool: { max: 1 },
    })
  })

  test('requires a separate test database and does not include URL values in errors', () => {
    expect(() =>
      parseEnvironment({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://localhost:5432/speakflow_development',
      }),
    ).toThrow('TEST_DATABASE_URL is required for this environment.')

    const secret = 'do-not-leak'
    const malformedDatabaseUrl = `postgresql://user:${secret}` + '@localhost:invalid/speakflow'
    try {
      parseEnvironment({
        NODE_ENV: 'development',
        DATABASE_URL: malformedDatabaseUrl,
      })
    } catch (error) {
      expect(error.message).not.toContain(secret)
      expect(error.message).toContain('DATABASE_URL must be a valid PostgreSQL connection URL.')
    }
  })
})
