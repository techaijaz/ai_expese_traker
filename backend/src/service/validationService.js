import Joi from 'joi'
import { ALL_DEBT_TYPES } from '../util/debtTypes.js'
import { CATEGORY_ICONS } from '../util/categoryIcons.js'

export const validationIdParam = Joi.object({
    id: Joi.string().uuid().required()
})

export const validationRegisterBody = Joi.object({
    firstName: Joi.string().required().min(2).max(50).trim(),
    lastName: Joi.string().required().min(2).max(50).trim(),
    email: Joi.string().email().required(),
    phone: Joi.string().min(4).max(20).optional().allow(null, ''),
    password: Joi.string()
        .min(8)
        .max(72)
        .required()
        .trim()
        .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/)
        .messages({
            'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character'
        }),
    consent: Joi.number().valid(1).required()
}).unknown(false)

export const validationLoginBody = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(8).max(72).required().trim()
}).unknown(false)

export const validationGoogleLoginBody = Joi.object({
    credential: Joi.string().required()
}).unknown(false)

export const validationResendVerificationBody = Joi.object({
    email: Joi.string().email().required()
}).unknown(false)

export const validationUpdateAvatarBody = Joi.object({
    avatar: Joi.string().uri().required()
}).unknown(false)

export const validationHardResetBody = Joi.object({
    password: Joi.string().required()
}).unknown(false)

export const validationForgotPasswordBody = Joi.object({
    email: Joi.string().email().required()
}).unknown(false)

export const validationResetPasswordBody = Joi.object({
    newPassword: Joi.string()
        .min(8)
        .max(72)
        .required()
        .trim()
        .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/)
        .messages({
            'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character'
        })
}).unknown(false)

export const validationChangePasswordBody = Joi.object({
    oldPassword: Joi.string().min(8).max(72).optional().allow(null, '').trim(),
    newPassword: Joi.string()
        .min(8)
        .max(72)
        .required()
        .trim()
        .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/)
        .messages({
            'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character'
        })
}).unknown(false)

const MAX_MONEY = 1e12 // fits the DECIMAL(15,2) money columns

// A day as YYYY-MM-DD that exists on the calendar (2026-02-31 does not)
const realDay = () =>
    Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/)
        .custom((value, helpers) => {
            const [y, m, d] = value.split('-').map(Number)
            const day = new Date(Date.UTC(y, m - 1, d))
            return day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? value : helpers.error('any.invalid')
        })
const money = Joi.number().min(-MAX_MONEY).max(MAX_MONEY)
const limit = Joi.number().min(0).max(MAX_MONEY)
/** Bank SMS are matched to bank and card accounts by these digits. */
export const NEEDS_DIGITS = ['BANK', 'CREDIT_CARD']
export const isLast4 = (value) => /^\d{4}$/.test(value || '')

export const validationAccountBody = Joi.object({
    name: Joi.string().required().min(2).max(72).trim(),
    type: Joi.string().valid('BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET').required(),
    accountNumber: Joi.string().allow(null, '').optional(),
    balance: money.default(0),
    creditLimit: limit.optional().default(0),
    currency: Joi.string().default('INR'),
    isActive: Joi.number().valid(0, 1).default(1),
    isDefault: Joi.number().valid(0, 1).default(0),
    billGenerationDate: Joi.date().optional().allow(null, ''),
    dueDate: Joi.date().optional().allow(null, ''),
    statementDay: Joi.number().min(1).max(31).optional().allow(null),
    dueDay: Joi.number().min(1).max(31).optional().allow(null),
    investedAmount: limit.optional().default(0),
    currentAmount: limit.optional(),
    creditCardType: Joi.string().valid('VISA', 'RUPAY', 'MASTERCARD').optional().allow(null, '')
})
    .unknown(false)
    .custom((value, helpers) => {
        if (NEEDS_DIGITS.includes(value.type) && !isLast4(value.accountNumber)) {
            return helpers.message('Enter the last 4 digits of the account')
        }
        if (value.type === 'CREDIT_CARD' && value.isDefault === 1 && value.creditCardType !== 'RUPAY') {
            return helpers.message('Only a RuPay card can be the default account')
        }
        if (value.type !== 'CASH' && value.name.trim().toLowerCase() === 'cash') {
            return helpers.error('any.invalid', { message: 'Account name can not be cash' })
        }
        
        const hasStatementDay = value.statementDay !== undefined && value.statementDay !== null;
        const hasDueDay = value.dueDay !== undefined && value.dueDay !== null;
        if (hasStatementDay && !hasDueDay) {
            return helpers.error('any.invalid', { message: 'dueDay is required when statementDay is provided' })
        }
        if (!hasStatementDay && hasDueDay) {
            return helpers.error('any.invalid', { message: 'statementDay is required when dueDay is provided' })
        }
        
        return value
    })

