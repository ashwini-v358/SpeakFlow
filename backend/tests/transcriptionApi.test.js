import { randomUUID } from 'node:crypto'
import request from 'supertest'
import app from '../src/app.js'
import { sequelize, Transcription } from '../src/config/database.js'

const createdIds = new Set()

afterEach(async () => {
  if (createdIds.size > 0) {
    await Transcription.destroy({ where: { id: [...createdIds] } })
    createdIds.clear()
  }
})

afterAll(async () => {
  await sequelize.close()
})

describe('transcription CRUD API', () => {
  test('creates, retrieves, updates, and deletes a transcription', async () => {
    const created = await request(app).post('/api/transcriptions').send({
      title: 'Recruiter interview',
      transcriptText: 'Hello, नमस्ते.',
      language: 'Hinglish',
      duration: 42,
    })

    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject({
      title: 'Recruiter interview',
      transcriptText: 'Hello, नमस्ते.',
      language: 'Hinglish',
      duration: 42,
    })
    const { id } = created.body.data
    createdIds.add(id)

    const retrieved = await request(app).get(`/api/transcriptions/${id}`)
    expect(retrieved.status).toBe(200)
    expect(retrieved.body.data.id).toBe(id)

    const updated = await request(app).put(`/api/transcriptions/${id}`).send({
      title: 'Updated interview',
    })
    expect(updated.status).toBe(200)
    expect(updated.body.data.title).toBe('Updated interview')

    const deleted = await request(app).delete(`/api/transcriptions/${id}`)
    expect(deleted.status).toBe(204)
    expect(await request(app).get(`/api/transcriptions/${id}`)).toMatchObject({
      status: 404,
      body: { error: 'Transcription not found.' },
    })
  })

  test('searches title and transcript, filters language, and paginates results', async () => {
    const marker = `search-${randomUUID()}`
    const records = await Transcription.bulkCreate([
      {
        title: `${marker} first`,
        transcriptText: 'A project update.',
        language: 'English',
        duration: 10,
      },
      {
        title: `${marker} second`,
        transcriptText: 'A hiring discussion.',
        language: 'English',
        duration: 20,
      },
      {
        title: 'Hindi note',
        transcriptText: `${marker} third`,
        language: 'Hindi',
        duration: 30,
      },
    ])
    records.forEach((record) => createdIds.add(record.id))

    const firstPage = await request(app)
      .get('/api/transcriptions')
      .query({ search: marker, language: 'english', page: 1, limit: 1 })

    expect(firstPage.status).toBe(200)
    expect(firstPage.body.data).toHaveLength(1)
    expect(firstPage.body.pagination).toMatchObject({
      page: 1,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
    })

    const secondPage = await request(app)
      .get('/api/transcriptions')
      .query({ search: marker, language: 'ENGLISH', page: 2, limit: 1 })

    expect(secondPage.status).toBe(200)
    expect(secondPage.body.data).toHaveLength(1)
    expect(secondPage.body.data[0].id).not.toBe(firstPage.body.data[0].id)

    const transcriptMatch = await request(app)
      .get('/api/transcriptions')
      .query({ search: marker, language: 'Hindi' })
    expect(transcriptMatch.body.data).toHaveLength(1)
    expect(transcriptMatch.body.data[0].title).toBe('Hindi note')
  })

  test('returns validation errors for invalid bodies, queries, and UUIDs', async () => {
    const invalidBody = await request(app).post('/api/transcriptions').send({
      title: ' ',
      transcriptText: '',
    })
    expect(invalidBody.status).toBe(400)
    expect(invalidBody.body.error).toBe('Request validation failed.')
    expect(invalidBody.body.details.length).toBeGreaterThan(0)

    const invalidId = await request(app).get('/api/transcriptions/not-a-uuid')
    expect(invalidId.status).toBe(400)

    const invalidQuery = await request(app).get('/api/transcriptions?page=0')
    expect(invalidQuery.status).toBe(400)
  })

  test('returns 404 for a valid UUID that does not exist', async () => {
    const response = await request(app).get(`/api/transcriptions/${randomUUID()}`)
    expect(response.status).toBe(404)
    expect(response.body).toEqual({ error: 'Transcription not found.' })
  })

  test('rejects empty updates and unknown request fields', async () => {
    const emptyUpdate = await request(app)
      .put(`/api/transcriptions/${randomUUID()}`)
      .send({})
    expect(emptyUpdate.status).toBe(400)

    const unknownField = await request(app).post('/api/transcriptions').send({
      title: 'Valid title',
      transcriptText: 'Valid text',
      apiKey: 'must-not-be-accepted',
    })
    expect(unknownField.status).toBe(400)
  })
})
