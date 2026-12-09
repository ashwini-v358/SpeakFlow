const path = require('node:path')
const dotenv = require('dotenv')

dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') })

function getCliUrl(variableName) {
  const url = process.env[variableName]
  return typeof url === 'string' ? url.replace(/^postgresql:/i, 'postgres:') : url
}

const environments = {
  development: {
    url: getCliUrl('DATABASE_URL'),
    dialect: 'postgres',
    logging: false,
  },
  test: {
    url: getCliUrl('TEST_DATABASE_URL'),
    dialect: 'postgres',
    logging: false,
  },
  production: {
    url: getCliUrl('DATABASE_URL'),
    dialect: 'postgres',
    logging: false,
  },
}

module.exports = environments
