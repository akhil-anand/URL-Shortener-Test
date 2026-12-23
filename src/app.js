import express from 'express'
import swagger from 'swagger-ui-express'
import { openDatabase } from './config/database.js'
import { createUrlModule } from './modules/url/url.module.js'
import { spec } from './docs/swagger.js'
import { notFound, handleError } from './common/middleware/error.middleware.js'

export function createApp(filename, baseUrl = 'http://127.0.0.1:3000') {
  const app = express()
  const db = openDatabase(filename)
  app.locals.db = db
  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))
  app.get('/health', (req, res) => {
    db.prepare('SELECT id FROM urls LIMIT 1').get()
    res.json({ status: 'ok' })
  })
  app.use('/docs', swagger.serve, swagger.setup(spec))
  app.get('/openapi.json', (req, res) => res.json(spec))
  app.use(createUrlModule(db, baseUrl))
  app.use(notFound)
  app.use(handleError)
  return app
}
