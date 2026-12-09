export class HttpError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message)
    this.name = 'HttpError'
    this.statusCode = statusCode
    this.expose = statusCode >= 400 && statusCode < 500
    this.details = details
  }
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error)
  }

  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Request body must contain valid JSON.' })
  }

  if (error?.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Request body is too large.' })
  }

  const statusCode = Number(error?.statusCode ?? error?.status)
  if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500 && error.expose) {
    const payload = { error: error.message }
    if (Array.isArray(error.details) && error.details.length > 0) {
      payload.details = error.details
    }
    return response.status(statusCode).json(payload)
  }

  console.error('Unhandled API error.', {
    name: error?.name ?? 'Error',
    method: request.method,
    path: request.path,
  })
  return response.status(500).json({ error: 'An unexpected server error occurred.' })
}
