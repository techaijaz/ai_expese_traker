import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatAmount } from './format.js'

test('Indian grouping with two decimals', () => assert.equal(formatAmount(123456.5), '₹1,23,456.50'))
test('zero', () => assert.equal(formatAmount(0), '₹0.00'))
test('negative whole rupees', () => assert.equal(formatAmount(-1000, 0), '-₹1,000'))
test('rounds to whole rupees', () => assert.equal(formatAmount(99999.999, 0), '₹1,00,000'))
test('rounding up carries into the grouping', () => assert.equal(formatAmount(999.999), '₹1,000.00'))
test('not a number shows zero', () => assert.equal(formatAmount(undefined), '₹0.00'))
