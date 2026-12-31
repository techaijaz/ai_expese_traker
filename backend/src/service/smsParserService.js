import { GoogleGenerativeAI } from '@google/generative-ai'
import aiConfigService from './aiConfigService.js'
import logger from '../util/logger.js'

const BANK_SENDERS = [
  'HDFC', 'SBI', 'ICICI', 'AXIS', 'KOTAK', 'PNB', 'BOB', 'CANARA', 'IDBI',
  'YES', 'INDUS', 'FEDERAL', 'RBL', 'PAYTM', 'PHONEPE', 'GPAY', 'BHIM',
  'AMEX', 'CITI', 'SCB', 'DBS', 'IDFC', 'AU', 'BANDHAN',
];

// Words that say money went out or came in. A strong word decides, the first one in the text winning
// (a tie goes to expense); a weak word counts only when no strong word is there.
const STRONG_EXPENSE = [
  /\bdebit(?:ed)?\b(?!\s*card)/i, /\bspent\b/i, /\bwithdrawn\b/i, /\bwithdrawal\b/i, /\bpaid\b(?!\s+by)/i,
  /\bsent\s+(?:rs\.?|inr|₹)/i, // Kotak: "Sent Rs.1400.00 from A/c X3368 to NAME"
  /\bsent\s+to\b/i, /\btransferred\s+to\b/i, /\bused\s+at\b/i,
  /\btransferred\s+from\s+(?:your\s+)?(?:a\/c|ac|acct|account)\b/i, // from the person's own account: money out
];
const STRONG_INCOME = [
  /\bcredited\b/i, /\bcredit\b(?!\s*(?:card|limit))/i, /\breceived\b/i, /\bdeposited\b/i,
  /\brefund(?:ed)?\b/i, /\breversed\b/i, /\breversal\b/i, /\bsalary\b/i, /\btransferred\s+from\b/i,
];
const WEAK_EXPENSE = [/\bpayment\s+of\b/i, /\bpurchase\b/i, /\btxn\s+of\b/i, /\btransaction\s+of\b/i];

// An OTP is only an OTP when a code stands next to the word: bank alerts often end with "never share OTP"
const OTP_CODE = [
  /\botp\b\W{0,6}(?:is\W+)?\d{4,8}\b/i,
  /\b\d{4,8}\s+(?:is\s+)?(?:your|the)\s+(?:otp|one[- ]time)/i,
  /\bone[- ]time\s+(?:password|pin)\b\W{0,8}(?:is\W+)?\d{4,8}/i,
  /\bverification\s+code\b\W{0,8}(?:is\W+)?\d{4,8}/i,
  /\bcvv\b\W{0,4}(?:is\W+)?\d{3,4}\b/i,
];
// "will be credited", "if debited", "not debited": talk of money moving that has not happened
const NOT_HAPPENED = /\b(?:will\s+be|to\s+be|if|not|could\s+not\s+be|has\s+not\s+been|was\s+not)\s+(?:been\s+)?(?:debited|credited|refunded|reversed)\b/gi;
const FAILED = /\b(?:declined|failed|unsuccessful|could\s+not\s+be\s+processed)\b/i;
// A word that says money really moved
const DONE = /\b(?:debited|credited|refunded|reversed|spent|withdrawn|paid|received|deposited)\b|\bsent\s+(?:rs\.?|inr|₹)/i;

// What the SMS says happened: the talk of what has not happened is left out
const said = (text) => text.replace(NOT_HAPPENED, ' ');

// SMS that is not a finished movement of money: a code, or one that speaks only of a payment to come or one that
// did not go through. An SMS that says money moved ("debited ... for declined ATM txn") is still a transaction.
const isNoise = (text) => {
  if (OTP_CODE.some((p) => p.test(text))) return true;
  const stripped = said(text);
  return (stripped !== text || FAILED.test(text)) && !DONE.test(stripped);
};

const AMOUNT_NUMBER = '([\\d,]+(?:\\.\\d{1,2})?)';
const PREFIX_AMOUNT = new RegExp(`(?<![a-z])(?:rs\\.?:?|inr:?|₹)\\s*${AMOUNT_NUMBER}`, 'gi');
const SUFFIX_AMOUNT = new RegExp(`${AMOUNT_NUMBER}\\s*(?:rs\\.?|inr|₹)`, 'gi');
// An amount that comes right after one of these words is what is left in the account, not what moved
const BALANCE_LABEL = /(?:bal(?:ance)?|lmt|limit|outstanding|due)[\s.:-]*(?:is|of)?[\s.:-]*$/i;

const MERCHANT_PATTERNS = [
  /\bat\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\s+via\s+|\.|\s+ref|\s+upi|$)/i,
  /\bto\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|\s+upi|$)/i,
  /\bfrom\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|$)/i,
  /\bfor\s+([A-Za-z0-9][A-Za-z0-9\s.\-&]{1,40}?)(?:\s+on\s+|\.|$)/i,
];

// The first amount that is not a balance or a limit. If every amount is one of those, there is no transaction.
function parseAmount(text) {
  const moved = (pattern) => [...text.matchAll(pattern)]
    .filter((m) => !BALANCE_LABEL.test(text.slice(Math.max(0, m.index - 30), m.index)))
    .map((m) => parseFloat(m[1].replace(/,/g, '')))
    .find((value) => !Number.isNaN(value) && value > 0);
  if (text.search(PREFIX_AMOUNT) >= 0) return moved(PREFIX_AMOUNT) ?? null; // "A/c 1234 Rs.500" is 500, not 1234
  return moved(SUFFIX_AMOUNT) ?? null;
}

