const code = { type: 'string', pattern: '^[A-Za-z0-9_-]{3,32}$', example: 'guide' }
const url = { type: 'string', format: 'uri', maxLength: 2048, example: 'https://example.org/guide' }
const timestamp = { type: 'string', format: 'date-time' }
const link = { code, url, createdAt: timestamp }
const parameters = [{ in: 'path', name: 'code', required: true, schema: code }]
const content = properties => ({
  'application/json': { schema: { type: 'object', properties } }
})
const error = description => ({ description, content: content({ error: { type: 'string' } }) })
const errors = { 400: error('Invalid code'), 404: error('Short link not found') }
const redirect = {
  description: 'Temporary redirect to the original URL',
  headers: { Location: { schema: url } }
}

export const spec = {
  openapi: '3.0.3',
  info: { title: 'URL Shortener', version: '1.0.0' },
  paths: {
    '/urls': {
      post: {
        summary: 'Shorten an HTTP(S) URL',
        description: 'Omit code to generate an eight-character alias.',
        requestBody: { required: true, content: { 'application/json': { schema: {
          type: 'object', required: ['url'], properties: { url, code }, additionalProperties: false
        } } } },
        responses: {
          201: { description: 'Link created', content: content({ ...link, shortUrl: { type: 'string', format: 'uri' } }) },
          400: error('Invalid input'), 409: error('Code already in use')
        }
      }
    },
    '/r/{code}': {
      parameters,
      get: {
        summary: 'Count a click and redirect',
        description: 'Open shortUrl in your browser. Swagger may follow the redirect and encounter cross-origin restrictions.',
        responses: { 302: redirect, ...errors }
      },
      head: { summary: 'Check the destination without counting a click', responses: { 302: redirect, ...errors } }
    },
    '/urls/{code}/analytics': {
      parameters,
      get: {
        summary: 'Get total and daily clicks in UTC',
        responses: {
          200: { description: 'Newest active day first', content: content({
            ...link, totalClicks: { type: 'integer' }, lastClickedAt: { ...timestamp, nullable: true },
            daily: { type: 'array', items: { type: 'object', properties: {
              day: { type: 'string', format: 'date' }, clicks: { type: 'integer' }
            } } }
          }) },
          ...errors
        }
      }
    },
    '/health': { get: { summary: 'Check database availability', responses: {
      200: { description: 'Healthy', content: content({ status: { type: 'string', example: 'ok' } }) }
    } } }
  }
}
