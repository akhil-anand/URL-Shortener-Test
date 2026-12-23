import { AppError } from '../errors/AppError.js'

export function notFound(req, res, next) {
  next(new AppError('Route not found', 404))
}

export function handleError(err, req, res, next) {
  if (res.headersSent) return next(err)
  const status = err.status || 500
  if (status >= 500) console.error(err)
  res.status(status).json({ error: status >= 500 ? 'Internal server error'
    : err.type === 'entity.parse.failed' ? 'Invalid JSON' : err.message })
}
