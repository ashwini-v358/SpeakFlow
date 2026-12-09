
import { jest } from '@jest/globals'
import { z } from 'zod'
import { validateRequest } from '../src/middleware/validateRequest.js'

describe('validateRequest middleware', () => {
  const schema = z.object({
    title: z.string().trim().min(1),
  })

  test('stores validated and transformed data in response locals', () => {
    const request = { body: { title: '  SpeakFlow  ' } }
    const response = { locals: {} }
    const next = jest.fn()

    validateRequest(schema, 'body')(request, response, next)

    expect(response.locals.body).toEqual({ title: 'SpeakFlow' })
    expect(next).toHaveBeenCalledWith()
  })

  test('passes validation errors to next middleware', () => {
    const request = { body: { title: '' } }
    const response = { locals: {} }
    const next = jest.fn()

    validateRequest(schema, 'body')(request, response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(next.mock.calls[0][0]).toMatchObject({
      statusCode: 400,
      message: 'Request validation failed.',
    })
  })
})
