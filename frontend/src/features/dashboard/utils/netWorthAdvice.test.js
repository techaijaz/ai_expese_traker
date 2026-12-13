import { describe, expect, test } from 'vitest'
import { netWorthAdvice } from './netWorthAdvice'

describe('netWorthAdvice', () => {
  test('nothing owned is not started', () => {
    expect(netWorthAdvice({ totalAssets: 0, totalLiabilities: 5000, breakdown: {} }).title).toBe('Architecture Uninitialized')
  })

  test('any credit card debt is critical, however small the ratio', () => {
    const advice = netWorthAdvice({ totalAssets: 1000000, totalLiabilities: 100, breakdown: { creditCardDebt: 100 } })
    expect(advice).toMatchObject({ title: 'Credit Drain Alert', status: 'Critical', tone: 'text-red' })
  })

  test('owing more than 30% of what you own is a warning, exactly 30% is not', () => {
    expect(netWorthAdvice({ totalAssets: 100, totalLiabilities: 31, breakdown: {} }).title).toBe('High Leverage Warning')
    expect(netWorthAdvice({ totalAssets: 100, totalLiabilities: 30, breakdown: {} }).title).toBe('Solid Foundation')
  })

  test('no debt at all is the Financial Fortress', () => {
    expect(netWorthAdvice({ totalAssets: 500000, totalLiabilities: 0, breakdown: {} })).toMatchObject({ title: 'Financial Fortress', status: 'Excellent', tone: 'text-green' })
  })

  test('an overdrawn account counts as debt, so it is no longer a fortress', () => {
    // 6,500 overdrawn is inside totalLiabilities
    expect(netWorthAdvice({ totalAssets: 500000, totalLiabilities: 6500, breakdown: { overdrawn: 6500 } }).title).toBe('Solid Foundation')
  })
})
