// Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApi } from './api.js'
import { validate } from './validate.js'

const memory = () => {
  const m = new Map()
  return { m, getItemAsync: async (k) => m.get(k) ?? null, setItemAsync: async (k, v) => m.set(k, v), deleteItemAsync: async (k) => m.delete(k) }
}
const reply = (status, data, message) => ({ ok: status < 400, status, json: async () => ({ data, message }) })

const setup = (routes) => {
  const calls = []
  const store = memory()
  const api = createApi({
    baseUrl: 'http://x',
    store,
    fetch: async (url, init) => {
      calls.push([url.slice('http://x'.length), init])
      return routes(url.slice('http://x'.length), init)
    }
  })
  return { api, store, calls }
}
const loggedIn = { accessToken: 'old', refreshToken: 'r1', user: { firstName: 'A' } }

test('login saves the session and restore reads it back', async () => {
  const { api, store } = setup(() => reply(200, loggedIn))
  await api.login('a@b.co', 'Password@1')
  assert.deepEqual(await api.restore(), { firstName: 'A' })
  assert.equal(store.m.size, 1)
})

test('an expired access token is refreshed and the call repeated', async () => {
  const { api, calls } = setup((path, init) => {
    if (path === '/users/login') return reply(200, loggedIn)
    if (path === '/users/refresh-token') return reply(200, { accessToken: 'new' })
    return init.headers.Authorization === 'Bearer new' ? reply(200, 'ok') : reply(401, null, 'expired')
  })
  await api.login('a@b.co', 'Password@1')
  assert.equal(await api.request('GET', '/me'), 'ok')
  assert.equal(JSON.parse(calls[2][1].body).refreshToken, 'r1')
})

test('a dead refresh token signs the person out', async () => {
  const { api, store } = setup((path) => (path === '/users/login' ? reply(200, loggedIn) : reply(401, null, 'no')))
  let signedOut = false
  api.onSignedOut(() => (signedOut = true))
  await api.login('a@b.co', 'Password@1')
  await assert.rejects(api.request('GET', '/me'))
  assert.equal(signedOut, true)
  assert.equal(store.m.size, 0)
})

test('being offline does not sign the person out', async () => {
  let online = true
  const { api, store } = setup(() => {
    if (!online) throw new Error('offline')
    return reply(200, loggedIn)
  })
  await api.login('a@b.co', 'Password@1')
  online = false
  await assert.rejects(api.request('GET', '/me'), /No connection/)
  assert.equal(store.m.size, 1)
})

test('sign up is checked with the backend rules', () => {
  const ok = { firstName: 'Ab', lastName: 'Cd', email: 'a@b.co', phone: '', password: 'Password@1', consent: true }
  assert.equal(validate('signup', ok), '')
  assert.match(validate('signup', { ...ok, password: 'password1' }), /capital/)
  assert.match(validate('signup', { ...ok, consent: false }), /accept/)
})
