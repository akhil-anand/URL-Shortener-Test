import test from 'node:test'
import assert from 'node:assert/strict'
import { readEnvironment } from '../src/config/environment.js'

test('configuration defaults and overrides', () => {
  assert.deepEqual(readEnvironment({}), { host: '127.0.0.1', port: 3000, dbPath: 'urls.sqlite', baseUrl: 'http://127.0.0.1:3000' })
  assert.deepEqual(readEnvironment({ HOST: '0.0.0.0', PORT: '8080', DB_PATH: ':memory:' }),
    { host: '0.0.0.0', port: 8080, dbPath: ':memory:', baseUrl: 'http://127.0.0.1:8080' })
})

test('invalid ports fail before opening the database', () => {
  for (const PORT of ['-1', '0', '65536', '3.5', 'abc']) {
    assert.throws(() => readEnvironment({ PORT }), /PORT/)
  }
})
