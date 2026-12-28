import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CURRENCIES, DATE_FORMATS, FISCAL_YEARS, regionFrom, zoneFor } from './regions.js'

test('no user gives the web defaults', () => {
  assert.deepEqual(regionFrom({}), { currency: 'INR', fiscalYear: 'APR-MAR', dateFormat: 'DD/MM/YYYY', country: 'IN', timezone: 'UTC' })
  assert.deepEqual(regionFrom(null), regionFrom({}))
})
test('saved settings, country and time zone are used', () => {
  const user = { country: 'AE', timezone: 'Asia/Dubai', settings: { currency: 'AED', fiscalYear: 'JAN-DEC', dateFormat: 'YYYY/MM/DD' } }
  assert.deepEqual(regionFrom(user), { currency: 'AED', fiscalYear: 'JAN-DEC', dateFormat: 'YYYY/MM/DD', country: 'AE', timezone: 'Asia/Dubai' })
})
test('the lists are the web ones', () => {
  assert.equal(CURRENCIES.length, 10)
  assert.equal(CURRENCIES[0][0], 'INR')
  assert.equal(DATE_FORMATS.length, 5)
  assert.deepEqual(FISCAL_YEARS.map(([v]) => v), ['JAN-DEC', 'APR-MAR'])
})

test('a country with many zones keeps the phone\'s own, else takes the first', () => {
  const us = ['America/Adak', 'America/Chicago', 'America/New_York']
  assert.equal(zoneFor(us, 'America/New_York'), 'America/New_York')
  assert.equal(zoneFor(us, 'Asia/Kolkata'), 'America/Adak')
  assert.equal(zoneFor([], 'Asia/Kolkata'), 'UTC')
})
