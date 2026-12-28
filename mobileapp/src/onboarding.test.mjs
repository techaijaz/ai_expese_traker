import assert from 'node:assert/strict'
import { test } from 'node:test'
import { accountFor, changeCountry, detectRegion, suggestFor } from './onboarding.js'

const countries = [
  { isoCode: 'IN', currency: 'INR', timezones: [{ zoneName: 'Asia/Kolkata' }] },
  { isoCode: 'US', currency: 'USD', timezones: [{ zoneName: 'America/Adak' }, { zoneName: 'America/New_York' }] },
  { isoCode: 'GB', currency: 'GBP', timezones: [{ zoneName: 'Europe/London' }] },
  { isoCode: 'GG', currency: 'GBP', timezones: [{ zoneName: 'Europe/London' }] },
  { isoCode: 'BR', currency: 'BRL', timezones: [{ zoneName: 'America/Sao_Paulo' }] }
]

test('India: rupees, April to March, day first', () => {
  assert.deepEqual(detectRegion({ timeZone: 'Asia/Kolkata', languages: ['en-IN'] }, countries), {
    country: 'IN', detected: true, timezone: 'Asia/Kolkata', currency: 'INR', dateFormat: 'DD/MM/YYYY', fiscalYear: 'APR-MAR'
  })
})
test('New York: dollars, January to December, month first, the phone\'s own zone', () => {
  const found = detectRegion({ timeZone: 'America/New_York', languages: ['en-US'] }, countries)
  assert.equal(found.country, 'US')
  assert.equal(found.timezone, 'America/New_York')
  assert.equal(found.fiscalYear, 'JAN-DEC')
  assert.equal(found.dateFormat, 'MM/DD/YYYY')
})
test('a zone shared by two countries is settled by the language region', () => {
  assert.equal(detectRegion({ timeZone: 'Europe/London', languages: ['en-GG'] }, countries).country, 'GG')
  assert.equal(detectRegion({ timeZone: 'Europe/London', languages: ['en-GB'] }, countries).country, 'GB')
})
test('a currency the server does not take becomes dollars', () => {
  assert.equal(suggestFor('BR', 'America/Sao_Paulo', countries).currency, 'USD')
})
test('nothing found: India, marked as a guess', () => {
  const found = detectRegion({ timeZone: 'Nowhere/Land', languages: [] }, countries)
  assert.equal(found.country, 'IN')
  assert.equal(found.detected, false)
})
test('a new country keeps what the person chose by hand, but not a zone it does not have', () => {
  const next = changeCountry('US', { chosen: ['currency', 'timezone'], timezone: 'Asia/Kolkata', browserZone: 'Asia/Kolkata' }, countries)
  assert.ok(!('currency' in next))
  assert.equal(next.timezone, 'America/Adak') // India's zone does not exist in the US: the first one
  const kept = changeCountry('US', { chosen: ['timezone'], timezone: 'America/New_York', browserZone: 'Asia/Kolkata' }, countries)
  assert.equal(kept.timezone, 'America/New_York')
})

test('a bank account needs a name and four digits; the payload carries only what its type uses', () => {
  const base = { type: 'BANK', name: 'HDFC Savings', accountNumber: '1234', balance: '2500.5', creditLimit: '9', statementDay: '3', dueDay: '' }
  assert.deepEqual(accountFor(base), { value: { type: 'BANK', name: 'HDFC Savings', accountNumber: '1234', balance: 2500.5 } })
  assert.equal(accountFor({ ...base, name: 'x' }).errors.name, 'Name must be at least 2 characters')
  assert.equal(accountFor({ ...base, name: 'Cash' }).errors.name, 'Account name cannot be "Cash"')
  assert.equal(accountFor({ ...base, accountNumber: '12' }).errors.accountNumber, 'Must be exactly 4 digits')
  assert.deepEqual(accountFor({ ...base, type: 'WALLET', name: 'Paytm', balance: '' }).value, { type: 'WALLET', name: 'Paytm', accountNumber: '', balance: 0 })
})
test('a credit card also takes limit, network and the two days together', () => {
  const card = { type: 'CREDIT_CARD', name: 'ICICI Amazon', accountNumber: '4321', balance: '100', creditLimit: '50000', creditCardType: 'VISA', statementDay: '5', dueDay: '' }
  assert.equal(accountFor(card).errors.dueDay, 'Fill both days, or neither')
  assert.deepEqual(accountFor({ ...card, statementDay: '', dueDay: '' }).value, { type: 'CREDIT_CARD', name: 'ICICI Amazon', accountNumber: '4321', balance: 100, creditLimit: 50000, creditCardType: 'VISA', statementDay: null, dueDay: null })
  assert.equal(accountFor({ ...card, statementDay: '40', dueDay: '1' }).errors.statementDay, '1 to 31')
})
