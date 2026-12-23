import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'
import { urlRepository } from '../src/modules/url/url.repository.js'
import { urlService } from '../src/modules/url/url.service.js'
import { readEnvironment } from '../src/config/environment.js'

const url = 'https://example.org/a?q=1&x=2#section'

async function setup(t) {
  const app = createApp(':memory:', 'https://short.example')
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const db = app.locals.db
  t.after(() => {
    server.close()
    db.close()
  })
  const request = (path, method = 'GET') => fetch('http://127.0.0.1:' + server.address().port + path,
    { method, redirect: 'manual' })
  const post = body => fetch('http://127.0.0.1:' + server.address().port + '/urls', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  return { request, post, db }
}

test('generated link preserves destination and counts only GET redirects', async t => {
  const { request, post } = await setup(t)
  const created = await post({ url })
  assert.equal(created.status, 201)
  const { code, shortUrl } = await created.json()
  assert.match(code, /^[a-zA-Z0-9_-]{8}$/)
  assert.equal(shortUrl, 'https://short.example/r/' + code)
  assert.equal(created.headers.get('location'), shortUrl)
  const path = '/r/' + code
  const stats = async () => (await request('/urls/' + code + '/analytics')).json()
  assert.equal((await request(path, 'HEAD')).status, 302)
  assert.equal((await stats()).totalClicks, 0)
  assert.equal((await stats()).lastClickedAt, null)
  for (let i = 0; i < 3; i++) {
    const response = await request(path)
    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), url)
    assert.equal(response.headers.get('cache-control'), 'no-store')
  }
  assert.equal((await stats()).totalClicks, 3)
})

test('custom aliases are case sensitive and cannot be overwritten', async t => {
  const { request, post } = await setup(t)
  assert.equal((await post({ url, code: 'Guide' })).status, 201)
  assert.equal((await post({ url: 'https://example.com', code: 'Guide' })).status, 409)
  assert.equal((await request('/r/Guide')).headers.get('location'), url)
  assert.equal((await request('/r/guide')).status, 404)
  assert.equal((await request('/urls/guide/analytics')).status, 404)
})

test('reject invalid destinations and aliases', async t => {
  const { post, request } = await setup(t)
  for (const body of [{}, { url: 'javascript:alert(1)' }, { url: 'https://user:pass@example.org' },
    { url: 'https://' }, { url: '/relative' }, { url, code: 'a b' }, { url, extra: true }]) {
    assert.equal((await post(body)).status, 400)
  }
  assert.equal((await request('/r/xx')).status, 400)
})

test('UTC daily counters isolate links and queries use indexes', async t => {
  const { db } = await setup(t)
  let time = '2026-01-01T23:59:59.000Z'
  const service = urlService(urlRepository(db), () => time)
  for (const code of ['one', 'two']) service.create({ url, code })
  service.resolve('one', true)
  time = '2026-01-02T00:00:00.000Z'
  service.resolve('one', true)
  service.resolve('one', true)
  assert.equal(service.analytics('two').totalClicks, 0)
  const stats = service.analytics('one')
  assert.equal(stats.lastClickedAt, time)
  assert.deepEqual(stats.daily, [{ day: '2026-01-02', clicks: 2 }, { day: '2026-01-01', clicks: 1 }])
  for (const query of ["SELECT * FROM urls WHERE code='one'",
    'SELECT * FROM daily_clicks WHERE url_id=1 ORDER BY day DESC']) {
    assert.match(db.prepare('EXPLAIN QUERY PLAN ' + query).get().detail, /SEARCH .* USING /)
  }
})

test('health and API docs', async t => {
  const { request } = await setup(t)
  assert.equal((await request('/health')).status, 200)
  assert.match(await (await request('/docs/')).text(), /swagger-ui/)
  assert.ok((await (await request('/openapi.json')).json()).paths['/r/{code}'].get)
})

test('public origin overrides are validated', () => {
  assert.equal(readEnvironment({ BASE_URL: 'https://links.example/' }).baseUrl, 'https://links.example')
  assert.throws(() => readEnvironment({ BASE_URL: 'https://example.org/path' }), /BASE_URL/)
})
