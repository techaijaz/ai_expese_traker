import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categoryCount, lastSignIn } from './metrics.js'

test('categoryCount adds the lists of an object', () => assert.equal(categoryCount({ expense: [1, 2], income: [3] }), 3))
test('categoryCount counts an array', () => assert.equal(categoryCount([1, 2]), 2))
test('categoryCount is 0 for anything else', () => {
  assert.equal(categoryCount(null), 0)
  assert.equal(categoryCount('x'), 0)
  assert.equal(categoryCount({ a: 'x' }), 0)
})
test('lastSignIn shows date and time in the chosen format', () => {
  assert.equal(lastSignIn('2026-12-22T16:10:00', 'DD/MM/YYYY'), '22/12/2026, 16:10')
  assert.equal(lastSignIn('2026-12-22T06:05:00', 'YYYY-MM-DD'), '2026-12-22, 06:05')
})
test('lastSignIn is empty without a valid value', () => {
  assert.equal(lastSignIn(null, 'DD/MM/YYYY'), '')
  assert.equal(lastSignIn('nope', 'DD/MM/YYYY'), '')
})
