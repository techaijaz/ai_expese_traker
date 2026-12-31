import { describe, test, expect } from '@jest/globals'
import smsParserService from '../src/service/smsParserService.js'

const parse = (text, sender = 'VM-HDFCBK') => smsParserService.parseRegex(sender, text)

describe('SMS amount: the money that moved, not a balance or a limit', () => {
    test.each([
        ['Avl Bal Rs.5000. Rs.200 debited from A/c XX1234 at Shop', 200],
        ['Rs.200 debited from A/c XX1234 at Shop. AvlBal: Rs 5000', 200],
        ['Avl limit INR 1,50,000. INR 640 spent on HDFC Card XX1111 at Swiggy', 640],
        ['Available balance is Rs.9000. Rs.75 debited from A/c XX1234 at Cafe', 75],
        ['A/c 1234 debited Rs.500 at Shop', 500],
        ['Total Bal Rs.100 Rs.50 spent on Card XX1111 at Shop', 50],
    ])('%s', (text, amount) => {
        expect(parse(text).amount).toBe(amount)
    })

    test('an SMS with only a balance is not a transaction', () => {
        expect(parse('Your balance is Rs.5000 in A/c XX1234 after debit')).toBeNull()
    })
})

describe('SMS direction: debit or credit', () => {
    test.each([
        ['Rs.500 paid to Ravi. Cashback credited to your account.', 'expense'],
        ['Rs.500 transferred from A/c XX1234 to Ravi', 'expense'],
        ['Payment of Rs.500 received in A/c XX1234', 'income'],
        ['Rs.500 credited to your A/c XX1234', 'income'],
        ['Transaction of Rs.640 on your HDFC Credit Card XX1234 at Swiggy', 'expense'],
        ['Rs.640 spent on Credit Card XX1234 at Swiggy', 'expense'],
        ['Rs.640 spent using your debit card XX1234 at Swiggy', 'expense'],
        ['Txn of Rs.500 failed. Rs.500 refunded to A/c XX1234', 'income'],
    ])('%s is %s', (text, type) => {
        expect(parse(text).type).toBe(type)
    })
})

describe('SMS that must not become an entry', () => {
    test.each([
        'OTP 482913 for txn of INR 500 at Amazon',
        '482913 is your OTP for txn of Rs.500',
        'Your txn of Rs.500 at Shop was declined',
        'Rs.500 will be debited from A/c XX1234 on 5th',
        'Transaction of Rs.500 on Card XX1234 was unsuccessful',
    ])('%s', (text) => {
        expect(parse(text)).toBeNull()
        expect(smsParserService.parseRegex('VM-HDFCBK', text)).toBeNull()
    })

    test('a real debit alert that only says "never share OTP" is still booked', () => {
        expect(parse('Rs.500 debited from A/c XX1234 at Shop. Never share OTP/CVV with anyone.')).toMatchObject({ amount: 500, type: 'expense' })
    })

    test('the OTP check also runs before AI mode', async () => {
        expect(await smsParserService.parse('VM-HDFCBK', 'OTP 482913 for txn of INR 500 at Amazon', 'ai')).toBeNull()
    })
})

const acct = (name, type, accountNumber, isActive = 1) => ({ publicId: name, name, type, accountNumber, isActive, balance: '0' })

describe('SMS account match: never the wrong account', () => {
    const match = (sender, text, accounts) => smsParserService.matchAccount(sender, text, accounts)?.name ?? null

    test('an inactive HDFC account is not skipped for an active SBI one with the same digits', () => {
        const accounts = [acct('HDFC Savings', 'BANK', '1234', 0), acct('SBI Savings', 'BANK', '1234', 1)]
        expect(match('VM-HDFCBK', 'Rs.200 debited from A/c XX1234 at Shop', accounts)).toBe('HDFC Savings')
    })

    test('a single account of another bank is not taken just because the digits agree', () => {
        expect(match('VM-HDFCBK', 'Rs.200 debited from A/c XX1234 at Shop', [acct('SBI Savings', 'BANK', '1234')])).toBeNull()
    })

    test('an account whose name has no bank in it is still matched by its digits', () => {
        expect(match('VM-HDFCBK', 'Rs.200 debited from A/c XX1234 at Shop', [acct('My Salary', 'BANK', '1234')])).toBe('My Salary')
    })

    test('the sender decides the bank, not a payee named in the text', () => {
        const accounts = [acct('HDFC Savings', 'BANK', '1234'), acct('SBI Savings', 'BANK', '1234')]
        expect(match('VM-SBIINB', 'Rs.200 debited from A/c XX1234. Paid to HDFC Life', accounts)).toBe('SBI Savings')
    })

    test('"yesterday" is not the bank YES', () => {
        const accounts = [acct('YES Bank', 'BANK', '1234'), acct('SBI Savings', 'BANK', '1234')]
        expect(match('VM-ABCDEF', 'Rs.200 debited from A/c XX1234 yesterday', accounts)).toBeNull()
    })

    test('a credit card bill paid from a bank account matches the bank account', () => {
        const accounts = [acct('HDFC Savings', 'BANK', '1234'), acct('HDFC Card', 'CREDIT_CARD', '1234')]
        const text = 'Rs.5000 debited from A/c XX1234 for Credit Card payment'
        expect(match('VM-HDFCBK', text, accounts)).toBe('HDFC Savings')
        expect(smsParserService.describe({ sender: 'VM-HDFCBK', smsContent: text, parsedAmount: '5000', parsedType: 'expense', status: 'PENDING', publicId: 's', createdAt: new Date() }, accounts).isCreditCard).toBe(false)
    })

    test('a spend on a credit card still matches the card', () => {
        const accounts = [acct('HDFC Savings', 'BANK', '1234'), acct('HDFC Card', 'CREDIT_CARD', '1234')]
        expect(match('VM-HDFCBK', 'Rs.640 spent on your HDFC Credit Card XX1234 at Swiggy', accounts)).toBe('HDFC Card')
    })
})

describe('SMS that mention something that did not happen, next to something that did', () => {
    test.each([
        ['Rs.5000 debited from A/c XX1234 for NEFT to Ravi. Amount will be credited to beneficiary in 2 hours', 5000, 'expense'],
        ['Rs.25 debited from A/c XX1234 for declined ATM txn', 25, 'expense'],
        ['Rs.700 spent on Card XX1234 at Shop. If not you, call the bank. Refund will be credited if declined', 700, 'expense'],
    ])('%s is booked', (text, amount, type) => {
        expect(parse(text)).toMatchObject({ amount, type })
    })

    test.each([
        'Your txn of Rs.500 at Shop failed. If debited, amount will be refunded in 5 days',
        'Rs.500 will be debited from A/c XX1234 on 5th',
        'Your txn of Rs.500 at Shop was declined',
    ])('%s is not', (text) => {
        expect(parse(text)).toBeNull()
    })
})
