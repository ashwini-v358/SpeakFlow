import { HttpError } from './errorHandler.js'

export function validateRequest(schema, source) {
  return (request, response, next) => {
    const result = schema.safeParse(request[source])
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: [source, ...issue.path].join('.'),
        message: issue.message,
      }))
      return next(new HttpError(400, 'Request validation failed.', details))
    }

    response.locals[source] = result.data
    return next()
  }
}
