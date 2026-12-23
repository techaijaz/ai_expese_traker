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

describe('describe(): money sent to Gullak', () => {
    const bank = { publicId: 'b', name: 'KOTAK', type: 'BANK', accountNumber: '9876', balance: '5000', isActive: 1 }
    const gullak = { publicId: 'g', name: 'Gullak', type: 'INVESTMENT', balance: '10', isActive: 1 }
    const text = 'Rs.200.00 debited from A/c XX9876 and sent to GULLAK MONEY'
    const view = (accounts, over = {}) => smsParserService.describe({ sender: 'VM-KOTAKB', smsContent: text, parsedAmount: '200', parsedType: 'expense', ...over }, accounts)

    test('is a transfer into the one Gullak investment account', () => {
        expect(view([bank, gullak])).toMatchObject({ type: 'transfer', target: { publicId: 'g', name: 'Gullak' }, gullakMissing: false })
    })
    test('stays spending, and says so, with no Gullak account', () => {
        expect(view([bank])).toMatchObject({ type: 'expense', target: null, gullakMissing: true })
    })
    test('never guesses between two, or an inactive one, or a credit', () => {
        expect(view([bank, gullak, { ...gullak, publicId: 'g2' }]).target).toBeNull()
        expect(view([bank, { ...gullak, isActive: 0 }]).target).toBeNull()
        expect(view([bank, gullak], { parsedType: 'income' })).toMatchObject({ type: 'income', target: null, gullakMissing: false })
    })
})

describe('Kotak "Sent Rs…" UPI alert', () => {
    const sms = 'Sent Rs.1400.00 from Kotak Bank A/c X1234 to SAMPLE PAYEE on 23-12-26. UPI Ref 000000000001. Not done by you? Tap https://kotak.bank.in/SAMPLE/Fraud'

    test('is read as an expense with the payee and bank', () => {
        expect(smsParserService.parseRegex('VM-KOTAKB', sms)).toEqual({ amount: 1400, type: 'expense', merchant: 'SAMPLE PAYEE', bank_name: 'KOTAK' })
    })

    test('gives the account digits so the account can be matched', () => {
        expect(smsParserService.accountDigits(sms)).toBe('1234')
    })

    test('a bare "sent" without an amount, or inside another word, is not a transaction', () => {
        expect(smsParserService.parseRegex('VM-KOTAKB', 'Your consent was recorded for Rs.500 offer')).toBeNull()
        expect(smsParserService.parseRegex('VM-KOTAKB', 'Message sent. Rs.500 offer for you')).toBeNull()
    })
})

describe('Kotak "Received Rs…" UPI alert', () => {
    const sms = 'Received Rs.1000.00 in your Kotak Bank AC 1234 from SAMPLE SENDER  . on 17-12-26.UPI Ref:000000000002'

    test('is read as income with the sender and account digits', () => {
        expect(smsParserService.parseRegex('VM-KOTAKB', sms)).toEqual({ amount: 1000, type: 'income', merchant: 'SAMPLE SENDER', bank_name: 'KOTAK' })
        expect(smsParserService.accountDigits(sms)).toBe('1234')
    })
})

describe('BOBCARD spend alert', () => {
    const sms = 'ALERT: INR 70.00 is spent on your BOBCARD ending 5678 at Upi-sample  Name on 22-12-2026. Available credit limit is Rs 100,000.00, Current outstanding is Rs 10,000.00. Not you?  Call 1800000000 (toll-free)'

    test('is an expense of 70 with the payee and the card digits, though "card" is inside BOBCARD', () => {
        expect(smsParserService.parseRegex('VM-BOBCRD', sms)).toMatchObject({ amount: 70, type: 'expense', merchant: 'Upi-sample Name' })
        expect(smsParserService.accountDigits(sms)).toBe('5678')
    })
})

describe('Union Bank "Rs:" credit alert', () => {
    const sms = 'A/c *1234 Credited for Rs:30000.00 on 21-12-2026 21:27:40 by Mob Bk ref no 000000000003 Avl Bal Rs:5000.00.Never Share OTP/PIN/CVV-Union Bank of India'

    test('reads the amount after "Rs:" as income, with the account digits', () => {
        expect(smsParserService.parseRegex('VM-UNIONB', sms)).toMatchObject({ amount: 30000, type: 'income' })
        expect(smsParserService.accountDigits(sms)).toBe('1234')
    })
})
