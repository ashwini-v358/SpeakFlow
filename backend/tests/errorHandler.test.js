
import { jest } from '@jest/globals'
import {
  errorHandler,
  HttpError,
} from '../src/middleware/errorHandler.js'

describe('API error handler', () => {
  const createResponse = () => {
    const response = {
      headersSent: false,
      status: jest.fn(),
      json: jest.fn(),
    }
    response.status.mockReturnValue(response)
    return response
  }

  const request = { method: 'POST', path: '/api/transcriptions' }
  const next = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('returns exposed client errors with their status and message', () => {
    const response = createResponse()

    errorHandler(new HttpError(400, 'Invalid request.'), request, response, next)

    expect(response.status).toHaveBeenCalledWith(400)
    expect(response.json).toHaveBeenCalledWith({
      error: 'Invalid request.',
    })
  })

  test('includes validation details when available', () => {
    const response = createResponse()
    const details = [{ field: 'body.title', message: 'Title is required.' }]

    errorHandler(
      new HttpError(400, 'Request validation failed.', details),
      request,
      response,
      next,
    )

    expect(response.json).toHaveBeenCalledWith({
      error: 'Request validation failed.',
      details,
    })
  })

  test('returns a safe message for unexpected server errors', () => {
    const response = createResponse()
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

    try {
      errorHandler(new Error('Database credentials leaked'), request, response, next)

      expect(response.status).toHaveBeenCalledWith(500)
      expect(response.json).toHaveBeenCalledWith({
        error: 'An unexpected server error occurred.',
      })
    } finally {
      consoleSpy.mockRestore()
    }
  })

  test('handles malformed JSON requests', () => {
    const response = createResponse()

    errorHandler(
      { type: 'entity.parse.failed' },
      request,
      response,
      next,
    )

    expect(response.status).toHaveBeenCalledWith(400)
    expect(response.json).toHaveBeenCalledWith({
      error: 'Request body must contain valid JSON.',
    })
  })

  test('forwards errors when response headers have already been sent', () => {
    const response = createResponse()
    response.headersSent = true
    const error = new Error('Response already started')

    errorHandler(error, request, response, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(response.status).not.toHaveBeenCalled()
  })
})
