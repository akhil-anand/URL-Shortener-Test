import { AppError } from '../errors/AppError.js'

export function check(ok, message, status = 400) {
  if (!ok) throw new AppError(message, status)
}
