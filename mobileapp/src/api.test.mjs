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

test('upload sends the form with the bearer token and no content-type header', async () => {
  const { api, calls } = setup((path) => (path === '/users/login' ? reply(200, loggedIn) : reply(200, { avatar: 'a.jpg' })))
  await api.login('a@b.co', 'Password@1')
  const form = new FormData()
  form.append('avatar', 'x')
  assert.deepEqual(await api.upload('/users/avatar', form), { avatar: 'a.jpg' })
  const [path, init] = calls[1]
  assert.equal(path, '/users/avatar')
  assert.equal(init.method, 'PUT')
  assert.equal(init.body, form)
  assert.equal(init.headers.Authorization, 'Bearer old')
  assert.equal('Content-Type' in init.headers, false)
})

test('upload repeats once with a new token after a 401, like request', async () => {
  const { api, calls } = setup((path, init) => {
    if (path === '/users/login') return reply(200, loggedIn)
    if (path === '/users/refresh-token') return reply(200, { accessToken: 'new' })
    return init.headers.Authorization === 'Bearer new' ? reply(200, 'ok') : reply(401, null, 'expired')
  })
  await api.login('a@b.co', 'Password@1')
  assert.equal(await api.upload('/users/avatar', new FormData()), 'ok')
  assert.equal(calls.length, 4)
})

test('updateUser merges into the saved user and restore() returns it', async () => {
  const { api } = setup(() => reply(200, loggedIn))
  await api.login('a@b.co', 'Password@1')
  assert.deepEqual(await api.updateUser({ avatar: 'a.jpg' }), { firstName: 'A', avatar: 'a.jpg' })
  assert.deepEqual(await api.restore(), { firstName: 'A', avatar: 'a.jpg' })
})

test('updateUser merges settings one level deep and keeps other settings', async () => {
  const { api } = setup(() => reply(200, { ...loggedIn, user: { firstName: 'A', settings: { currency: 'INR', dateFormat: 'DD/MM/YYYY' } } }))
  await api.login('a@b.co', 'Password@1')
  const user = await api.updateUser({ settings: { currency: 'USD' } })
  assert.deepEqual(user.settings, { currency: 'USD', dateFormat: 'DD/MM/YYYY' })
})

test('updateUser with no session returns null', async () => {
  const { api, store } = setup(() => reply(200, loggedIn))
  assert.equal(await api.updateUser({ avatar: 'a.jpg' }), null)
  assert.equal(store.m.size, 0)
})

test('changePassword keeps the new tokens the server hands out', async () => {
  const { api, calls, store } = setup((path) => {
    if (path === '/users/login') return reply(200, loggedIn)
    if (path === '/users/change-password') return reply(200, { accessToken: 'a2', refreshToken: 'r2' })
    return reply(200, 'ok')
  })
  await api.login('a@b.co', 'Password@1')
  await api.changePassword({ newPassword: 'Abcdef1!', oldPassword: 'x' })
  await api.request('GET', '/me')
  assert.equal(calls[2][1].headers.Authorization, 'Bearer a2')
  assert.equal(JSON.parse(store.m.get('capistat_session')).refreshToken, 'r2')
})

test('updateUser counts as a local write', async () => {
  const { api } = setup(() => reply(200, loggedIn))
  await api.login('a@b.co', 'Password@1')
  const before = api.writes()
  await api.updateUser({ avatar: 'a.jpg' })
  assert.equal(api.writes(), before + 1)
})

test('every request says how far the phone clock is from UTC, as the web does', async () => {
  const { api, calls } = setup(() => reply(200, 'ok'))
  await api.request('GET', '/transactions')
  assert.equal(calls[0][1].headers['X-Tz-Offset'], String(-new Date().getTimezoneOffset()))
})
