import { describe, test, expect } from '@jest/globals'
import { cardAsDebt, orderDebts, CARD_APR } from '../src/util/outlookUtils.js'

describe('debt order', () => {
    test('a card is a debt at the assumed rate', () => {
        expect(cardAsDebt('HDFC', 24200)).toEqual({ name: 'HDFC', kind: 'Credit card', balance: 24200, apr: CARD_APR })
    })

    test('highest rate first, numbered, with only cards marked as assumed', () => {
        const order = orderDebts([
            { name: 'Car', kind: 'Loan', balance: 300000, apr: 9 },
            cardAsDebt('HDFC', 24200),
            { name: 'SBI', kind: 'Loan', balance: 160000, apr: 14 }
        ])
        expect(order.map((d) => [d.step, d.name, d.assumed])).toEqual([[1, 'HDFC', true], [2, 'SBI', false], [3, 'Car', false]])
    })

    test('equal rates keep their given order, and the input is not changed', () => {
        const input = [{ name: 'A', kind: 'Loan', balance: 1, apr: 10 }, { name: 'B', kind: 'Loan', balance: 2, apr: 10 }]
        expect(orderDebts(input).map((d) => d.name)).toEqual(['A', 'B'])
        expect(input[0].name).toBe('A')
    })

    test('no debts is an empty list', () => {
        expect(orderDebts([])).toEqual([])
    })
})
