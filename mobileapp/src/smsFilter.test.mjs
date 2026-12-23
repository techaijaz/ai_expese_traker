// The filter runs in Kotlin; this checks its regular expressions with sample messages.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const kotlin = readFileSync(new URL('../modules/sms-capture/android/src/main/java/com/capistat/sms/SmsFilter.kt', import.meta.url), 'utf8')
const re = (name) => {
  const found = kotlin.match(new RegExp(`val ${name} = Regex\\("""(.*?)"""`))
  assert.ok(found, name)
  return new RegExp(found[1], 'i')
}
const [AMOUNT, ACTION, OTP, PROMO, BUSINESS] = ['AMOUNT', 'ACTION', 'OTP', 'PROMO', 'BUSINESS_SENDER'].map(re)
const isTransaction = (sender, body) => BUSINESS.test(sender) && AMOUNT.test(body) && ACTION.test(body) && !OTP.test(body) && !PROMO.test(body)

test('bank and UPI messages are sent', () => {
  assert.ok(isTransaction('VM-HDFCBK', 'Rs.450.00 debited from a/c XX12 on 10-12-26. Never share your OTP with anyone.'))
  assert.ok(isTransaction('AD-SBIUPI', 'INR 85,000 credited to your account XX99'))
  assert.ok(isTransaction('JD-ICICIB', 'You have spent ₹1,299 at AMAZON using card XX4455'))
})

test('OTPs, promotions and people are not', () => {
  assert.ok(!isTransaction('VM-HDFCBK', '482913 is your OTP for txn of Rs 500 at Amazon'))
  assert.ok(!isTransaction('VM-HDFCBK', 'OTP for your payment of Rs 500 is 482913. Amount will be debited.'))
  assert.ok(!isTransaction('VK-LOANS', 'You are pre-approved! Rs 5,00,000 can be credited today'))
  assert.ok(!isTransaction('+919812345678', 'I paid Rs 500 for dinner'))
  assert.ok(!isTransaction('VM-HDFCBK', 'Your statement is ready'))
})

test('an amount written as "Rs:30000.00" is sent', () => {
  assert.ok(isTransaction('VM-UNIONB', 'A/c *1234 Credited for Rs:30000.00 on 21-12-2026 by Mob Bk. Never Share OTP/PIN/CVV-Union Bank of India'))
})
