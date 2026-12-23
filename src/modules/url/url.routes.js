import { Router } from 'express'
import { validateBody, validateParam } from './url.middleware.js'

export function urlRoutes(controller) {
  const router = Router()
  router.post('/urls', validateBody, controller.create)
  router.get('/urls/:code/analytics', validateParam, controller.analytics)
  router.get('/r/:code', validateParam, controller.redirect)
  return router
}