const firstAt = (patterns, text) => Math.min(...patterns.map((p) => text.search(p)).map((i) => (i < 0 ? Infinity : i)));

function detectType(text) {
  const out = firstAt(STRONG_EXPENSE, text);
  const into = firstAt(STRONG_INCOME, text);
  if (out === Infinity && into === Infinity) return WEAK_EXPENSE.some((p) => p.test(text)) ? 'expense' : null;
  return out <= into ? 'expense' : 'income';
}

// Card alerts name the payee in a "Merchant:" field; "at merchant site" elsewhere in the text is not it.
function merchantField(text) {
  return text.match(/\bmerchant\s*:\s*(.+?)(?=\s+(?:SiHub|Trxn|Txn|Ref|Date|Time|ID)\b|[,;]|\.(?:\s|$)|$)/i)?.[1].trim() ?? null;
}

const DIGITS = /(?:\b(?:a\/c|ac(?:c(?:t|ount)?)?)|card)(?:\s*(?:no\.?|number|ending(?:\s+(?:with|in))?))?[\s.:-]*(?:[x*]+[\s-]*)?(\d{4,})/i;

// The last four digits of the account or card the SMS is about, and what kind it is. Needs the keyword, so reference
// numbers don't count. Card or bank comes from the words next to the digits, not from the rest of the text:
// "debited from A/c XX1234 for Credit Card payment" is the bank account.
function accountRef(text) {
  const match = text.match(DIGITS);
  if (!match) return null;
  const near = text.slice(Math.max(0, match.index - 16), match.index + match[0].length);
  let types = ['BANK', 'CREDIT_CARD'];
  if (/credit\s*card/i.test(near)) types = ['CREDIT_CARD'];
  else if (/\b(?:a\/c|acct|account|debit\s*card)/i.test(near)) types = ['BANK'];
  return { digits: match[1].slice(-4), types };
}

const accountDigits = (text) => accountRef(text)?.digits ?? null;
const isCreditCard = (text) => {
  const ref = accountRef(text);
  return ref ? ref.types.length === 1 && ref.types[0] === 'CREDIT_CARD' : /credit\s*card/i.test(text);
};

// The account this SMS belongs to, or null. Never a guess: the digits must match, and a bank that the SMS and the
// account name disagree on is not a match. An inactive account is still returned (the app then says it is inactive)
// rather than another bank's account being used in its place.
function matchAccount(sender, text, accounts) {
  const ref = accountRef(text);
  if (!ref) return null;
  let found = accounts.filter((a) => ref.types.includes(a.type) && a.accountNumber?.slice(-4) === ref.digits);
  const bank = senderBank(sender) ?? textBank(text);
  if (found.length > 1 && bank) {
    const named = found.filter((a) => a.name.toUpperCase().includes(bank));
    if (named.length) found = named;
  }
  if (found.length > 1) {
    const active = found.filter((a) => Number(a.isActive ?? 1) === 1);
    if (active.length) found = active;
  }
  if (found.length === 1 && bank && !wordIn(bank, found[0].name)) {
    const named = banks().find((b) => b !== bank && wordIn(b, found[0].name));
    if (named) return null; // the account is called after another bank
  }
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

const WALLETS = new Set(['PAYTM', 'PHONEPE', 'GPAY', 'BHIM']);
const banks = () => BANK_SENDERS.filter((b) => !WALLETS.has(b));
const wordIn = (word, text) => new RegExp(`\\b${word}\\b`, 'i').test(text);

// "VM-HDFCBK", "VA-SBICRD-S": the bank is what a part of the sender starts with. Short names must be the whole part.
function senderBank(sender) {
  const parts = String(sender || '').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  return banks().find((b) => parts.some((p) => p === b || (b.length >= 3 && p.startsWith(b)))) ?? null;
}

// A bank named in the text, when exactly one is: a payee's name must not decide the bank
function textBank(text) {
  const named = banks().filter((b) => wordIn(b, text || ''));
  return named.length === 1 ? named[0] : null;
}

function extractBankName(sender, text) {
  return senderBank(sender) ?? textBank(text) ?? BANK_SENDERS.find((b) => wordIn(b, `${sender || ''} ${text || ''}`)) ?? null;
}

function isFinancialSms(text) {
  return parseAmount(text) !== null && detectType(said(text)) !== null;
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
      receivedAt: sms.receivedAt ?? sms.createdAt, // when it reached the phone, else when the server saved it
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
    if (isNoise(text) || !isFinancialSms(text)) return null;

    const amount = parseAmount(text);
    const type = detectType(said(text));
    if (!amount || !type) return null;

    return {
      amount,
      type,
      merchant: extractMerchant(text, sender),
      bank_name: extractBankName(sender, text),
    };
  },
};

// A code or a payment that did not happen is dropped before anything, the AI included, reads it
smsParserService.parse = async (sender, smsContent, parseMode = 'regex') => {
  if (typeof smsContent !== 'string' || isNoise(smsContent)) return null;
  return (parseMode === 'ai' && (await geminiParse(smsContent))) || smsParserService.parseRegex(sender, smsContent);
};

export default smsParserService;
