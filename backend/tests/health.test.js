import request from 'supertest'
import app from '../src/app.js'

describe('GET /api/health', () => {
  test('returns an operational status without exposing configuration', async () => {
    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok', service: 'SpeakFlow API' })
    expect(response.text).not.toContain('DATABASE_URL')
    expect(response.text).not.toContain('GEMINI_API_KEY')
  })

  test('returns a safe error for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{')

    expect(response.status).toBe(400)
    expect(response.body).toEqual({ error: 'Request body must contain valid JSON.' })
  })
})
