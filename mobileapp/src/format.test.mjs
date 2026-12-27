import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatAmount, formatDate, setRegion } from './format.js'

const reset = () => setRegion({ currency: 'INR', dateFormat: 'DD/MM/YYYY' })

test('Indian grouping with two decimals', () => assert.equal(formatAmount(123456.5), '₹1,23,456.50'))
test('zero', () => assert.equal(formatAmount(0), '₹0.00'))
test('negative whole rupees', () => assert.equal(formatAmount(-1000, 0), '-₹1,000'))
test('rounds to whole rupees', () => assert.equal(formatAmount(99999.999, 0), '₹1,00,000'))
test('rounding up carries into the grouping', () => assert.equal(formatAmount(999.999), '₹1,000.00'))
test('not a number shows zero', () => assert.equal(formatAmount(undefined), '₹0.00'))

test('USD and EUR follow the chosen currency', () => {
  setRegion({ currency: 'USD' })
  assert.equal(formatAmount(1234.5), '$1,234.50')
  setRegion({ currency: 'EUR' })
  assert.equal(formatAmount(1234.5), '€1,234.50')
  reset()
})
test('a currency passed in beats the chosen one', () => {
  setRegion({ currency: 'USD' })
  assert.equal(formatAmount(5, 2, 'INR'), '₹5.00')
  reset()
})
test('an unknown currency is ignored', () => {
  setRegion({ currency: 'XXX' })
  assert.equal(formatAmount(5), '₹5.00')
})
test('negative amounts keep their sign in other currencies', () => {
  setRegion({ currency: 'USD' })
  assert.equal(formatAmount(-5), '-$5.00')
  reset()
})
test('date formats', () => {
  assert.equal(formatDate('2026-12-01'), '01/12/2026')
  assert.equal(formatDate('2026-12-01', 'MM/DD/YYYY'), '12/01/2026')
  assert.equal(formatDate('2026-12-01', 'YYYY-MM-DD'), '2026-12-01')
  assert.equal(formatDate('2026-12-01', 'YYYY/MM/DD'), '2026/12/01')
  assert.equal(formatDate('2026-12-01', 'DD-MM-YYYY'), '01-12-2026')
})
test('the chosen date format is the default', () => {
  setRegion({ dateFormat: 'YYYY-MM-DD' })
  assert.equal(formatDate('2026-12-01'), '2026-12-01')
  reset()
})
test('an invalid date gives nothing', () => assert.equal(formatDate('nope'), ''))

test('a tiny negative amount has no minus sign', () => {
  setRegion({ currency: 'USD' })
  assert.equal(formatAmount(-0.001), '$0.00')
  reset()
})
