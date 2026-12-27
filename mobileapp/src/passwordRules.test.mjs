import assert from 'node:assert/strict'
import { test } from 'node:test'
import { avatarUrl, checkPassword, liveCheck } from './passwordRules.js'

const ok = { current: 'Oldpass1!', next: 'Abcdef1!', confirm: 'Abcdef1!' }

test('a good new password has no problems', () => assert.deepEqual(checkPassword(ok, {}), {}))
test('a new password needs an uppercase letter', () => assert.equal(checkPassword({ ...ok, next: 'abcdefg1!', confirm: 'abcdefg1!' }, {}).next, 'Must have uppercase, lowercase, number & special char'))
test('a short new password', () => assert.equal(checkPassword({ ...ok, next: 'Abc1!', confirm: 'Abc1!' }, {}).next, 'Min. 8 characters required'))
test('an empty new password', () => assert.equal(checkPassword({ ...ok, next: '' }, {}).next, 'New password is required'))
test('the new password must differ from the current one', () => assert.equal(checkPassword({ ...ok, current: 'Abcdef1!' }, {}).next, 'Must be different from current'))
test('the confirmation must match', () => assert.equal(checkPassword({ ...ok, confirm: 'Abcdef1?' }, {}).confirm, 'Passwords do not match'))
test('an empty confirmation', () => assert.equal(checkPassword({ ...ok, confirm: '' }, {}).confirm, 'Please confirm your password'))
test('the current password is required, with 8 characters', () => {
  assert.equal(checkPassword({ ...ok, current: '' }, {}).current, 'Current password is required')
  assert.equal(checkPassword({ ...ok, current: 'short' }, {}).current, 'Required min. 8 characters')
})
test('a Google account does not need a current password', () => assert.deepEqual(checkPassword({ ...ok, current: '' }, { google: true }), {}))

test('avatarUrl builds the address from the API address', () => assert.equal(avatarUrl('uploads/avatars/a.jpg', 'https://app.capistat.com/api/v1'), 'https://app.capistat.com/uploads/avatars/a.jpg'))
test('avatarUrl keeps a full address and drops a leading slash', () => {
  assert.equal(avatarUrl('https://x/y.png', 'https://app.capistat.com/api/v1'), 'https://x/y.png')
  assert.equal(avatarUrl('/uploads/a.jpg', 'https://h.com/api/v1'), 'https://h.com/uploads/a.jpg')
})
test('avatarUrl is null without an avatar', () => {
  assert.equal(avatarUrl(null, 'https://h.com/api/v1'), null)
  assert.equal(avatarUrl(undefined, 'https://h.com/api/v1'), null)
})

test('while typing: a differing confirmation says so, a matching one says match', () => {
  assert.deepEqual(liveCheck({ next: 'Abcdef1!', confirm: 'Abcdef1' }, {}), { confirm: 'Passwords do not match', match: false })
  assert.deepEqual(liveCheck({ next: 'Abcdef1!', confirm: 'Abcdef1!' }, {}), { match: true })
  assert.deepEqual(liveCheck({ next: 'Abcdef1!', confirm: '' }, {}), { match: false })
})
test('while typing: new password equal to the current one is flagged', () => {
  assert.equal(liveCheck({ current: 'Abcdef1!', next: 'Abcdef1!' }, {}).next, 'Must be different from current')
  assert.equal(liveCheck({ current: 'Abcdef1!', next: 'Abcdef1!' }, { google: true }).next, undefined)
})
