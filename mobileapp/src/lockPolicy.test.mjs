import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSettings, shouldLock } from './lockPolicy.js'

test('lock off never locks', () => assert.equal(shouldLock({ on: false, idle: 0, leftAt: 0, now: 1e9 }), false))
test('right away locks on any return', () => assert.equal(shouldLock({ on: true, idle: 0, leftAt: 1000, now: 1000 }), true))
test('1 min waits a minute', () => {
  assert.equal(shouldLock({ on: true, idle: 60, leftAt: 0, now: 59_000 }), false)
  assert.equal(shouldLock({ on: true, idle: 60, leftAt: 0, now: 60_000 }), true)
})
test('unknown leave time locks', () => assert.equal(shouldLock({ on: true, idle: 300, leftAt: null, now: 5 }), true))
test('bad saved settings fall back to off', () => {
  assert.deepEqual(parseSettings('nope'), { on: false, idle: 0 })
  assert.deepEqual(parseSettings(null), { on: false, idle: 0 })
  assert.deepEqual(parseSettings('{"on":true,"idle":999}'), { on: true, idle: 0 })
  assert.deepEqual(parseSettings('{"on":true,"idle":300}'), { on: true, idle: 300 })
})
