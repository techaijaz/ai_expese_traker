import { describe, expect, test } from 'vitest'
import { spendableAccounts } from './transactionFormUtils'

const accounts = [
  { id: 'a', name: 'Cash', type: 'CASH', isActive: 1 },
  { id: 'b', name: 'Card', type: 'CREDIT_CARD', isActive: 1 },
  { id: 'c', name: 'Zerodha', type: 'INVESTMENT', isActive: 1 },
  { id: 'd', name: 'Old bank', type: 'BANK', isActive: 0 },
]

describe('spendableAccounts', () => {
  test('drops investments and inactive accounts, keeps cards', () => {
    expect(spendableAccounts(accounts).map((a) => a.id)).toEqual(['a', 'b'])
  })

  test('an investment an old entry already uses stays listed', () => {
    expect(spendableAccounts(accounts, 'c').map((a) => a.id)).toEqual(['a', 'b', 'c'])
  })
})
