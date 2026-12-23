import { validateCode, validateInput } from './url.validator.js'

export function validateBody(req, res, next) {
  res.locals.input = validateInput(req.body)
  next()
}

export function validateParam(req, res, next) {
  res.locals.code = validateCode(req.params.code)
  next()
}
