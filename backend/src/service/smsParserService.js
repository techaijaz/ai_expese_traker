const BANK_SENDERS = [
  'HDFC', 'SBI', 'ICICI', 'AXIS', 'KOTAK', 'PNB', 'BOB', 'CANARA', 'IDBI',
  'YES', 'INDUS', 'FEDERAL', 'RBL', 'PAYTM', 'PHONEPE', 'GPAY', 'BHIM',
  'AMEX', 'CITI', 'SCB', 'DBS', 'IDFC', 'AU', 'BANDHAN',
];

const EXPENSE_KEYWORDS = [
  'debited', 'debit', 'spent', 'withdrawn', 'withdrawal', 'paid', 'purchase',
  'sent to', 'payment of', 'transferred to', 'txn of', 'used at',
];

const INCOME_KEYWORDS = [
  'credited', 'credit', 'received', 'deposited', 'salary', 'refund',
  'transferred from', 'credited with', 'received from',
];

const AMOUNT_PATTERNS = [
  /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
  /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i,
];

const MERCHANT_PATTERNS = [
  /\bat\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\s+via\s+|\.|\s+ref|\s+upi|$)/i,
  /\bto\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|\s+upi|$)/i,
  /\bfrom\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|$)/i,
  /\bfor\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|$)/i,
];

function parseAmount(text) {
  for (const pattern of AMOUNT_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const value = parseFloat(match[1].replace(/,/g, ''));
      if (!Number.isNaN(value) && value > 0) return value;
    }
  }
  return null;
}

function detectType(text) {
  const lower = text.toLowerCase();
  let expenseScore = 0;
  let incomeScore = 0;

  EXPENSE_KEYWORDS.forEach((kw) => {
    if (lower.includes(kw)) expenseScore += 1;
  });
  INCOME_KEYWORDS.forEach((kw) => {
    if (lower.includes(kw)) incomeScore += 1;
  });

  if (expenseScore === 0 && incomeScore === 0) return null;
  if (expenseScore >= incomeScore) return 'expense';
  return 'income';
}

function extractMerchant(text, sender) {
  for (const pattern of MERCHANT_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const name = match[1].trim().replace(/\s+/g, ' ');
      if (name.length >= 2 && !/^\d+$/.test(name)) return name;
    }
  }
  if (sender && sender !== 'Unknown') {
    const cleaned = sender.replace(/-?(BANK|CARD|SMS|ALERT)$/i, '').trim();
    if (cleaned.length >= 2) return cleaned;
  }
  return 'Unknown';
}

function extractBankName(sender, text) {
  const combined = `${sender || ''} ${text || ''}`.toUpperCase();
  for (const bank of BANK_SENDERS) {
    if (combined.includes(bank)) return bank;
  }
  return null;
}

function isFinancialSms(text) {
  const lower = text.toLowerCase();
  const hasAmount = AMOUNT_PATTERNS.some((p) => p.test(text));
  const hasKeyword = [...EXPENSE_KEYWORDS, ...INCOME_KEYWORDS].some((kw) => lower.includes(kw));
  return hasAmount && hasKeyword;
}

const smsParserService = {
  parse(sender, smsContent) {
    if (!smsContent || typeof smsContent !== 'string') return null;
    const text = smsContent.trim();
    if (!isFinancialSms(text)) return null;

    const amount = parseAmount(text);
    const type = detectType(text);
    if (!amount || !type) return null;

    return {
      amount,
      type,
      merchant: extractMerchant(text, sender),
      bank_name: extractBankName(sender, text),
    };
  },
};

export default smsParserService;
