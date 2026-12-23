import { initializeUrls } from './url.schema.js'
import { urlRepository } from './url.repository.js'
import { urlService } from './url.service.js'
import { urlController } from './url.controller.js'
import { urlRoutes } from './url.routes.js'

export function createUrlModule(db, baseUrl) {
  initializeUrls(db)
  const service = urlService(urlRepository(db))
  return urlRoutes(urlController(service, baseUrl))
}
