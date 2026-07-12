const BANK_KEYWORDS = [
  'hdfc', 'sbi', 'icici', 'axis', 'kotak', 'pnb', 'bob', 'canara', 'idbi',
  'yes bank', 'indusind', 'paytm', 'phonepe', 'gpay', 'bhim', 'upi',
  'debited', 'credited', 'withdrawn', 'deposited', 'rs.', 'inr', '₹',
];

export function isLikelyBankSms(sender, body) {
  const combined = `${sender || ''} ${body || ''}`.toLowerCase();
  return BANK_KEYWORDS.some((kw) => combined.includes(kw));
}
