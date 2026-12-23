package com.capistat.sms

// Decides what may leave the phone. src/smsFilter.test.mjs reads these patterns and tests them.
object SmsFilter {
  val AMOUNT = Regex("""(?:\brs\.?:?|\binr:?|₹)\s*[\d,]+(?:\.\d{1,2})?|[\d,]+(?:\.\d{1,2})?\s*(?:rs\b|inr\b|₹)""", RegexOption.IGNORE_CASE)
  val ACTION = Regex("""\b(?:debited|credited|spent|withdrawn|paid|received|sent|purchase|transferred|deposited|txn)\b""", RegexOption.IGNORE_CASE)
  val OTP = Regex("""\b(?:otp|one[- ]time password|verification code)\s+(?:is|for)\b|\bis\s+(?:your\s+|the\s+)?(?:otp|one[- ]time password|verification code)\b""", RegexOption.IGNORE_CASE)
  val PROMO = Regex("""\b(?:pre-?approved|apply now|click here)\b""", RegexOption.IGNORE_CASE)
  // banks send from names like VM-HDFCBK; a plain phone number is a person
  val BUSINESS_SENDER = Regex("""[A-Za-z]""")

  fun isTransaction(sender: String, body: String): Boolean =
    BUSINESS_SENDER.containsMatchIn(sender) &&
      AMOUNT.containsMatchIn(body) &&
      ACTION.containsMatchIn(body) &&
      !OTP.containsMatchIn(body) &&
      !PROMO.containsMatchIn(body)
}
