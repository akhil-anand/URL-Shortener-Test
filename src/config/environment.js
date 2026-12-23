export function readEnvironment(env = process.env) {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }
  const host = env.HOST || '127.0.0.1'
  const base = URL.parse(env.BASE_URL || 'http://127.0.0.1:' + port)
  if (!base || !['http:', 'https:'].includes(base.protocol) || base.href !== base.origin + '/') {
    throw new Error('BASE_URL must be an HTTP(S) origin without credentials, path, query or fragment')
  }
  return { host, port, dbPath: env.DB_PATH || 'urls.sqlite', baseUrl: base.origin }
}
