import { describe, expect, test } from 'vitest'
import { entryEffectOn, getAvailableToSpend, spendableAccounts } from './transactionFormUtils'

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

describe('what an edit may spend', () => {
  test('a card with no limit has no limit; one with a limit counts what is owed', () => {
    expect(getAvailableToSpend({ type: 'CREDIT_CARD', creditLimit: 0 }, -500)).toBe(Infinity)
    expect(getAvailableToSpend({ type: 'CREDIT_CARD', creditLimit: 1000 }, -400)).toBe(600)
    expect(getAvailableToSpend({ type: 'BANK' }, 250)).toBe(250)
  })

  test('the entry being edited frees up what it took, whatever its type', () => {
    const lent = { type: 'debt', debtType: 'LENT', amount: 500, accountId: { publicId: 'a' } }
    expect(entryEffectOn(lent, 'a')).toBe(-500) // a LENT 500 edited to an expense of 500 must not say "insufficient"
    expect(entryEffectOn({ type: 'expense', amount: 50, accountId: 'a' }, 'a')).toBe(-50)
    expect(entryEffectOn({ type: 'repayment', debtType: 'REPAY_OUT', amount: 70, accountId: 'a' }, 'a')).toBe(-70)
  })

  test('old income on the account counts against what is available; other accounts are untouched', () => {
    expect(entryEffectOn({ type: 'income', amount: 100, accountId: 'a' }, 'a')).toBe(100)
    expect(entryEffectOn({ type: 'debt', debtType: 'BORROWED', amount: 100, accountId: 'a' }, 'a')).toBe(100)
    expect(entryEffectOn({ type: 'expense', amount: 50, accountId: 'a' }, 'b')).toBe(0)
  })

  test('a transfer took from one account and gave to the other', () => {
    const move = { type: 'transfer', amount: 200, accountId: 'a', targetAccountId: { publicId: 'b' } }
    expect(entryEffectOn(move, 'a')).toBe(-200)
    expect(entryEffectOn(move, 'b')).toBe(200)
  })

  test('a new entry has no effect', () => {
    expect(entryEffectOn(null, 'a')).toBe(0)
  })
})