export const validationUpdateAccountBody = Joi.object({
    name: Joi.string().min(2).max(72).trim().optional(),
    type: Joi.string().valid('BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'WALLET').optional(),
    isActive: Joi.number().valid(0, 1).optional(),
    isDefault: Joi.number().valid(0, 1).optional(),
    accountNumber: Joi.string().allow(null, '').optional(),
    balance: money.optional(),
    creditLimit: limit.optional(),
    investedAmount: limit.optional(),
    currentAmount: limit.optional(),
    statementDay: Joi.number().min(1).max(31).optional().allow(null),
    dueDay: Joi.number().min(1).max(31).optional().allow(null),
    lastBillAmount: Joi.number().min(0).max(999999999999).optional().allow(null),
    creditCardType: Joi.string().valid('VISA', 'RUPAY', 'MASTERCARD').optional().allow(null, '')
})
    .unknown(false)
    .custom((value, helpers) => {
        const hasStatementDay = value.statementDay !== undefined && value.statementDay !== null;
        const hasDueDay = value.dueDay !== undefined && value.dueDay !== null;
        if (hasStatementDay && !hasDueDay) {
            return helpers.error('any.invalid', { message: 'dueDay is required when statementDay is provided' })
        }
        if (!hasStatementDay && hasDueDay) {
            return helpers.error('any.invalid', { message: 'statementDay is required when dueDay is provided' })
        }
        return value
    })

export const validationCategoryBody = Joi.object({
    name: Joi.string().required().min(2).max(72).trim(),
    type: Joi.string().valid('INCOME', 'EXPENSE', 'TRANSFER').required(),
    parentId: Joi.string().uuid().allow(null, '').optional(),
    icon: Joi.string().valid(...CATEGORY_ICONS).allow(null, '').optional()
}).unknown(false)

export const validationUpdateCategoryBody = Joi.object({
    name: Joi.string().min(2).max(72).trim().optional(),
    type: Joi.string().valid('INCOME', 'EXPENSE', 'TRANSFER').optional(),
    parentId: Joi.string().uuid().allow(null, '').optional(),
    icon: Joi.string().valid(...CATEGORY_ICONS).allow(null, '').optional()
}).unknown(false)

export const validationPartyBody = Joi.object({
    name: Joi.string().required().min(3).max(72).trim(),
    relation: Joi.string().valid('FRIEND', 'FAMILY', 'VENDOR', 'CLIENT').required(),
    netDebt: Joi.number().optional().default(0),
    // A person is closed with POST /parties/:id/close, never by this flag
    isNpa: Joi.boolean().valid(false).optional()
}).unknown(false)

export const validationUpdatePartyBody = Joi.object({
    name: Joi.string().min(3).max(72).trim().optional(),
    relation: Joi.string().valid('FRIEND', 'FAMILY', 'VENDOR', 'CLIENT').optional(),
    // false reopens a closed person; closing is POST /parties/:id/close. The balance only moves with entries.
    isNpa: Joi.boolean().valid(false).optional()
}).unknown(false)

const STATEMENT_DAY = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('Dates are written as YYYY-MM-DD')
// The days a statement covers: both optional, and it cannot end before it starts
export const validationStatementQuery = Joi.object({
    from: STATEMENT_DAY.optional(),
    to: STATEMENT_DAY.optional(),
    format: Joi.string().valid('pdf', 'csv').optional()
}).custom((v, h) => (v.from && v.to && v.to < v.from ? h.error('any.invalid') : v)).unknown(false)

export const validationWriteOffBody = Joi.object({
    expected: Joi.number().precision(2).min(-MAX_MONEY).max(MAX_MONEY).required(),
    // A plain day reads as UTC midnight, so the user's today may be a few hours ahead of the server: allow up to UTC+14
    date: Joi.date().custom((v, h) => (v.getTime() > Date.now() + 14 * 3600e3 ? h.error('date.max') : v)).required(),
    reason: Joi.string().trim().max(200).allow('').optional()
}).unknown(false)

export const validationWriteOffParams = Joi.object({
    id: Joi.string().uuid().required(),
    writeOffId: Joi.string().uuid().required()
})

// Money is kept to two places; rounding here gives the entry and the balance the same figure
const entryAmount = Joi.number().precision(2).greater(0).max(MAX_MONEY)

export const validationTransactionBody = Joi.object({
    date: Joi.date().required(),
    accountId: Joi.string().uuid().required(),
    type: Joi.string().valid('expense', 'income', 'transfer', 'debt', 'repayment').required(),
    amount: entryAmount.required(),
    title: Joi.string().min(2).max(100).trim().required(),
    // Older apps still send this; there is no such column, so it is dropped
    description: Joi.any().strip(),
    categoryId: Joi.string().uuid().optional().allow(null, ''),
    partyId: Joi.string().uuid().optional().allow(null, ''),
    targetAccountId: Joi.string()
        .uuid()
        .when('type', {
            is: 'transfer',
            then: Joi.required(),
            otherwise: Joi.optional().allow(null, '')
        }),
    notes: Joi.string().max(500).trim().allow(null, '').optional(),
    tags: Joi.array().items(Joi.string().trim()).optional(),
    billUrl: Joi.string().uri().allow(null, '').optional(),
    recurringId: Joi.string().uuid().optional().allow(null, ''),
    debtType: Joi.string().valid(...ALL_DEBT_TYPES).optional().allow(null, ''),
    dueDate: Joi.date().empty('').optional().allow(null),
    interestRate: Joi.number().min(0).max(100).optional().default(0),
    pendingStatus: Joi.number().valid(0, 1).default(0)
}).unknown(false)

export const validationUpdateTransactionBody = Joi.object({
    date: Joi.date().optional(),
    amount: entryAmount.optional(),
    title: Joi.string().min(2).max(100).trim().optional(),
    description: Joi.any().strip(),
    categoryId: Joi.string().uuid().allow(null, '').optional(),
    partyId: Joi.string().uuid().allow(null, '').optional(),
    accountId: Joi.string().uuid().optional(),
    type: Joi.string().valid('expense', 'income', 'transfer', 'debt', 'repayment').optional(),
    targetAccountId: Joi.string().uuid().optional().allow(null, ''),
    debtType: Joi.string().valid(...ALL_DEBT_TYPES).optional().allow(null, ''),
    dueDate: Joi.date().optional().allow(null, ''),
    interestRate: Joi.number().min(0).max(100).optional(),
    notes: Joi.string().max(500).trim().allow(null, '').optional(),
    tags: Joi.array().items(Joi.string().trim()).optional(),
    billUrl: Joi.string().uri().allow(null, '').optional(),
    pendingStatus: Joi.number().valid(0, 1).optional()
}).unknown(false)

export const validationLoanBody = Joi.object({
    partyId: Joi.string().uuid().required(),
    accountId: Joi.string().uuid().required(),
    amount: Joi.number().precision(2).required().min(1).max(MAX_MONEY),
    type: Joi.string().valid('BORROWED', 'LENT').required(),
    date: Joi.date().required(),
    interestRate: Joi.number().min(0).max(100).optional().default(0),
    dueDate: Joi.date().optional().allow(null, '')
}).unknown(false)

export const validationUpdateLoanBody = Joi.object({
    amount: Joi.number().precision(2).min(1).max(MAX_MONEY).optional(),
    date: Joi.date().optional(),
    interestRate: Joi.number().min(0).max(100).optional(),
    dueDate: Joi.date().optional().allow(null, ''),
    accountId: Joi.string().uuid().optional(),
    partyId: Joi.string().uuid().optional(),
    type: Joi.string().valid('BORROWED', 'LENT').optional()
}).unknown(false)

export const validationSettingsBody = Joi.object({
    language: Joi.string().valid('en', 'hi').optional(),
    currency: Joi.string().valid('INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'CNY').optional(),
    dateFormat: Joi.string().valid('DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY').optional(),
    decimalPlaces: Joi.any().strip(), // always two; older apps still send it
    theme: Joi.string().valid('dark', 'light', 'system').optional(),
    accentColor: Joi.string().valid('lightblue', 'tomato', 'orange', 'mint', 'brown', 'purple', 'green', 'pink').optional(),
    fiscalYear: Joi.string().valid('APR-MAR', 'JAN-DEC').optional(),
    smsParseMode: Joi.string().valid('regex', 'ai').optional(),
    timezone: Joi.string().optional(),
    country: Joi.string().optional()
}).unknown(false)

export const validationOnboardingCompleteBody = Joi.object({
    preferences: Joi.object({
        language: Joi.string().valid('en', 'hi').required(),
        currency: Joi.string().valid('INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'CNY').required(),
        dateFormat: Joi.string().valid('DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY').required(),
        decimalPlaces: Joi.any().strip(),
        theme: Joi.string().valid('dark', 'light', 'system').required(),
        accentColor: Joi.string().valid('lightblue', 'tomato', 'orange', 'mint', 'brown', 'purple', 'green', 'pink').required(),
        fiscalYear: Joi.string().valid('APR-MAR', 'JAN-DEC').required(),
        // optional: apps from before these were asked still finish onboarding
        country: Joi.string().length(2).uppercase().optional(),
        timezone: Joi.string().max(100).optional()
    }).required(),
    account: Joi.object({
        name: Joi.string().required().min(2).max(72).trim(),
        type: Joi.string().valid('BANK', 'CREDIT_CARD', 'INVESTMENT', 'WALLET').required(),
        // last four digits only; never a full account or card number
        accountNumber: Joi.string().pattern(/^\d{4}$/).allow(null, ''),
        balance: Joi.number().required().min(0).max(1e12),
        creditLimit: Joi.number().min(0).max(1e12),
        creditCardType: Joi.string().valid('VISA', 'RUPAY', 'MASTERCARD').allow(null),
        statementDay: Joi.number().integer().min(1).max(31).allow(null),
        dueDay: Joi.number().integer().min(1).max(31).allow(null)
    })
        .allow(null)
        .optional()
}).unknown(false)

export const validationOnboardingSkipBody = Joi.object({}).unknown(false)

export const validationFormalLoanBody = Joi.object({
    bankName: Joi.string().required().min(2).max(100).trim(),
    loanType: Joi.string().valid('HOME', 'CAR', 'PERSONAL', 'EDUCATION', 'BUSINESS', 'OTHER').required(),
    principal: Joi.number().precision(2).required().min(1).max(MAX_MONEY),
    interestRate: Joi.number().precision(2).required().min(0).max(100),
    tenureMonths: Joi.number().integer().required().min(1).max(600),
    // The first EMI's date
    startDate: realDay().required(),
    associatedAccountId: Joi.string().uuid().optional().allow(null, ''),
    // EMIs due before today were paid before the loan was added here
    pastPaid: Joi.boolean().default(false)
}).unknown(false)

export const validationBudgetBody = Joi.object({
    categoryId: Joi.string().uuid().required(),
    amount: Joi.number().precision(2).required().min(1).max(100000000),
    // Older apps still send these; they are no longer kept
    period: Joi.any().strip(),
    alertThreshold: Joi.any().strip(),
    rollover: Joi.any().strip(),
    notes: Joi.string().max(250).allow(null, '').optional()
}).unknown(false)

export const validationUpdateBudgetBody = Joi.object({
    categoryId: Joi.string().uuid().optional(),
    amount: Joi.number().precision(2).min(1).max(100000000).optional(),
    // Older apps still send these; they are no longer kept
    period: Joi.any().strip(),
    alertThreshold: Joi.any().strip(),
    rollover: Joi.any().strip(),
    notes: Joi.string().max(250).allow(null, '').optional()
}).unknown(false)


export const validationRecurringBody = Joi.object({
    title: Joi.string().required().min(3).max(100).trim(),
    amount: Joi.number().precision(2).required().min(1).max(100000000),
    type: Joi.string().valid('INCOME', 'EXPENSE', 'TRANSFER').required(),
    frequency: Joi.string().valid('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY').required(),
    startDate: realDay().required(),
    categoryId: Joi.string().uuid().optional().allow(null, ''),
    accountId: Joi.string().uuid().required(),
    toAccountId: Joi.string().uuid().optional().allow(null, ''),
    status: Joi.number().valid(0, 1).default(1),
    entryType: Joi.string().valid('auto', 'manual').default('auto'),
    notes: Joi.string().max(250).allow(null, '').optional()
}).unknown(false)

export const validationUpdateRecurringBody = Joi.object({
    title: Joi.string().min(3).max(100).trim().optional(),
    amount: Joi.number().precision(2).min(1).max(100000000).optional(),
    type: Joi.string().valid('INCOME', 'EXPENSE', 'TRANSFER').optional(),
    frequency: Joi.string().valid('DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY').optional(),
    nextDueDate: realDay().optional(),
    categoryId: Joi.string().uuid().optional().allow(null, ''),
    accountId: Joi.string().uuid().optional(),
    toAccountId: Joi.string().uuid().optional().allow(null, ''),
    // pausing and resuming go through the toggle, which checks the accounts and skips what was missed
    status: Joi.any().strip(),
    entryType: Joi.string().valid('auto', 'manual').optional(),
    notes: Joi.string().max(250).allow(null, '').optional()
}).unknown(false)

const assetLot = {
    quantity: Joi.number().greater(0).max(999999999999).precision(4),
    unit: Joi.string().trim().max(16).allow(null, ''),
    salePercent: Joi.number().greater(0).max(100).precision(2).allow(null),
    pricePerUnit: Joi.number().min(0).precision(2)
}

export const validationAssetBody = Joi.object({
    name: Joi.string().required().min(2).max(100).trim(),
    type: Joi.string().valid('GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE', 'LAND', 'OTHER').required(),
    ...assetLot,
    currentValue: Joi.number().min(0).precision(2).optional(),
    initialValue: Joi.number().min(0).precision(2).optional(),
    acquiredAt: Joi.date().iso().max('now').optional(),
    description: Joi.string().allow('', null).max(1000).optional(),
    associatedAccountId: Joi.alternatives().try(Joi.string(), Joi.number()).allow(null, '').optional()
}).unknown(false)

export const validationUpdateAssetBody = Joi.object({
    name: Joi.string().trim().min(2).max(100).optional(),
    type: Joi.string().valid('GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE', 'LAND', 'OTHER').optional(),
    ...assetLot,
    currentValue: Joi.number().min(0).precision(2).optional(),
    initialValue: Joi.number().min(0).precision(2).optional(),
    acquiredAt: Joi.date().iso().max('now').optional(),
    description: Joi.string().allow('', null).max(1000).optional()
}).unknown(false)

export const validationAssetRateBody = Joi.object({
    type: Joi.string().valid('GOLD', 'SILVER').required(),
    ratePerUnit: Joi.number().greater(0).max(99999999).precision(2).required()
}).unknown(false)

export const validationFormalLoanEMIPayBody = Joi.object({
    scheduleId: Joi.string().uuid().required(),
    accountId: Joi.string().uuid().required()
}).unknown(false)

export const validationRecurringToggleBody = Joi.object({
    // the status wanted, so a request sent twice cannot undo itself
    status: Joi.number().valid(0, 1).optional()
}).unknown(false)

export const validationRecurringPayBody = Joi.object({
    dueDate: realDay().required()
}).unknown(false)

export const validationFormalLoanPrepayBody = Joi.object({
    loanId: Joi.string().uuid().required(),
    amount: Joi.number().precision(2).required().min(1).max(MAX_MONEY),
    accountId: Joi.string().uuid().required(),
    date: Joi.date().required()
}).unknown(false)

export const validationFormalLoanSimulateBody = Joi.object({
    loanId: Joi.string().uuid().required(),
    extraAmount: Joi.number().precision(2).required().min(1).max(MAX_MONEY)
}).unknown(false)

export const validationConfirmationParam = Joi.object({
    token: Joi.string().uuid().required()
})

export const validationConfirmationQuery = Joi.object({
    code: Joi.string().length(6).required()
})

export const validationTransactionQuery = Joi.object({
    search: Joi.string().allow('').optional(),
    dateFrom: Joi.date().optional(),
    dateTo: Joi.date().optional(),
    categoryId: Joi.string().uuid().allow('').optional(),
    accountId: Joi.string().uuid().allow('').optional(),
    type: Joi.string().valid('expense', 'income', 'transfer', 'debt', 'repayment').optional(),
    partyId: Joi.string().uuid().allow('').optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
    page: Joi.number().integer().min(1).optional(),
    month: Joi.number().integer().min(0).max(11).optional(),
    year: Joi.number().integer().optional()
}).unknown(true)

export const validationReportQuery = Joi.object({
    period: Joi.string().valid('monthly', 'quarterly', 'yearly', 'fy', 'last6months', 'all', 'custom').default('monthly'),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional(),
    type: Joi.string().valid('income', 'expense', 'savings', 'cash flow').optional(),
    groupBy: Joi.string().valid('day', 'month', 'week').optional(),
    month: Joi.number().integer().min(0).max(11).optional(),
    year: Joi.number().integer().optional()
}).unknown(true)

export const validationExportBody = Joi.object({
    type: Joi.string().valid('csv', 'pdf').required(),
    period: Joi.string().valid('monthly', 'quarterly', 'yearly', 'fy', 'custom').required(),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional()
}).unknown(false)

export const validateJoiSchema = (schema, value) => {
    const result = schema.validate(value)
    return {
        value: result.value,
        error: result.error?.message
    }
}

const amountAdded = Joi.number().positive().max(MAX_MONEY).required()

// What the account shows today; for a card, what is owed
export const validationCorrectBalanceBody = Joi.object({ balance: Joi.number().min(0).max(MAX_MONEY).required() })

export const validationAddAmountBody = Joi.object({ amount: amountAdded })

export const validationTransferBody = Joi.object({
    accountId: Joi.string().uuid().required(),
    targetAccountId: Joi.string()
        .uuid()
        .required()
        .invalid(Joi.ref('accountId'))
        .messages({ 'any.invalid': 'Pick two different accounts' }),
    amount: amountAdded,
    title: Joi.string().max(100).allow(null, '').optional(),
    date: Joi.date().optional()
})

const zakatKey = Joi.string().pattern(/^(account|asset|party):[0-9a-fA-F-]{36}$/)
export const validationZakatRulesBody = Joi.object({
    silverPrice: Joi.number().min(0).max(10000000).allow(null),
    goldPrice: Joi.number().min(0).max(10000000).allow(null),
    nisabBasis: Joi.string().valid('silver', 'gold'),
    debtMode: Joi.string().valid('dues', 'dues_year', 'full'),
    hijriMonth: Joi.number().integer().min(1).max(12),
    hijriDay: Joi.number().integer().min(1).max(29),
    counted: Joi.object().pattern(zakatKey, Joi.boolean())
})
    .min(1)
    .unknown(false)

export const validationZakatPaymentBody = Joi.object({
    accountId: Joi.string().uuid().required(),
    forYear: Joi.string().valid('this', 'last').default('this'),
    paidOn: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    amount: Joi.number().greater(0).max(1000000000000).required(),
    recipient: Joi.string().trim().max(120).allow('', null),
    note: Joi.string().trim().max(255).allow('', null)
}).unknown(false)

// Bill Split
// Changing a spend: any of these, at least one. Who paid, the type and the notes never change.
export const validationSplitSpendEditBody = Joi.object({
    amount: Joi.number().precision(2).min(0.01).max(MAX_MONEY),
    description: Joi.string().trim().min(1).max(255),
    accountId: Joi.string().uuid(),
    categoryId: Joi.string().uuid().allow(null, ''),
    date: Joi.date()
}).min(1).unknown(false)

export const validationSplitSpendParams = Joi.object({
    id: Joi.string().uuid().required(),
    spendId: Joi.string().uuid().required()
})

export const validationSplitEventBody = Joi.object({
    name: Joi.string().trim().min(1).max(255).required()
}).unknown(false)

export const validationSplitInviteBody = Joi.object({
    email: Joi.string().trim().email().max(255).required()
}).unknown(false)

export const validationSplitSpendBody = Joi.object({
    amount: Joi.number().precision(2).min(0.01).max(MAX_MONEY).required(),
    description: Joi.string().trim().min(1).max(255).required(),
    accountId: Joi.string().uuid().required(),
    categoryId: Joi.string().uuid().optional().allow(null, ''),
    // a day ("2026-12-01", from a PWA that is still cached) or a moment; left out means now
    date: Joi.date().optional()
}).unknown(false)
