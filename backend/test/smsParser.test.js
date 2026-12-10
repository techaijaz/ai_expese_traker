import { describe, test, expect } from '@jest/globals'
import smsParserService from '../src/service/smsParserService.js'

const mandate = (merchant) =>
    `Transaction Successful! Rs.4,956.00 has been debited to your SBI Credit Card XXXXXX1234 against recurring e-mandate registered by you at merchant site. Details: Merchant: ${merchant} SiHub ID: AbC123 Trxn. Ref. No.: 998877 Date: 11-Dec-2026.`

describe('smsParserService.parseRegex', () => {
    test('takes the payee from the "Merchant:" field of a card e-mandate SMS', () => {
        expect(smsParserService.parseRegex('VA-SBICRD-S', mandate('RAZFacebookIndia')).merchant).toBe('RAZFacebookIndia')
    })

    test('keeps a payee name that has spaces', () => {
        expect(smsParserService.parseRegex('VA-SBICRD-S', mandate('Big Bazaar')).merchant).toBe('Big Bazaar')
    })

    test('still reads a "to <payee>" SMS', () => {
        const sms = 'Rs.1.00 debited from your account for UPI payment to Capistat Test. This is a sample message.'
        expect(smsParserService.parseRegex('VM-HDFCBK', sms).merchant).toBe('Capistat Test')
    })
})

describe('accountDigits', () => {
    test.each([
        ['debited to your SBI Credit Card XX1234 against', '1234'],
        ['Rs.5 debited from A/c XX5678 on 1-Dec', '5678'],
        ['spent on your a/c *5678', '5678'],
        ['spent using Card ending with 9012', '9012'],
        ['credited to account XXXXXXXX3456', '3456'],
    ])('reads the last four digits from "%s"', (sms, digits) => {
        expect(smsParserService.accountDigits(sms)).toBe(digits)
    })

    test('ignores reference numbers', () => {
        expect(smsParserService.accountDigits('Rs.5 debited from your account. Ref No 123456789')).toBeNull()
    })
})

describe('matchAccount', () => {
    const card = { name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234' }
    const bank = { name: 'Kotak', type: 'BANK', accountNumber: '1234' }
    const match = (text, accounts, sender = 'VA-SBICRD-S') => smsParserService.matchAccount(sender, text, accounts)

    test('a credit card SMS never lands in a bank account with the same digits', () => {
        expect(match('SBI Credit Card XX1234', [bank, card])).toBe(card)
        expect(match('SBI Credit Card XX1234', [bank])).toBeNull()
    })

    test('uses the bank name only to choose between accounts with the same digits', () => {
        const hdfc = { name: 'HDFC', type: 'BANK', accountNumber: '991234' }
        expect(match('debited from A/c XX1234', [bank, hdfc], 'VM-HDFCBK')).toBe(hdfc)
    })

    test('gives no account when the digits do not match', () => {
        expect(match('SBI Credit Card XX9999', [card])).toBeNull()
        expect(match('debited from your account', [{ ...bank, accountNumber: null }])).toBeNull()
    })
})

describe('matchAccount and inactive accounts', () => {
    const off = { publicId: 'a', name: 'Old HDFC', type: 'BANK', accountNumber: '1234', isActive: 0 }
    const on = { publicId: 'b', name: 'HDFC', type: 'BANK', accountNumber: '1234', isActive: 1 }
    const text = 'Rs.10 debited from A/c XX1234'

    test('prefers the active account', () => {
        expect(smsParserService.matchAccount('VM-HDFCBK', text, [off, on])).toBe(on)
    })

    test('says the account is inactive rather than that there is none', () => {
        const view = smsParserService.describe({ sender: 'VM-HDFCBK', smsContent: text, parsedAmount: '10' }, [off])
        expect(view.account).toMatchObject({ name: 'Old HDFC', isActive: false })
    })
})
