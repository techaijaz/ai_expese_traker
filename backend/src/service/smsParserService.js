import { GoogleGenerativeAI } from '@google/generative-ai'
import aiConfigService from './aiConfigService.js'
import logger from '../util/logger.js'

const BANK_SENDERS = [
  'HDFC', 'SBI', 'ICICI', 'AXIS', 'KOTAK', 'PNB', 'BOB', 'CANARA', 'IDBI',
  'YES', 'INDUS', 'FEDERAL', 'RBL', 'PAYTM', 'PHONEPE', 'GPAY', 'BHIM',
  'AMEX', 'CITI', 'SCB', 'DBS', 'IDFC', 'AU', 'BANDHAN',
];

const EXPENSE_KEYWORDS = [
  'debited', 'debit', 'spent', 'withdrawn', 'withdrawal', 'paid', 'purchase',
  'sent to', 'payment of', 'transferred to', 'txn of', 'used at',
];

// Kotak: "Sent Rs.1400.00 from A/c X3368 to NAME". "sent to" is far from "sent" there, and a bare "sent" would match "consent".
const EXPENSE_PATTERNS = [/\bsent\s+(?:rs\.?|inr|₹)/i];

const INCOME_KEYWORDS = [
  'credited', 'credit', 'received', 'deposited', 'salary', 'refund',
  'transferred from', 'credited with', 'received from',
];

const AMOUNT_PATTERNS = [
  /(?:rs\.?:?|inr:?|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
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
  EXPENSE_PATTERNS.forEach((pattern) => {
    if (pattern.test(text)) expenseScore += 1;
  });
  INCOME_KEYWORDS.forEach((kw) => {
    if (lower.includes(kw)) incomeScore += 1;
  });

  if (expenseScore === 0 && incomeScore === 0) return null;
  if (expenseScore >= incomeScore) return 'expense';
  return 'income';
}

// Card alerts name the payee in a "Merchant:" field; "at merchant site" elsewhere in the text is not it.
function merchantField(text) {
  return text.match(/\bmerchant\s*:\s*(.+?)(?=\s+(?:SiHub|Trxn|Txn|Ref|Date|Time|ID)\b|[,;]|\.(?:\s|$)|$)/i)?.[1].trim() ?? null;
}

// Last four digits of the account or card the SMS is about. Needs the keyword, so reference numbers don't count.
function accountDigits(text) {
  const match = text.match(/(?:\b(?:a\/c|ac(?:c(?:t|ount)?)?)|card)(?:\s*(?:no\.?|number|ending(?:\s+(?:with|in))?))?[\s.:-]*(?:[x*]+[\s-]*)?(\d{4,})/i);
  return match ? match[1].slice(-4) : null;
}

const isCreditCard = (text) => /credit\s*card/i.test(text);

function accountTypes(text) {
  if (isCreditCard(text)) return ['CREDIT_CARD'];
  if (/\b(?:a\/c|acct|account|debit\s*card)/i.test(text)) return ['BANK'];
  return ['BANK', 'CREDIT_CARD'];
}

// The one account this SMS belongs to, or null. Never a guess: the digits must match.
function matchAccount(sender, text, accounts) {
  const digits = accountDigits(text);
  if (!digits) return null;
  const types = accountTypes(text);
  let found = accounts.filter((a) => types.includes(a.type) && a.accountNumber?.slice(-4) === digits);
  const bank = extractBankName(sender, text);
  const active = found.filter((a) => Number(a.isActive ?? 1) === 1);
  if (active.length) found = active;
  if (found.length > 1 && bank) found = found.filter((a) => a.name.toUpperCase().includes(bank));
  return found.length === 1 ? found[0] : null;
}

// Money sent to Gullak is saved, not spent: it moves into the user's one active Investment account named Gullak.
// Only a debit counts, and only when exactly one such account exists. Never a guess.
function gullakTarget(text, type, accounts) {
  if (type !== 'expense' || !/gullak/i.test(text)) return null;
  const found = accounts.filter((a) => a.type === 'INVESTMENT' && /gullak/i.test(a.name) && Number(a.isActive ?? 1) === 1);
  return found.length === 1 ? found[0] : null;
}

function extractMerchant(text, sender) {
  const field = merchantField(text);
  if (field) return field;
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
  const hasKeyword = [...EXPENSE_KEYWORDS, ...INCOME_KEYWORDS].some((kw) => lower.includes(kw))
    || EXPENSE_PATTERNS.some((pattern) => pattern.test(text));
  return hasAmount && hasKeyword;
}

async function geminiParse(smsContent) {
    const { apiKey, model: modelName } = await aiConfigService.getGemini()
    if (!apiKey) return null

    try {
        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: modelName })
        const prompt = `Extract the financial transaction details from the following SMS. 
Return ONLY a valid JSON object (no markdown, no extra text) with the following structure:
{
  "amount": number (positive),
  "type": "expense" or "income",
  "merchant": "string (name of person or store or merchant)",
  "bank_name": "string (name of the bank or card, e.g. HDFC, SBI)"
}
If it is not a financial transaction, return an empty object {}.
SMS Content: "${smsContent}"`

        const result = await model.generateContent(prompt)
        const text = result.response.text().trim().replace(/```json/g, '').replace(/```/g, '')
        const parsed = JSON.parse(text)
        if (parsed.amount && parsed.type) {
            return {
                amount: parsed.amount,
                type: parsed.type,
                merchant: parsed.merchant || 'Unknown',
                bank_name: parsed.bank_name || null,
            }
        }
    } catch (e) {
        // A failed parse is just no result; the caller falls back to null. Only the message is logged, never the SMS text.
        logger.error('AI_SMS_PARSE_FAILED', { meta: e.message })
    }
    return null
}

const smsParserService = {
  accountDigits,
  matchAccount,

  // A stored SMS as the bell shows it. Worked out on every read, so a newly added account is picked up.
  describe(sms, accounts) {
    const text = sms.smsContent;
    const account = matchAccount(sms.sender, text, accounts);
    const target = gullakTarget(text, sms.parsedType, accounts);
    return {
      pendingSmsId: sms.publicId,
      status: sms.status,
      amount: Number(sms.parsedAmount),
      type: target ? 'transfer' : sms.parsedType,
      target: target && { publicId: target.publicId, name: target.name },
      gullakMissing: !target && sms.parsedType === 'expense' && /gullak/i.test(text),
      merchant: merchantField(text) || sms.merchant,
      sender: sms.sender,
      bank: extractBankName(sms.sender, text),
      last4: accountDigits(text),
      isCreditCard: isCreditCard(text),
      smsContent: text,
      receivedAt: sms.createdAt,
      account: account && {
        publicId: account.publicId,
        name: account.name,
        type: account.type,
        balance: Number(account.balance),
        isActive: Number(account.isActive ?? 1) === 1,
      },
    };
  },

  parseRegex(sender, smsContent) {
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

smsParserService.parse = async (sender, smsContent, parseMode = 'regex') =>
  (parseMode === 'ai' && (await geminiParse(smsContent))) || smsParserService.parseRegex(sender, smsContent);

export default smsParserService;
