import { sequelize, Transcription } from '../src/config/database.js'

afterAll(async () => {
  await sequelize.close()
})

describe('Transcription model', () => {
  test('defaults duration to zero and generates a UUID', () => {
    const transcription = Transcription.build({
      title: 'Interview notes',
      transcriptText: 'Hello, नमस्ते.',
      language: 'Hinglish',
    })

    expect(transcription.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    )
    expect(transcription.duration).toBe(0)
    expect(Transcription.options.timestamps).toBe(true)
    expect(Transcription.rawAttributes.createdAt).toBeDefined()
    expect(Transcription.rawAttributes.updatedAt).toBeDefined()
    expect(transcription.transcriptText).toBe('Hello, नमस्ते.')
  })

  test('rejects missing required text and invalid duration without a database connection', async () => {
    const transcription = Transcription.build({
      title: ' ',
      transcriptText: '',
      duration: -1,
    })

    await expect(transcription.validate()).rejects.toMatchObject({
      name: 'SequelizeValidationError',
      errors: expect.any(Array),
    })
  })
})
