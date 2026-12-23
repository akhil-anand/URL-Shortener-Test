import { createApp } from './app.js'
import { readEnvironment } from './config/environment.js'

const { host, port, dbPath, baseUrl } = readEnvironment()
createApp(dbPath, baseUrl).listen(port, host, () => {
  console.log(`URL Shortener: ${baseUrl}/docs/`)
})
