import pool from '../config/database.js'
import config from '../config/config.js'
import userModel from '../model/userModel.js'
import accountModel from '../model/accountModel.js'
import categoryModel from '../model/categoryModel.js'
import transactionModel from '../model/transactionModel.js'
import partyModel from '../model/partyModel.js'
import loanModel from '../model/loanModel.js'
import budgetModel from '../model/budgetModel.js'
import recurringModel from '../model/recurringModel.js'
import upcomingModel from '../model/upcomingModel.js'
import assetModel from '../model/assetModel.js'
import settingsModel from '../model/settingsModel.js'
import netWorthSnapshotModel from '../model/netWorthSnapshotModel.js'
import zakatModel from '../model/zakatModel.js'
import formalLoanModel, { publicLoan } from '../model/formalLoanModel.js'
import loanScheduleModel, { publicInstallment } from '../model/loanScheduleModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import loanUtils from '../util/loanUtils.js'
import nextOccurrence, { countBetween, oldestKept } from '../util/nextOccurrence.js'
import logger from '../util/logger.js'
import { DEBT_TYPES } from '../util/debtTypes.js'
import dayjs from 'dayjs'
import writeOffModel from '../model/writeOffModel.js'
import { partyBuckets, closedName, reopenedName } from '../util/partyClosed.js'
import { buildStatement } from '../util/partyStatement.js'
import { BASE_RATE, isRateLot, lotWorth, lotCost, round2 } from '../util/assetMath.js'

const EXPORTED_USER_FIELDS = [
    'publicId', 'firstName', 'lastName', 'email', 'phoneNumber', 'country', 'timezone',
    'consent', 'lastLoginAt', 'createdAt', 'updatedAt'
]

const runInTransaction = async (callback) => {
    const connection = await pool.getConnection()
    await connection.beginTransaction()
    try {
        const result = await callback(connection)
        await connection.commit()
        return result
    } catch (error) {
        await connection.rollback()
        throw error
    } finally {
        connection.release()
    }
}

/**
 * A transaction that changes one user's money. Locking the user first makes two
 * requests take turns, so each reads the balances the other one left.
 * It must be the first statement, before any read fixes what the transaction sees.
 */
const inUserTransaction = (userId, callback) =>
    runInTransaction(async (connection) => {
        await connection.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId])
        return callback(connection)
    })

/** Run callback with a pooled connection and always release it (no transaction). */
const executeQuery = async (callback) => {
    const connection = await pool.getConnection()
    try {
        return await callback(connection)
    } finally {
        connection.release()
    }
}

/** Normalize updateBalanceInternal return (row object or legacy number). */
const balanceOf = (snap) =>
    snap != null && typeof snap === 'object' ? Number(snap.balance) : Number(snap)

const toUpdatedAccount = (account, snap) => {
    const payload = {
        publicId: account.publicId,
        balance: balanceOf(snap)
    }
    if (account.type === 'INVESTMENT' || snap?.type === 'INVESTMENT') {
        payload.investedAmount = Number(snap?.investedAmount ?? account.investedAmount ?? 0)
        payload.currentAmount = Number(snap?.currentAmount ?? account.currentAmount ?? 0)
    }
    return payload
}

/** What one entry does to account balances (by account id) and to what its party owes. */
export const entryEffects = ({ type, debtType, amount, accountId, targetAccountId }) => {
    const value = Number(amount)
    const out = { accounts: {}, party: 0 }
    if (type === 'expense') out.accounts[accountId] = -value
    else if (type === 'income') out.accounts[accountId] = value
    else if (type === 'transfer') {
        out.accounts[accountId] = -value
        out.accounts[targetAccountId] = (out.accounts[targetAccountId] || 0) + value
    } else if (type === 'debt') {
        const isLending = debtType === 'LENT'
        out.accounts[accountId] = isLending ? -value : value
        out.party = isLending ? value : -value
    } else if (type === 'repayment') {
        out.accounts[accountId] = debtType === 'REPAY_OUT' || debtType === 'REPAYMENT_OUT' ? -value : value
        out.party = debtType === 'REPAY_IN' || debtType === 'REPAYMENT_IN' ? -value : value
    }
    return out
}

/** Money difference, without floating point leftovers. */
const diff = (next = 0, previous = 0) => Math.round((next - previous) * 100) / 100

/** A "no" the user should see, not a server fault. */
const refusal = (message) => Object.assign(new Error(message), { clientStatus: 400 })

/** An entry of a deleted account stays exactly as it was: it can be neither changed nor removed. */
const ASSET_COLUMNS = ['userId', 'name', 'type', 'quantity', 'unit', 'variety', 'salePercent', 'initialValue', 'currentValue', 'acquiredAt', 'description', 'transactionId']
/** Only real columns reach the SQL: the model turns every key into one. */
const pickAsset = (o) => Object.fromEntries(ASSET_COLUMNS.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))
const purchaseTitle = (name) => 'Asset Purchase: ' + name
/** Gold and silver carry a sale percent and grams; the rest have neither. */
const lotShape = (lot) => {
    if (!BASE_RATE[lot.type]) return { ...lot, variety: null, salePercent: null }
    const salePercent = lot.salePercent ?? null
    // Grams only for a lot with a sale percent; an old row valued by hand keeps no unit
    return { ...lot, salePercent, unit: lot.unit || (salePercent != null ? 'g' : null) }
}
/** A percent is worked out on grams, so an old row of "1" with no weight must be given its weight first. */
const needGrams = (lot, quantityGiven) => {
    if (isRateLot(lot) && !quantityGiven) throw refusal('Enter the weight in grams.')
}
/** Worth now: quantity times the day's pure rate times the sale percent (its cost until a rate is set), else as given. */
const valuedLot = async (lot, userId, connection) => {
    if (!isRateLot(lot)) return lot.currentValue
    const rate = await assetModel.findRate(userId, lot.type, BASE_RATE[lot.type], connection)
    return rate == null ? lot.initialValue : lotWorth(lot.quantity, rate, lot.salePercent)
}
const frozen = (account) => refusal(`${account.name} was deleted, so this entry can no longer be changed.`)

/** A loan or repayment must say which way the money goes, or the wrong side of the books moves; any other entry has no direction. */
const directionOf = (type, debtType) => {
    const allowed = DEBT_TYPES[type]
    if (!allowed) return null
    if (!allowed.includes(debtType)) throw refusal(`A ${type} needs a direction: ${allowed.join(', ')}`)
    return debtType
}

/**
 * An entry moves a real amount: a negative one would run the books backwards. Returns it as a number.
 * A new entry must be more than zero; an edit may bring an opening balance down to zero.
 */
const entryAmountOf = (amount, { allowZero = false } = {}) => {
    const value = Number(amount)
    if (amount === null || amount === '' || !Number.isFinite(value) || value < 0 || (value === 0 && !allowZero)) {
        throw refusal(allowZero ? 'The amount cannot be negative' : 'The amount must be more than zero')
    }
    return value
}

/** Does an entry of this kind take money out of its account? */
const takesMoney = (type, debtType) =>
    type === 'expense' ||
    type === 'transfer' ||
    (type === 'debt' && debtType === 'LENT') ||
    (type === 'repayment' && (debtType === 'REPAY_OUT' || debtType === 'REPAYMENT_OUT'))

/** A card stops at its limit (none set means no limit), every other account at zero. */
const assertCanPay = (account, amount) => {
    if (account.type === 'CREDIT_CARD') {
        if (Number(account.creditLimit) > 0 && Number(account.balance) - Number(amount) < -Number(account.creditLimit)) throw refusal('Insufficient credit limit')
    } else if (Number(account.balance) < Number(amount)) {
        throw refusal('Insufficient balance')
    }
}

/** Spending, lending or repaying out of an account; a transfer is not, so an investment can still be cashed out. */
const spendsFromAccount = (type, debtType) => type !== 'transfer' && takesMoney(type, debtType)

/** An investment account holds money to grow, not to spend: move it to a bank account first. */
const assertSpendable = (account) => {
    if (account.type === 'INVESTMENT') throw refusal(`${account.name} is an investment account. Move the money to a bank account first, then pay from there.`)
}

/** A transfer moves money between two accounts; from and to the same one would only confuse the books. */
const assertTwoAccounts = (account, targetAccount) => {
    if (account && targetAccount && account.id === targetAccount.id) throw refusal('Choose two different accounts')
}

/** A Bill Split spend is part of its event: the settlement is worked out from it, so it is not changed from Transactions. */
const assertNotSplitSpend = async (transaction, connection) => {
    const event = await splitTransactionModel.findEventOfTransaction(transaction.publicId, connection)
    if (!event) return
    const words = event.status === 'completed'
        ? `This spend belongs to the completed Bill Split event ${event.name}, so it can no longer be changed.`
        : `This spend belongs to the Bill Split event ${event.name}. Open the event to edit or delete it.`
    throw Object.assign(new Error(words), { clientStatus: 409 })
}


/** A loan EMI is tied to its schedule and a prepayment redraws it, so neither is edited: an EMI is deleted and paid again. */
const assertEditable = async (transaction, userId, connection) => {
    await assertNotSplitSpend(transaction, connection)
    if (await loanScheduleModel.findByTransactionIdInternal(transaction.id, userId, connection)) {
        throw Object.assign(new Error('This is a loan EMI, so it cannot be edited. Delete it and pay the instalment again.'), { clientStatus: 409 })
    }
    if (await formalLoanModel.isPrepayment(transaction, userId, connection)) {
        throw Object.assign(new Error('This is a loan prepayment, so it cannot be edited.'), { clientStatus: 409 })
    }
}

/** An edit may not leave an account lower than it can go: zero, or a card's limit. `delta` is the (negative) change. */
const assertStaysAbove = (account, delta, hint = '') => {
    const after = diff(Number(account.balance), -delta)
    if (account.type === 'CREDIT_CARD') {
        if (Number(account.creditLimit) > 0 && after < -Number(account.creditLimit)) throw refusal(`This would take ${account.name} past its credit limit.${hint}`)
    } else if (after < 0) {
        throw refusal(`This would take ${account.name} below zero.${hint}`)
    }
}

/** Inactive accounts take no new entries. */
const assertActive = (...accounts) => {
    const off = accounts.find((a) => a && Number(a.isActive) === 0)
    if (off) throw refusal(`${off.name} is inactive`)
}

/** A transfer goes from one account to another; nothing else has a second account. */
const checkRuleAccounts = ({ type, accountId, toAccountId }) => {
    if (type !== 'TRANSFER') return
    if (!toAccountId) throw refusal('Choose the account the transfer goes to')
    if (toAccountId === accountId) throw refusal('A transfer needs two different accounts')
}

/** A rule's public ids as row ids, refusing any the user does not own or cannot use. */
const ruleIds = async (data, userId, { spending = false } = {}, connection = pool) => {
    const out = { ...data }
    for (const key of ['accountId', 'toAccountId']) {
        if (!data[key]) continue
        const account = await accountModel.findByPublicIdInternal(data[key], userId, connection)
        if (!account) throw refusal('Account not found')
        assertActive(account)
        if (spending && key === 'accountId') assertSpendable(account)
        out[key] = account.id
    }
    if (data.categoryId) {
        const category = await categoryModel.findByPublicIdInternal(data.categoryId, userId, connection)
        if (!category) throw refusal('Category not found')
        out.categoryId = category.id
    }
    return out
}

/** The most missed dates one run books for a rule; older ones are dropped. */
const MAX_CATCH_UP = 31

/** Books one due date of a locked rule row as an entry on `date`, then moves the rule on. */
const postRecurring = async (task, date, title, connection) => {
    const { updatedAccounts } = await databaseService.createTransaction(
        {
            userId: task.userId,
            date,
            amount: task.amount,
            categoryId: task.categoryId,
            accountId: task.accountId,
            targetAccountId: task.toAccountId,
            title,
            type: task.type.toLowerCase(),
            recurringId: task.id
        },
        connection
    )
    await recurringModel.updateInternal(
        task.id,
        task.userId,
        { lastProcessedAt: new Date(), nextDueDate: nextOccurrence(task.startDate || task.nextDueDate, task.frequency, task.nextDueDate) },
        connection
    )
    return updatedAccounts
}

/** A bank loan's account, as a row id; a new choice must be one the user can pay from. */
const loanAccountId = async (publicId, userId, connection, current = null) => {
    if (!publicId) return null
    const account = await accountModel.findByPublicIdInternal(publicId, userId, connection)
    if (!account) {
        // The form sends back the loan's own account even after it was deleted: keep that link as it is
        const own = current ? await accountModel.findByIdInternal(current, userId, connection, true) : null
        if (own && own.publicId === publicId) return own.id
        throw refusal('Account not found')
    }
    if (account.id !== current) assertActive(account)
    return account.id
}

/** A bank loan's prepayments are found by its name, so two loans may not share one (case aside). `exceptId` is the loan being renamed. */
const assertNameFree = async (bankName, userId, connection, exceptId = null) => {
    const [[row]] = await connection.query(
        `SELECT COUNT(*) AS same FROM formal_loans WHERE userId = ? AND isDeleted = 0 AND LOWER(bankName) = LOWER(?)${exceptId ? ' AND id <> ?' : ''}`,
        exceptId ? [userId, bankName, exceptId] : [userId, bankName]
    )
    if (Number(row?.same)) throw Object.assign(new Error(`You already have a loan named ${bankName}. Add something to the name, like ${bankName} Home.`), { clientStatus: 409 })
}

/** Money already paid on a loan here, as EMIs or a prepayment: its amount, rate, months and first date are then fixed. */
const paymentsRecorded = async (loan, userId, connection) => {
    const [[{ booked }]] = await connection.query('SELECT COUNT(*) AS booked FROM loan_schedules WHERE loanId = ? AND transactionId IS NOT NULL', [loan.id])
    const [[{ prepaid }]] = await connection.query(
        'SELECT COUNT(*) AS prepaid FROM transactions WHERE userId = ? AND isDeleted = 0 AND type = \'repayment\' AND title = ? AND createdAt >= ?',
        [userId, `Prepayment - ${loan.bankName}`, loan.createdAt]
    )
    return Boolean(Number(booked) || Number(prepaid))
}

/**
 * A bank loan's installments and totals. With `pastPaid`, EMIs due before `today` were paid
 * before the app knew of the loan: they count as paid and take nothing from any account.
 */
const planLoan = ({ principal, interestRate, tenureMonths, startDate }, pastPaid, today) => {
    const schedule = loanUtils.generateAmortizationSchedule(principal, interestRate, tenureMonths, startDate)
    const before = pastPaid ? schedule.filter((row) => row.dueDate < today) : []
    for (const row of before) row.status = 'PAID'
    const outstandingBalance = before.length ? before.at(-1).remainingBalance : Number(principal)
    const total = (key) => Math.round(schedule.reduce((sum, row) => sum + row[key], 0) * 100) / 100
    return {
        schedule,
        terms: {
            emiAmount: loanUtils.calculateEMI(principal, interestRate, tenureMonths),
            totalRepayment: total('emiAmount'),
            totalInterest: total('interestComponent'),
            outstandingBalance,
            status: outstandingBalance > 0 ? 'ACTIVE' : 'CLOSED'
        }
    }
}

/** The installments left on `balance` at the loan's EMI, numbered on from the last one paid. */
const rescheduled = (loan, balance, schedules) => {
    const paid = schedules.filter((s) => s.status === 'PAID').map((s) => s.installmentNo)
    const fromNo = Math.max(0, ...paid) + 1
    return loanUtils.recalculateScheduleAfterPrepayment(balance, loan.interestRate, loan.emiAmount, loan.startDate, fromNo)
}

// What was invested never drops below 0, so taking out more than was put in cannot be
// undone by adding it back. When that happened, replay the entries instead.
// ponytail: a hand-corrected figure after a full withdrawal is replayed from the entries.
const replayInvested = (entries, accountId) =>
    entries.reduce(
        ({ value, floored }, entry) => {
            const next = diff(value, -(entryEffects(entry).accounts[accountId] || 0))
            return { value: Math.max(0, next), floored: floored || next < 0 }
        },
        { value: 0, floored: false }
    )

/** Call before the change is written. newEntry is null when the entry is being deleted. */
const investedAfter = async (accountId, userId, oldEntry, newEntry, connection) => {
    const account = await accountModel.findByIdInternal(accountId, userId, connection, true)
    if (account?.type !== 'INVESTMENT') return null
    const entries = await transactionModel.findByAccountInternal(accountId, userId, connection)
    const changed = entries.filter((e) => e.id !== oldEntry.id)
    if (newEntry) changed.push({ ...newEntry, id: oldEntry.id })
    changed.sort((a, b) => a.id - b.id)
    const before = replayInvested(entries, accountId)
    const after = replayInvested(changed, accountId)
    return before.floored || after.floored ? after.value : null
}

/**
 * Takes a transaction back out of the books, inside the caller's transaction: puts every balance and
 * party debt right again, then soft-deletes it and what hangs off it (an EMI, a loan record, an asset).
 * Used by deleteTransaction and by deleteAsset, so an asset's purchase is undone the same way.
 */
const removeTransaction = async (transaction, userId, connection, { guardBalance = false } = {}) => {
    const emi = await loanScheduleModel.findByTransactionIdInternal(transaction.id, userId, connection)

    // Putting an EMI back while a later one stays paid would leave a gap in the schedule
    if (emi) {
        const [[after]] = await connection.query('SELECT COUNT(*) AS later FROM loan_schedules WHERE loanId = ? AND status = \'PAID\' AND installmentNo > ?', [emi.loanId, emi.installmentNo])
        if (Number(after?.later)) throw Object.assign(new Error('A later EMI of this loan is paid, so delete that one first.'), { clientStatus: 409 })
    }

    // A prepayment redraws the whole schedule, so there is nothing to simply put back
    if (!emi && (await formalLoanModel.isPrepayment(transaction, userId, connection))) {
        throw Object.assign(new Error('This is a loan prepayment, so it cannot be deleted. The loan would still count it as paid.'), { clientStatus: 409 })
    }

    // An entry of a deleted account stays as it was. Putting money back into a closed one would change
    // its balance, so that account is turned on first.
    for (const accountId of [transaction.accountId, transaction.targetAccountId].filter(Boolean)) {
        const row = await accountModel.findByIdInternal(accountId, userId, connection, true)
        if (row && Number(row.isDeleted) === 1) throw frozen(row)
        if (row && Number(row.isActive) === 0 && Number(transaction.amount) !== 0) throw refusal(`${row.name} is inactive. Turn it back on to delete this.`)
    }

    // Taking money back out (an income, a loan received) must not leave an account lower than it can go:
    // the money was spent since, so those entries have to be put right first.
    if (guardBalance) {
        for (const [accountId, effect] of Object.entries(entryEffects(transaction).accounts)) {
            const delta = diff(0, effect)
            if (delta < 0) {
                const account = await accountModel.findByIdInternal(Number(accountId), userId, connection, true)
                // an investment is marked up and down, so "already used" would be untrue for it
                assertStaysAbove(
                    account,
                    delta,
                    account.type === 'INVESTMENT'
                        ? ' It is worth less than this entry now. Update its value first, then delete this.'
                        : ' The money from this entry has already been used, so change or delete those entries first.'
                )
            }
        }
    }

    const invested = []
    for (const accountId of [transaction.accountId, transaction.targetAccountId].filter(Boolean)) {
        invested.push([accountId, await investedAfter(accountId, userId, transaction, null, connection)])
    }

    // Reverse Balances
    if (transaction.type === 'expense') {
        await accountModel.updateBalanceInternal(transaction.accountId, userId, transaction.amount, connection)
    } else if (transaction.type === 'income') {
        await accountModel.updateBalanceInternal(transaction.accountId, userId, -transaction.amount, connection)
    } else if (transaction.type === 'transfer') {
        await accountModel.updateBalanceInternal(transaction.accountId, userId, transaction.amount, connection)
        await accountModel.updateBalanceInternal(transaction.targetAccountId, userId, -transaction.amount, connection)
    } else if (transaction.type === 'debt') {
        const balanceChange = transaction.debtType === 'LENT' ? transaction.amount : -transaction.amount
        await accountModel.updateBalanceInternal(transaction.accountId, userId, balanceChange, connection)
        if (transaction.partyId) {
            const debtChange = transaction.debtType === 'LENT' ? -transaction.amount : transaction.amount
            await partyModel.updateNetDebtInternal(transaction.partyId, userId, debtChange, connection)
        }
    } else if (transaction.type === 'repayment') {
        const isRepayOut = transaction.debtType === 'REPAY_OUT' || transaction.debtType === 'REPAYMENT_OUT'
        const balanceChange = isRepayOut ? transaction.amount : -transaction.amount
        await accountModel.updateBalanceInternal(transaction.accountId, userId, balanceChange, connection)
        if (transaction.partyId) {
            const isRepayIn = transaction.debtType === 'REPAY_IN' || transaction.debtType === 'REPAYMENT_IN'
            const debtChange = isRepayIn ? transaction.amount : -transaction.amount
            await partyModel.updateNetDebtInternal(transaction.partyId, userId, debtChange, connection)
        }
    }

    for (const [accountId, value] of invested) {
        if (value != null) await accountModel.updateInternal(accountId, userId, { investedAmount: value }, connection)
    }

    // Soft Delete Transaction
    await transactionModel.deleteInternal(transaction.id, userId, connection)

    if (emi) {
        await loanScheduleModel.markAsPendingInternal(emi.id, userId, connection)
        await formalLoanModel.restoreBalanceInternal(emi.loanId, userId, emi.principalComponent, connection)
    }

    // Soft Delete Linked Loan
    await loanModel.deleteByTransactionIdInternal(transaction.id, userId, connection)

    // Soft Delete Linked Asset
    await assetModel.deleteByTransactionId(transaction.id, userId, connection)

    return { success: true, ...(emi && { reopenedEmi: emi.installmentNo }) }
}

const databaseService = {
    // Shared with the bill-split service, which has to write several rows as one unit
    runInTransaction,
    inUserTransaction,
    connect: async () => {
        try {
            const connection = await pool.getConnection()
            connection.release()
            return {
                options: {
                    database: config.DB.NAME
                }
            }
        } catch (error) {
            throw error
        }
    },
    // User Methods
    findUserByEmail: (email) => {
        return userModel.findByEmail(email)
    },
    findUserById: (id) => {
        return userModel.findById(id)
    },
    registerUser: (userData) => {
        return userModel.create(userData)
    },
    findUserByConfirmationTokenAndCode: (token, code) => {
        return userModel.findByConfirmationTokenAndCode(token, code)
    },
    findUserByPasswordResetToken: (token) => {
        return userModel.findByPasswordResetToken(token)
    },
    getRefreshToken: (token) => {
        return userModel.findByRefreshToken(token)
    },
    updateUser: (id, updateData) => {
        return userModel.update(id, updateData)
    },
    findUserSettings: (userId) => {
        return settingsModel.findByUserId(userId)
    },

    // Account Methods
    createAccount: (accountData) => {
        return accountModel.create(accountData)
    },
    getAccountsByUserId: (userId) => {
        return accountModel.findByUserId(userId)
    },
    findAccountById: (id, userId, connection) => {
        return accountModel.findById(id, userId, connection)
    },
    updateAccount: (publicId, userId, updateData) => {
        return accountModel.update(publicId, userId, updateData)
    },
    updateAccountInternal: (id, userId, updateData) => {
        return accountModel.updateInternal(id, userId, updateData)
    },
    deleteAccount: (id, userId) => {
        return accountModel.delete(id, userId)
    },
    pauseRecurringByAccount: (accountPublicId, userId) => {
        return recurringModel.pauseByAccount(accountPublicId, userId)
    },
    countAccountsByType: (userId, type, excludeId) => {
        return accountModel.countByType(userId, type, excludeId)
    },
    countOtherAccounts: (userId) => {
        return accountModel.countOtherThanCash(userId)
    },
    findAccountByNumber: (userId, accountNumber) => {
        return accountModel.findByAccountNumber(userId, accountNumber)
    },
    unsetDefaultAccounts: (userId) => {
        return accountModel.unsetDefaultAccounts(userId)
    },
    initializeUserCategories: async (userId, connection = pool) => {
        const countResult = await categoryModel.countByUserId(userId, connection)
        const existing = Number(countResult)

        if (existing === 0) {
            const categoryData = [
                { userId, name: 'Expense', type: 'EXPENSE' },
                { userId, name: 'Income', type: 'INCOME' },
                { userId, name: 'Transfer', type: 'TRANSFER' }
            ]
            const result = await categoryModel.insertMany(categoryData, connection)
            return result
        }
        return []
    },
    getOrCreateOpeningBalanceCategory: async (userId, connection = pool) => {
        let category = await categoryModel.findByName(userId, 'Opening Balance', connection)
        if (!category) {
            category = await categoryModel.create(
                {
                    userId,
                    name: 'Opening Balance',
                    type: 'INCOME',
                    icon: 'Flag'
                },
                connection
            )
        }
        return category
    },
    createAccountWithTransaction: async (userId, accountData, existingConnection = null) => {
        const callback = async (connection) => {
            let initialBalance = accountData.type === 'INVESTMENT' ? Number(accountData.investedAmount || 0) : Number(accountData.balance || 0)

            // Handle Balance for Credit Card (store as negative debt)
            if (accountData.type === 'CREDIT_CARD' && initialBalance !== 0) {
                initialBalance = -Math.abs(initialBalance)
            }

            const account = await accountModel.create({ ...accountData, userId, balance: 0 }, connection)

            // Get or Create Opening Balance Category
            const category = await databaseService.getOrCreateOpeningBalanceCategory(userId, connection)

            // Create Opening Balance Transaction
            await transactionModel.create(
                {
                    userId,
                    accountId: account.id,
                    type: accountData.type === 'CREDIT_CARD' ? 'expense' : 'income',
                    amount: Math.abs(initialBalance),
                    title: 'Opening Balance',
                    date: new Date(),
                    categoryId: category.id,
                    notes: 'Initial balance at account creation',
                    balanceSnapshot: initialBalance
                },
                connection
            )

            // Update account balance
            // For investments, we want the account balance to reflect currentAmount,
            // but the transaction ledger to reflect investedAmount.
            const finalBalance = accountData.type === 'INVESTMENT' ? Number(accountData.balance || 0) : initialBalance
            // Do not bump investedAmount here — it was set on create; this only applies market/current balance.
            await accountModel.updateBalanceInternal(account.id, userId, finalBalance, connection, {
                adjustInvested: false
            })
            account.balance = finalBalance

            return account
        }

        if (existingConnection) {
            return await callback(existingConnection)
        } else {
            return await runInTransaction(callback)
        }
    },

    setDefaultData: async (userId, existingConnection = null) => {
        const callback = async (connection) => {
            // 1. Initialize Categories
            await databaseService.initializeUserCategories(userId, connection)

            // 2. Prevent duplicate CASH account creation
            const cashCount = await accountModel.countByType(userId, 'CASH', null, connection)
            if (cashCount > 0) {
                return { message: 'Default data already exists' }
            }

            // 3. Create Default CASH Account
            const accountData = {
                userId,
                name: 'CASH',
                type: 'CASH',
                balance: 0.0,
                isActive: 1,
                isDefault: 1,
                isCash: 1
            }

            const account = await databaseService.createAccountWithTransaction(userId, accountData, connection)

            // 4. Update user status
            const updatedUser = await userModel.update(userId, { setBasicDetails: 1 }, connection)

            return { account, user: updatedUser }
        }

        if (existingConnection) {
            return await callback(existingConnection)
        } else {
            return await runInTransaction(callback)
        }
    },

    setupOnboardingData: async (userId, data) => {
        const { preferences, account } = data

        return await runInTransaction(async (connection) => {
            if (await userModel.lockOnboarding(userId, connection)) return { success: true }

            // 1. Initialize Categories and CASH Account (Standard Setup)
            // This ensures CASH account and basic categories always exist.
            await databaseService.setDefaultData(userId, connection)

            // 2. Create Secondary Account if provided
            if (account) {
                // Check if user already has a non-cash account to prevent duplicates on retries
                const otherCount = await accountModel.countOtherThanCash(userId, connection)
                if (otherCount === 0) {
                    if (account.name.trim().toLowerCase() === 'cash') {
                        throw new Error('A CASH account is already active. Please name your bank account differently.')
                    }

                    // Create the user's account as non-default
                    await databaseService.createAccountWithTransaction(
                        userId,
                        {
                            ...account,
                            ...(account.type === 'INVESTMENT' && { investedAmount: account.balance, currentAmount: account.balance }),
                            userId,
                            isDefault: 0
                        },
                        connection
                    )
                }
            }

            // 3. Update Settings if preferences are provided
            // country and time zone belong to the user, the rest to the settings row
            const { country, timezone, ...settings } = preferences || {}
            if (preferences) {
                await settingsModel.update(userId, settings, connection)
            }

            // 4. Finalize User Flags
            const userUpdates = {
                onboardingDone: 1,
                setBasicDetails: 1,
                ...(country && { country }),
                ...(timezone && { timezone })
            }

            await userModel.update(userId, userUpdates, connection)

            return { success: true }
        })
    },

    // Category Methods
    findCategoryByName: (userId, name) => {
        return categoryModel.findByName(userId, name)
    },
    getCategoriesByUserId: (userId) => {
        return categoryModel.findByUserId(userId)
    },
    createCategory: (categoryData) => {
        return categoryModel.create(categoryData)
    },
    updateCategory: (id, userId, updateData) => {
        return categoryModel.update(id, userId, updateData)
    },
    deleteCategory: (id, userId) => {
        return categoryModel.delete(id, userId)
    },
    deleteSubCategories: (parentId, userId) => {
        return categoryModel.deleteSubCategories(parentId, userId)
    },
    countCategories: (userId) => {
        return categoryModel.countByUserId(userId)
    },

    // Transaction Methods
    // A correction records what the bank already shows, so no spending limit applies to it
    createTransaction: async (payload, existingConnection = null, { correction = false } = {}) => {
        const callback = async (connection) => {
            const { userId, type } = payload
            const amount = entryAmountOf(payload.amount)
            const debtType = directionOf(type, payload.debtType)

            // 1. Resolve IDs (Handle both internal integers and public UUIDs)
            const resolveAccount = async (id) => {
                if (!id) return null
                return typeof id === 'number'
                    ? await accountModel.findByIdInternal(id, userId, connection)
                    : await accountModel.findByPublicIdInternal(id, userId, connection)
            }

            const resolveCategory = async (id) => {
                if (!id) return null
                return typeof id === 'number'
                    ? await categoryModel.findByIdInternal(id, userId, connection)
                    : await categoryModel.findByPublicIdInternal(id, userId, connection)
            }

            const resolveParty = async (id) => {
                if (!id) return null
                return typeof id === 'number'
                    ? await partyModel.findByIdInternal(id, userId, connection)
                    : await partyModel.findByPublicIdInternal(id, userId, connection)
            }

            const account = await resolveAccount(payload.accountId)
            if (!account) throw new Error('Account not found')

            let targetAccount = null
            if (type === 'transfer' && payload.targetAccountId) {
                targetAccount = await resolveAccount(payload.targetAccountId)
                if (!targetAccount) throw new Error('Target account not found')
            }
            assertTwoAccounts(account, targetAccount)
            assertActive(account, targetAccount)

            let category = await resolveCategory(payload.categoryId)
            let party = await resolveParty(payload.partyId)

            const internalPayload = {
                ...payload,
                accountId: account.id,
                targetAccountId: targetAccount ? targetAccount.id : null,
                categoryId: category ? category.id : null,
                partyId: party ? party.id : null,
                amount,
                debtType
            }

            if (!correction && spendsFromAccount(type, debtType)) assertSpendable(account)
            if (!correction && takesMoney(type, debtType)) assertCanPay(account, amount)

            // 2. Update Balances
            const updatedAccounts = []
            let balanceSnapshot = account.balance
            let targetBalanceSnapshot = null

            if (type === 'expense') {
                const snap = await accountModel.updateBalanceInternal(internalPayload.accountId, userId, -amount, connection)
                balanceSnapshot = balanceOf(snap)
                updatedAccounts.push(toUpdatedAccount(account, snap))
            } else if (type === 'income') {
                const snap = await accountModel.updateBalanceInternal(internalPayload.accountId, userId, amount, connection)
                balanceSnapshot = balanceOf(snap)
                updatedAccounts.push(toUpdatedAccount(account, snap))
            } else if (type === 'transfer') {
                if (!internalPayload.targetAccountId) throw new Error('Target account required for transfer')

                const sourceSnap = await accountModel.updateBalanceInternal(internalPayload.accountId, userId, -amount, connection)
                const targetSnap = await accountModel.updateBalanceInternal(internalPayload.targetAccountId, userId, amount, connection)
                balanceSnapshot = balanceOf(sourceSnap)
                targetBalanceSnapshot = balanceOf(targetSnap)

                updatedAccounts.push(
                    toUpdatedAccount(account, sourceSnap),
                    toUpdatedAccount(targetAccount, targetSnap)
                )
            } else if (type === 'debt') {
                const isLending = debtType === 'LENT'
                const balanceChange = isLending ? -amount : amount
                const snap = await accountModel.updateBalanceInternal(internalPayload.accountId, userId, balanceChange, connection)
                balanceSnapshot = balanceOf(snap)
                updatedAccounts.push(toUpdatedAccount(account, snap))

                if (internalPayload.partyId) {
                    const debtChange = isLending ? amount : -amount
                    await partyModel.updateNetDebtInternal(internalPayload.partyId, userId, debtChange, connection)
                }
            } else if (type === 'repayment') {
                const isRepayOut = debtType === 'REPAY_OUT' || debtType === 'REPAYMENT_OUT'
                const balanceChange = isRepayOut ? -amount : amount
                const snap = await accountModel.updateBalanceInternal(internalPayload.accountId, userId, balanceChange, connection)
                balanceSnapshot = balanceOf(snap)
                updatedAccounts.push(toUpdatedAccount(account, snap))

                if (internalPayload.partyId) {
                    const isRepayIn = debtType === 'REPAY_IN' || debtType === 'REPAYMENT_IN'
                    const debtChange = isRepayIn ? -amount : amount
                    await partyModel.updateNetDebtInternal(internalPayload.partyId, userId, debtChange, connection)
                }
            }

            // 3. Create Transaction
            const transactionPayload = {
                ...internalPayload,
                balanceSnapshot,
                targetBalanceSnapshot
            }

            const transaction = await transactionModel.create(transactionPayload, connection)

            // 4. Create Loan Record if applicable
            if (type === 'debt' && party && (debtType === 'LENT' || debtType === 'BORROWED')) {
                await loanModel.create(
                    {
                        userId,
                        partyId: party.id,
                        accountId: account.id,
                        transactionId: transaction.id,
                        amount,
                        type: debtType,
                        date: payload.date || new Date(),
                        interestRate: payload.interestRate || 0,
                        dueDate: payload.dueDate || null,
                        status: 'PENDING'
                    },
                    connection
                )
            }

            return { transaction, updatedAccounts }
        }

        if (existingConnection) {
            return await callback(existingConnection)
        } else {
            return await inUserTransaction(payload.userId, callback)
        }
    },
    /** Brings an account to what it really holds, as one entry for the difference. */
    correctBalance: (accountPublicId, userId, balance) =>
        inUserTransaction(userId, async (connection) => {
            const account = await accountModel.findByPublicIdInternal(accountPublicId, userId, connection)
            if (!account) throw new Error('Account not found')
            const change = diff(balance, Number(account.balance))
            if (!change) return

            await databaseService.createTransaction(
                {
                    userId,
                    accountId: account.id,
                    type: change > 0 ? 'income' : 'expense',
                    amount: Math.abs(change),
                    title: 'Balance Correction',
                    date: new Date()
                },
                connection,
                { correction: true }
            )
        }),
    findTransactionByTitle: (userId, accountId, title) => {
        return transactionModel.findByTitle(userId, accountId, title)
    },
    backfillOpeningBalanceTransaction: async (userId, accountPublicId, { type, amount, balanceSnapshot, categoryId }) => {
        const account = await accountModel.findByPublicIdInternal(accountPublicId, userId)
        if (!account) throw new Error('Account not found')

        return transactionModel.create({
            userId,
            accountId: account.id,
            type,
            amount: Math.abs(amount),
            title: 'Opening Balance',
            date: new Date(),
            categoryId,
            notes: 'Initial balance at account creation',
            balanceSnapshot
        })
    },
    getTransactionsByUserId: (userId, filters) => {
        return transactionModel.findAll(userId, filters)
    },
    countTransactions: (userId, filters) => {
        return transactionModel.countAll(userId, filters)
    },
    updateTransaction: async (id, userId, payload, existingConnection = null, { userEdit = false } = {}) => {
        const callback = async (connection) => {
            // 1. Fetch Old Transaction (Internal)
            const resolveTx = async (txId) => {
                if (typeof txId === 'number') return await transactionModel.findByIdInternal(txId, userId, connection)
                const tx = await transactionModel.findByPublicIdInternal(txId, userId, connection)
                return tx ? await transactionModel.findByIdInternal(tx.id, userId, connection) : null
            }

            const oldTransaction = await resolveTx(id)
            if (!oldTransaction) throw new Error('Transaction not found')
            // Only an edit a person makes by hand (the transaction and loan screens) is stopped here. The opening-balance and asset screens move their own entries.
            if (userEdit) await assertEditable(oldTransaction, userId, connection)

            // 2. Resolve public IDs to internal IDs for the payload
            // 2. Resolve IDs (Handle both internal integers and public UUIDs)
            // Fall back to oldTransaction values for missing payload fields
            // The entry's own accounts stay usable even if deleted or inactive since.
            const own = {}
            for (const oldId of [oldTransaction.accountId, oldTransaction.targetAccountId]) {
                const found = oldId ? await accountModel.findByIdInternal(oldId, userId, connection, true) : null
                if (found) own[oldId] = found
            }
            const gone = Object.values(own).find((a) => Number(a.isDeleted) === 1)
            if (gone) throw frozen(gone)
            const resolveAccount = async (val, oldId) => {
                if (val === undefined) return own[oldId] || null
                if (!val) return null
                const kept = Object.values(own).find((a) => a.id === val || a.publicId === val)
                if (kept) return kept
                return typeof val === 'number'
                    ? await accountModel.findByIdInternal(val, userId, connection)
                    : await accountModel.findByPublicIdInternal(val, userId, connection)
            }

            // The entry's own category or person stays linked, sent again or left out, even if it was deleted since.
            // Any other id must exist; null clears the link.
            const resolveOwn = async (table, label, finders, val, oldId) => {
                const [byId, byPublicId] = finders
                const [[own]] = oldId ? await connection.query(`SELECT id, publicId FROM ${table} WHERE id = ? AND userId = ?`, [oldId, userId]) : [[]]
                if (val === undefined || (own && (val === own.publicId || val === own.id))) return own ? { id: own.id } : null
                if (!val) return null
                const found = typeof val === 'number' ? await byId(val, userId, connection) : await byPublicId(val, userId, connection)
                if (!found) throw Object.assign(new Error(`${label} not found`), { clientStatus: 404 })
                return found
            }
            const resolveCategory = (val, oldId) => resolveOwn('categories', 'Category', [categoryModel.findByIdInternal, categoryModel.findByPublicIdInternal], val, oldId)
            const resolveParty = (val, oldId) => resolveOwn('parties', 'Person', [partyModel.findByIdInternal, partyModel.findByPublicIdInternal], val, oldId)

            const account = await resolveAccount(payload.accountId, oldTransaction.accountId)
            if (!account) throw Object.assign(new Error('Account not found'), { clientStatus: 404 })

            const type = payload.type !== undefined ? payload.type : oldTransaction.type
            // Only a transfer has a second account, and only a loan or repayment has a person
            const targetAccount = type === 'transfer' ? await resolveAccount(payload.targetAccountId, oldTransaction.targetAccountId) : null
            const isPersonal = (t) => t === 'debt' || t === 'repayment'
            const leftPersonal = isPersonal(oldTransaction.type) && !isPersonal(type)
            if (type === 'transfer' && !targetAccount) throw refusal('Target account required for transfer')
            assertTwoAccounts(account, targetAccount)
            assertActive(...[account, targetAccount].filter((a) => a && !own[a.id]))
            const category = await resolveCategory(payload.categoryId, oldTransaction.categoryId)
            const party = leftPersonal ? null : await resolveParty(payload.partyId, oldTransaction.partyId)

            const internalPayload = {
                ...payload,
                accountId: account.id,
                targetAccountId: targetAccount ? targetAccount.id : null,
                categoryId: category ? category.id : null,
                partyId: party ? party.id : null,
                amount: payload.amount !== undefined ? payload.amount : oldTransaction.amount,
                type,
                debtType: leftPersonal ? null : payload.debtType !== undefined ? payload.debtType : oldTransaction.debtType
            }
            if (payload.amount !== undefined) internalPayload.amount = entryAmountOf(payload.amount, { allowZero: true })
            // Only when the edit touches it, so an old row with an odd value can still be renamed
            if (payload.type !== undefined || payload.debtType !== undefined) internalPayload.debtType = directionOf(type, internalPayload.debtType)

            // 3. Move only the difference between the old entry and the new one.
            // Undoing and redoing it is not safe: an investment balance stops at 0,
            // so the undo can be cut short and the redo would then create money.
            const before = entryEffects(oldTransaction)
            const after = entryEffects(internalPayload)

            // Only an edit that takes more out of the account than before is checked,
            // so renaming an old entry still works on an account that has since run low.
            // An old entry that already paid from an investment may be edited; a new payout from one may not.
            const alreadySpent = oldTransaction.accountId === account.id && spendsFromAccount(oldTransaction.type, oldTransaction.debtType)
            if (spendsFromAccount(internalPayload.type, internalPayload.debtType) && !alreadySpent) assertSpendable(account)
            const alreadyOut = oldTransaction.accountId === account.id && takesMoney(oldTransaction.type, oldTransaction.debtType) ? Number(oldTransaction.amount) : 0
            if (takesMoney(internalPayload.type, internalPayload.debtType) && Number(internalPayload.amount) > alreadyOut) {
                const current = await accountModel.findByIdInternal(account.id, userId, connection, true)
                assertCanPay({ ...current, balance: diff(Number(current.balance), before.accounts[account.id]) }, internalPayload.amount)
            }

            const rows = { ...own }
            for (const used of [account, targetAccount]) if (used) rows[used.id] = used

            // A closed account may keep its old entries renamed or re-dated, but not have its money changed
            for (const id of Object.keys({ ...before.accounts, ...after.accounts })) {
                const row = rows[id]
                if (row && Number(row.isActive) === 0 && diff(after.accounts[id], before.accounts[id])) throw refusal(`${row.name} is inactive. Turn it back on to change this amount.`)
            }

            // An edit by hand may not take any account lower than it can go (income lowered or moved, a transfer cut)
            if (userEdit) {
                for (const id of Object.keys({ ...before.accounts, ...after.accounts })) {
                    const delta = diff(after.accounts[id], before.accounts[id])
                    if (delta < 0) assertStaysAbove(await accountModel.findByIdInternal(Number(id), userId, connection, true), delta)
                }
            }

            const updatedAccounts = []
            const balances = {}
            const touched = [...new Set([...Object.keys(before.accounts), ...Object.keys(after.accounts)].map(Number))]
            const invested = {}
            for (const accountId of touched) {
                if (diff(after.accounts[accountId], before.accounts[accountId])) {
                    invested[accountId] = await investedAfter(accountId, userId, oldTransaction, internalPayload, connection)
                }
            }
            for (const accountId of touched) {
                const delta = diff(after.accounts[accountId], before.accounts[accountId])
                const snap = delta
                    ? await accountModel.updateBalanceInternal(accountId, userId, delta, connection)
                    : await accountModel.findByIdInternal(accountId, userId, connection, true)
                balances[accountId] = balanceOf(snap)
                const fixed = invested[accountId]
                if (fixed != null) await accountModel.updateInternal(accountId, userId, { investedAmount: fixed }, connection)
                updatedAccounts.push(toUpdatedAccount(rows[accountId], fixed != null ? { ...snap, investedAmount: fixed } : snap))
            }
            const balanceSnapshot = balances[internalPayload.accountId]
            const targetBalanceSnapshot = internalPayload.type === 'transfer' ? balances[internalPayload.targetAccountId] : null

            // The old party gives back its part and the new one takes it.
            const partyChange = {}
            if (oldTransaction.partyId) partyChange[oldTransaction.partyId] = -before.party
            if (internalPayload.partyId) partyChange[internalPayload.partyId] = diff(after.party + (partyChange[internalPayload.partyId] || 0))
            for (const [partyId, change] of Object.entries(partyChange)) {
                if (change) await partyModel.updateNetDebtInternal(Number(partyId), userId, change, connection)
            }

            // 5. Update Transaction
            await transactionModel.update(
                oldTransaction.publicId,
                userId,
                {
                    ...internalPayload,
                    balanceSnapshot,
                    targetBalanceSnapshot
                },
                connection
            )

            // 6. Update/Create/Delete Loan Record
            if (
                internalPayload.type === 'debt' &&
                internalPayload.partyId &&
                (internalPayload.debtType === 'LENT' || internalPayload.debtType === 'BORROWED')
            ) {
                const existingLoan = await loanModel.findByTransactionIdInternal(oldTransaction.id, userId, connection)
                if (existingLoan) {
                    await loanModel.updateInternal(
                        existingLoan.id,
                        userId,
                        {
                            partyId: internalPayload.partyId,
                            accountId: internalPayload.accountId,
                            amount: internalPayload.amount,
                            type: internalPayload.debtType,
                            date: internalPayload.date || existingLoan.date,
                            // 0% and an emptied due date are real answers, not "keep the old one"
                            interestRate: internalPayload.interestRate ?? existingLoan.interestRate,
                            dueDate: internalPayload.dueDate === undefined ? existingLoan.dueDate : internalPayload.dueDate || null
                        },
                        connection
                    )
                } else {
                    await loanModel.create(
                        {
                            userId,
                            partyId: internalPayload.partyId,
                            accountId: internalPayload.accountId,
                            transactionId: oldTransaction.id,
                            amount: internalPayload.amount,
                            type: internalPayload.debtType,
                            date: internalPayload.date || new Date(),
                            interestRate: internalPayload.interestRate || 0,
                            dueDate: internalPayload.dueDate || null,
                            status: 'PENDING'
                        },
                        connection
                    )
                }
            } else if (oldTransaction.type === 'debt') {
                // If it was a debt but no longer is, delete the loan record
                await loanModel.deleteByTransactionIdInternal(oldTransaction.id, userId, connection)
            }

            const updatedTx = await transactionModel.findById(oldTransaction.publicId, userId, connection)
            return { transaction: updatedTx, updatedAccounts }
        }
        return existingConnection ? await callback(existingConnection) : await inUserTransaction(userId, callback)
    },
    /** Zakat given: an expense on the chosen account and a note of it, both saved or neither. */
    recordZakatPayment: (userId, { accountId, paidOn, amount, recipient, note, forHijriYear }) =>
        inUserTransaction(userId, async (connection) => {
            const category =
                (await categoryModel.findByName(userId, 'Zakat', connection)) ||
                (await categoryModel.create({ userId, name: 'Zakat', type: 'EXPENSE', icon: 'HandHeart' }, connection))
            const { transaction } = await databaseService.createTransaction(
                {
                    userId,
                    accountId,
                    type: 'expense',
                    amount,
                    date: paidOn,
                    title: `Zakat${recipient ? ` - ${recipient}` : ''}`.slice(0, 100),
                    categoryId: category.publicId,
                    notes: note || null
                },
                connection
            )
            return zakatModel.addPayment(userId, { paidOn, amount, recipient, note, transactionId: transaction.id, forHijriYear }, connection)
        }),

    /** Takes a zakat payment back: the money goes back to the account. */
    removeZakatPayment: (userId, publicId) =>
        inUserTransaction(userId, async (connection) => {
            const payment = await zakatModel.findPaymentInternal(userId, publicId, connection)
            if (!payment) return false
            const transaction = await transactionModel.findByIdInternal(payment.transactionId, userId, connection)
            if (transaction) await removeTransaction(transaction, userId, connection)
            await zakatModel.deletePayment(userId, publicId, connection)
            return true
        }),

    /**
     * `existingConnection` joins a transaction the caller already holds (it has locked the user), because a second one would
     * wait on that lock for ever. `splitSpend` is the Bill Split event's own delete: the Transactions page guard steps aside.
     */
    deleteTransaction: async (id, userId, existingConnection = null, { splitSpend = false } = {}) => {
        const run = async (connection) => {
            const resolveTx = async (txId) => {
                if (typeof txId === 'number') return await transactionModel.findByIdInternal(txId, userId, connection)
                const tx = await transactionModel.findByPublicIdInternal(txId, userId, connection)
                return tx ? await transactionModel.findByIdInternal(tx.id, userId, connection) : null
            }

            const transaction = await resolveTx(id)
            if (!transaction) throw new Error('Transaction not found')

            if (!splitSpend) await assertNotSplitSpend(transaction, connection)
            return removeTransaction(transaction, userId, connection, { guardBalance: true })
        }
        return existingConnection ? run(existingConnection) : inUserTransaction(userId, run)
    },

    // Budget Methods
    createBudget: (budgetData, connection) => {
        return budgetModel.create(budgetData, connection)
    },
    findBudget: (filter, connection) => {
        return budgetModel.findOne(filter, connection)
    },
    updateBudget: (id, userId, updateData, connection) => {
        return budgetModel.update(id, userId, updateData, connection)
    },
    countBudgets: (filter) => {
        return budgetModel.count(filter)
    },
    getAllBudgets: (userId) => {
        return budgetModel.findAll(userId)
    },

    // Recurring Methods
    createRecurring: async (data, connection = pool) => {
        checkRuleAccounts(data)
        const rule = data.type === 'TRANSFER' ? data : { ...data, toAccountId: null }
        return recurringModel.create(await ruleIds(rule, data.userId, { spending: data.type === 'EXPENSE' }, connection), connection)
    },
    findRecurringById: (id, userId, connection = pool) => {
        return recurringModel.findById(id, userId, connection)
    },
    getRecurringsByUserId: (userId) => {
        return recurringModel.findAll(userId)
    },
    /** Null when the user has no such rule. */
    updateRecurring: async (id, userId, data, connection = pool) => {
        const rule = await recurringModel.findById(id, userId, connection)
        if (!rule) return null
        if (['type', 'accountId', 'toAccountId'].some((key) => data[key] !== undefined)) {
            const merged = { type: rule.type, accountId: rule.account?.publicId, toAccountId: rule.toAccount?.publicId, ...data }
            checkRuleAccounts(merged)
            // A rule that stops being a transfer keeps no target account
            if (merged.type !== 'TRANSFER') data = { ...data, toAccountId: null }
            // A rule posts new payouts every time, so unlike an old entry it gets no exemption
            if (merged.type === 'EXPENSE' && merged.accountId) {
                const account = await accountModel.findByPublicIdInternal(merged.accountId, userId, connection)
                if (account) assertSpendable(account)
            }
        }
        return recurringModel.update(id, userId, await ruleIds(data, userId, {}, connection), connection)
    },
    /**
     * Books the date a rule is due on, once, now. `dueDate` is the one the user saw, so a second
     * tap or a second device books nothing.
     */
    payRecurring: async (userId, publicId, dueDate) => {
        return await inUserTransaction(userId, async (connection) => {
            const [[task]] = await connection.query('SELECT * FROM recurring_transactions WHERE publicId = ? AND userId = ? FOR UPDATE', [publicId, userId])
            if (!task) throw Object.assign(new Error('Task not found'), { clientStatus: 404 })
            if (Number(task.status) !== 1) throw refusal('This payment is paused')
            if (dayjs(task.nextDueDate).format('YYYY-MM-DD') !== dueDate) throw refusal('This payment is already recorded')

            return { updatedAccounts: await postRecurring(task, new Date(), task.title, connection) }
        })
    },
    /**
     * Books an automatic rule's due date if it is still due on `today`, and says whether it did.
     * The row is locked and read again first, so two runs never book the same date.
     */
    postDueRecurring: (id, userId, today) =>
        inUserTransaction(userId, async (connection) => {
            const [[task]] = await connection.query('SELECT * FROM recurring_transactions WHERE id = ? AND userId = ? FOR UPDATE', [id, userId])
            if (!task || Number(task.status) !== 1 || task.entryType !== 'auto') return false
            if (dayjs(task.nextDueDate).format('YYYY-MM-DD') > today) return false
            // A rule stopped for months books only its newest dates; older ones are dropped, not booked in a flood
            const first = oldestKept(task.startDate || task.nextDueDate, task.frequency, today, MAX_CATCH_UP)
            let date = task.nextDueDate
            if (dayjs(first).isAfter(date, 'day')) {
                const skipped = countBetween(date, first, task.frequency)
                logger.info(`[Cron] Recurring ${task.id}: skipped ${skipped} dates beyond the newest ${MAX_CATCH_UP}`)
                date = first
            }
            // the rule moves on from the date it books, not from the old one it jumped over
            task.nextDueDate = date
            await postRecurring(task, date, `[Auto] ${task.title}`, connection)
            return true
        }),
    deleteRecurring: (id, userId) => {
        return recurringModel.delete(id, userId)
    },
    findDueRecurring: (date) => {
        return recurringModel.findDue(date)
    },
    getTransactionsByRecurringId: (recurringId, userId) => {
        return transactionModel.findByRecurringId(recurringId, userId)
    },

    // Party Methods
    createParty: (partyData) => {
        return partyModel.create(partyData)
    },
    getPartiesByUserId: (userId) => {
        return partyModel.findByUserId(userId)
    },
    findPartyById: (id, userId, connection) => {
        return partyModel.findById(id, userId, connection)
    },
    // The saved person as the app shows them (balance included), or null when there is no such person
    updateParty: async (id, userId, updateData) => {
        const data = { ...updateData }
        if (data.isNpa === false) {
            // Reopening: the closing day goes, and the name loses "(NPA)" when it still carries it and the plain name is free
            const current = await partyModel.findById(id, userId)
            if (current?.isNpa) {
                data.closedAt = null
                data.closedReason = null
                if (data.name === undefined || data.name === current.name) data.name = reopenedName(current.name, await partyModel.namesByUserId(userId))
            }
        }
        await partyModel.update(id, userId, data)
        return partyModel.findById(id, userId)
    },
    // Only a person with nothing owed either way can go: otherwise the money would drop out of net worth unseen
    deleteParty: (id, userId) =>
        inUserTransaction(userId, async (connection) => {
            const party = await partyModel.findForUpdate(id, userId, connection)
            if (!party) return null
            const owed = Math.round(Number(party.netDebt) * 100) / 100
            if (owed !== 0) return { error: 'HAS_BALANCE', owed }
            await partyModel.delete(id, userId, connection)
            return party
        }),

    /** The person and their statement for the days asked (all of it with none), or null when there is no such person. */
    partyStatement: async (userId, partyPublicId, { from = null, to = null } = {}) => {
        const party = await partyModel.findById(partyPublicId, userId)
        const inner = party && (await partyModel.findByPublicIdInternal(partyPublicId, userId))
        if (!party || !inner) return null
        const [entries, writeOffs] = await Promise.all([transactionModel.findPartyEntries(userId, inner.id), writeOffModel.findByParty(inner.id, userId)])
        const statement = buildStatement({
            netDebt: party.netDebt,
            entries: entries.map((e) => ({ day: e.day, at: e.createdAt, note: e.notes || e.title || (e.type === 'repayment' ? 'Repayment' : 'Debt'), move: entryEffects(e).party })),
            writeOffs: writeOffs.map((w) => ({ day: w.date, at: w.createdAt, note: `Settled without payment${w.reason ? `: ${w.reason}` : ''}`, move: Number(w.amount) })),
            from,
            to
        })
        return { party, statement }
    },

    /**
     * Closes a person whose balance will not be settled with money: they leave net worth and zakat
     * either way (NPA when they owe you, Closed when you owe them), keep their balance on record, and
     * get "(NPA)" / "(Closed)" in the name so the plain name is free for a new person.
     */
    closeParty: (userId, partyPublicId, { expected, date, reason }) =>
        inUserTransaction(userId, async (connection) => {
            const party = await partyModel.findForUpdate(partyPublicId, userId, connection)
            if (!party) return { error: 'NOT_FOUND' }
            if (Number(party.isNpa)) return { error: 'ALREADY_CLOSED' }
            const owed = Math.round(Number(party.netDebt) * 100) / 100
            if (owed === 0) return { error: 'NOTHING_OWED' }
            if (Math.round(Number(expected) * 100) !== Math.round(owed * 100)) return { error: 'CHANGED', owed }
            const name = closedName(party.name, owed > 0, await partyModel.namesByUserId(userId, connection))
            await partyModel.updateInternal(party.id, userId, { isNpa: 1, name, closedAt: date, closedReason: reason || null }, connection)
            return { name, owed }
        }),
    countParties: (userId) => {
        return partyModel.countByUserId(userId)
    },
    updatePartyNetDebt: (id, userId, amount) => {
        return partyModel.updateNetDebt(id, userId, amount)
    },

    /**
     * Closes what is owed either way to zero with no account moving. The balance the person saw
     * must still be the balance (`expected`), or nothing is closed.
     */
    writeOffParty: (userId, partyPublicId, { expected, date, reason }) =>
        inUserTransaction(userId, async (connection) => {
            const party = await partyModel.findForUpdate(partyPublicId, userId, connection)
            if (!party) return { error: 'NOT_FOUND' }
            const owed = Math.round(Number(party.netDebt) * 100) / 100
            if (owed === 0) return { error: 'NOTHING_OWED' }
            if (Math.round(Number(expected) * 100) !== Math.round(owed * 100)) return { error: 'CHANGED', owed }
            const amount = -owed
            await writeOffModel.create({ userId, partyId: party.id, amount, date, reason }, connection)
            await partyModel.updateNetDebtInternal(party.id, userId, amount, connection)
            return { party, amount }
        }),

    undoWriteOff: (userId, partyPublicId, writeOffPublicId) =>
        inUserTransaction(userId, async (connection) => {
            const party = await partyModel.findForUpdate(partyPublicId, userId, connection)
            if (!party) return null
            const writeOff = await writeOffModel.findForUpdate(writeOffPublicId, party.id, userId, connection)
            if (!writeOff) return null
            // Plain additions, so it is right even when entries came after the write-off
            await partyModel.updateNetDebtInternal(party.id, userId, -Number(writeOff.amount), connection)
            await writeOffModel.delete(writeOff.id, connection)
            return { party, amount: Number(writeOff.amount) }
        }),

    getWriteOffs: async (userId, partyPublicId) => {
        const party = await partyModel.findByPublicIdInternal(partyPublicId, userId)
        return party ? writeOffModel.findByParty(party.id, userId) : null
    },

    // Asset Methods
    createAsset: async (data) => {
        return await inUserTransaction(data.userId, async (connection) => {
            const { associatedAccountId, pricePerUnit, ...rest } = data
            const lot = lotShape({ ...rest, quantity: rest.quantity ?? 1 })
            needGrams(lot, rest.quantity !== undefined)
            const cost = lotCost({ quantity: lot.quantity, pricePerUnit, initialValue: rest.initialValue })

            let transactionId = null
            if (associatedAccountId) {
                const acc = typeof associatedAccountId === 'number'
                    ? await accountModel.findByIdInternal(associatedAccountId, data.userId, connection)
                    : await accountModel.findByPublicIdInternal(associatedAccountId, data.userId, connection)
                if (!acc) throw refusal('Account not found')

                // A gift or an inherited asset has no price, so there is nothing to take from the account
                const result = cost > 0 && await databaseService.createTransaction({
                    userId: data.userId,
                    accountId: acc.id,
                    type: 'expense',
                    amount: cost,
                    title: purchaseTitle(lot.name),
                    date: data.acquiredAt || new Date(),
                    notes: 'Automatically generated transaction for physical asset purchase'
                }, connection)
                transactionId = result ? result.transaction.id : null
            }

            const currentValue = await valuedLot({ ...lot, initialValue: cost, currentValue: lot.currentValue ?? cost }, data.userId, connection)
            return assetModel.create(pickAsset({ ...lot, initialValue: cost, currentValue, transactionId }), connection)
        })
    },
    findAssetById: (id, userId) => {
        return assetModel.findById(id, userId)
    },
    getAssetsByUserId: (userId) => {
        return assetModel.findAll(userId)
    },
    updateAsset: (id, userId, data) =>
        inUserTransaction(userId, async (connection) => {
            const ref = await assetModel.findByPublicIdInternal(id, userId, connection)
            const old = ref && (await assetModel.findByIdInternal(ref.id, userId, connection))
            if (!old) return false

            const { pricePerUnit, ...rest } = data
            // A purity belongs to one metal, so changing the type drops it unless a new one comes with it
            const switched = rest.type && rest.type !== old.type && rest.salePercent === undefined
            const quantity = rest.quantity ?? old.quantity
            const lot = lotShape({ ...old, ...rest, quantity, ...(switched ? { salePercent: null } : {}) })
            // Only an old row with no unit has no known weight
            needGrams(lot, Boolean(old.unit) || Number(old.quantity) !== 1 || (rest.quantity !== undefined && Number(rest.quantity) !== Number(old.quantity)))
            lot.initialValue = rest.initialValue !== undefined || pricePerUnit == null ? round2(rest.initialValue ?? old.initialValue) : lotCost({ quantity, pricePerUnit })
            // A lot priced by the day's rate cannot be given a worth by hand
            lot.currentValue = isRateLot(lot) ? await valuedLot(lot, userId, connection) : round2(rest.currentValue ?? old.currentValue)

            // The expense that paid for it follows the cost, date and name, on the same connection so both save or neither
            const changed =
                Number(lot.initialValue) !== Number(old.initialValue) ||
                (rest.name !== undefined && rest.name !== old.name) ||
                (rest.acquiredAt !== undefined && new Date(rest.acquiredAt).getTime() !== new Date(old.acquiredAt).getTime())
            if (old.transactionId && changed) {
                const purchase = await transactionModel.findByIdInternal(Number(old.transactionId), userId, connection)
                const from = purchase ? await accountModel.findByIdInternal(purchase.accountId, userId, connection, true) : null
                // From a deleted account the entry stays as it was, like when the asset is deleted
                if (purchase && from && Number(from.isDeleted) !== 1) {
                    await databaseService.updateTransaction(purchase.id, userId, { amount: lot.initialValue, date: lot.acquiredAt, title: purchaseTitle(lot.name) }, connection)
                }
            }

            await assetModel.update(id, userId, pickAsset({ ...lot, userId: undefined, transactionId: undefined }), connection)
            return true
        }),
    getAssetRates: (userId) => assetModel.findRates(userId),
    /** Saves today's pure-metal price and re-values every lot of that metal, so net worth and zakat follow. */
    setAssetRate: (userId, { type, ratePerUnit }) =>
        inUserTransaction(userId, async (connection) => {
            await assetModel.saveRate(userId, type, BASE_RATE[type], ratePerUnit, connection)
            const lots = await assetModel.repriceByRate(userId, type, ratePerUnit, connection)
            return { type, ratePerUnit, lots }
        }),
    deleteAsset: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const assetObj = await assetModel.findByPublicIdInternal(id, userId, connection)
            if (!assetObj) return false
            const asset = await assetModel.findByIdInternal(assetObj.id, userId, connection)
            if (!asset) return false
            
            // The purchase took money out of an account: give it back the way deleting that transaction does.
            // One that is already gone was reversed when it went, so then only the asset is left to remove.
            // If its account has since been deleted, that entry stays as it was and nothing goes back.
            if (asset.transactionId) {
                const purchase = await transactionModel.findByIdInternal(Number(asset.transactionId), userId, connection)
                const from = purchase ? await accountModel.findByIdInternal(purchase.accountId, userId, connection, true) : null
                if (purchase && !(from && Number(from.isDeleted) === 1)) await removeTransaction(purchase, userId, connection)
            }
            
            return assetModel.delete(id, userId, connection)
        })
    },
    countAssets: (userId) => {
        return assetModel.countByUserId(userId)
    },

    // Loan Methods
    getLoansByUserId: (userId) => {
        return loanModel.findAll(userId)
    },
    findLoanById: (id, userId, connection) => {
        return loanModel.findById(id, userId, connection)
    },
    countLoans: (userId) => {
        return loanModel.countAll(userId)
    },

    // Transaction Summary Methods
    getTotals: (userId) => {
        return transactionModel.getTotals(userId)
    },
    getPopulatedTransaction: async (id, userId) => {
        const filters = { pagination: { limit: 1, page: 1 } }
        const transactions = await transactionModel.findAll(userId, { ...filters, id })
        return transactions[0] || null
    },

    // Settings Methods
    getSettingsByUserId: (userId) => {
        return settingsModel.findByUserId(userId)
    },
    createSettings: (userId) => {
        return settingsModel.create(userId)
    },
    updateSettings: (userId, updateData) => {
        return settingsModel.update(userId, updateData)
    },

    // Formal Loan Methods
    /** `today` is the person's date: EMIs before it count as paid already when `pastPaid` is set. */
    createFormalLoan: async (userId, loanData, today) => {
        return await inUserTransaction(userId, async (connection) => {
            const { pastPaid, ...data } = loanData
            await assertNameFree(data.bankName, userId, connection)
            data.associatedAccountId = await loanAccountId(data.associatedAccountId, userId, connection)
            const { schedule, terms } = planLoan(data, pastPaid, today)

            const saved = await formalLoanModel.create({ ...data, ...terms, userId }, connection)
            await loanScheduleModel.bulkCreate(saved.id, userId, schedule, connection)
            return publicLoan(saved)
        })
    },

    getFormalLoans: (userId) => {
        return formalLoanModel.findAll(userId)
    },

    updateFormalLoan: async (id, userId, updateData, today) => {
        return await inUserTransaction(userId, async (connection) => {
            const loan = await formalLoanModel.findByPublicIdInternal(id, userId, connection)
            if (!loan) throw new Error('Loan not found')
            const { pastPaid, ...data } = updateData
            if (data.bankName !== loan.bankName) await assertNameFree(data.bankName, userId, connection, loan.id)
            data.associatedAccountId = await loanAccountId(data.associatedAccountId, userId, connection, loan.associatedAccountId)

            const same = (a, b) => Number(a) === Number(b)
            const termsChanged =
                !same(data.principal, loan.principal) ||
                !same(data.interestRate, loan.interestRate) ||
                !same(data.tenureMonths, loan.tenureMonths) ||
                data.startDate !== dayjs(loan.startDate).format('YYYY-MM-DD')

            // Saying past EMIs were paid fixes a loan added before that choice existed
            const [[{ backdated }]] = await connection.query('SELECT COUNT(*) AS backdated FROM loan_schedules WHERE loanId = ? AND status = \'PENDING\' AND dueDate < ?', [
                loan.id,
                today
            ])

            // EMIs marked paid when the loan was added stay as they are: saying it again later must not also mark an EMI that has since fallen due
            const [[{ alreadyPast }]] = pastPaid && Number(backdated) ? await connection.query('SELECT COUNT(*) AS alreadyPast FROM loan_schedules WHERE loanId = ? AND status = \'PAID\' AND transactionId IS NULL', [loan.id]) : [[{ alreadyPast: 0 }]]

            if (termsChanged || (pastPaid && Number(backdated) && !Number(alreadyPast))) {
                // Money already paid here, as EMIs or a prepayment, belongs to the plan it was paid against
                if (await paymentsRecorded(loan, userId, connection)) {
                    throw refusal('Payments of this loan are already recorded here, so its amount, rate, months and first EMI date stay as they are. Use Prepay, or delete the loan and add it again.')
                }
                const { schedule, terms } = planLoan(data, pastPaid, today)
                Object.assign(data, terms)
                await connection.query('DELETE FROM loan_schedules WHERE loanId = ? AND userId = ?', [loan.id, userId])
                await loanScheduleModel.bulkCreate(loan.id, userId, schedule, connection)
            }

            if (data.bankName !== loan.bankName) {
                // ponytail: a prepayment is known by its title, so the title follows the loan's name
                await connection.query('UPDATE transactions SET title = ? WHERE userId = ? AND type = \'repayment\' AND title = ? AND createdAt >= ?', [
                    `Prepayment - ${data.bankName}`,
                    userId,
                    `Prepayment - ${loan.bankName}`,
                    loan.createdAt
                ])
            }

            await formalLoanModel.updateInternal(loan.id, userId, data, connection)
            return publicLoan(await formalLoanModel.findById(loan.publicId, userId, connection))
        })
    },

    deleteFormalLoan: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const loan = await formalLoanModel.findByPublicIdInternal(id, userId, connection)
            if (!loan) throw new Error('Loan not found')

            await formalLoanModel.deleteInternal(loan.id, userId, connection)
            return true
        })
    },

    getFormalLoanDetails: async (id, userId) => {
        const loan = await formalLoanModel.findById(id, userId)
        if (!loan) return null
        const schedule = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
        return { loan: { ...publicLoan(loan), termsLocked: await paymentsRecorded(loan, userId, pool) }, schedule: schedule.map(publicInstallment) }
    },

    payFormalLoanEMI: async (userId, schedulePublicId, accountId) => {
        return await inUserTransaction(userId, async (connection) => {
            const [rows] = await connection.query('SELECT * FROM loan_schedules WHERE publicId = ? AND userId = ?', [schedulePublicId, userId])
            const installment = rows[0]
            if (!installment) throw new Error('Installment not found')
            if (installment.status === 'PAID') throw refusal('This EMI is already paid')
            // the schedule is paid from the top, so it never has a gap
            const [[ahead]] = await connection.query('SELECT COUNT(*) AS earlier FROM loan_schedules WHERE loanId = ? AND status = \'PENDING\' AND installmentNo < ?', [installment.loanId, installment.installmentNo])
            if (Number(ahead?.earlier)) throw refusal('Pay the earlier EMIs first: this is not the next one due.')

            const [loanRows] = await connection.query('SELECT publicId FROM formal_loans WHERE id = ?', [installment.loanId])
            if (!loanRows[0]) throw new Error('Loan not found')

            const loan = await formalLoanModel.findById(loanRows[0].publicId, userId, connection)
            if (!loan) throw new Error('Loan not found')

            const result = await databaseService.createTransaction(
                {
                    userId,
                    accountId,
                    type: 'repayment',
                    amount: installment.emiAmount,
                    title: `EMI Payment - ${loan.bankName} (Inst#${installment.installmentNo})`,
                    date: new Date(),
                    debtType: 'REPAY_OUT',
                    notes: `EMI Repayment for ${loan.bankName}`
                },
                connection
            )

            await loanScheduleModel.markAsPaidInternal(installment.id, userId, result.transaction.id, new Date(), connection)
            await formalLoanModel.updateBalanceInternal(loan.id, userId, installment.principalComponent, connection)

            // The last EMI closes the loan, even one left a few paise over by older rounding
            const [[{ pending }]] = await connection.query('SELECT COUNT(*) AS pending FROM loan_schedules WHERE loanId = ? AND status = \'PENDING\'', [loan.id])
            if (!Number(pending)) await formalLoanModel.updateInternal(loan.id, userId, { status: 'CLOSED', outstandingBalance: 0 }, connection)

            const [[paid]] = await connection.query('SELECT * FROM loan_schedules WHERE id = ?', [installment.id])
            return {
                loan: publicLoan(await formalLoanModel.findById(loan.publicId, userId, connection)),
                installment: publicInstallment(paid),
                updatedAccounts: result.updatedAccounts
            }
        })
    },

    prepayFormalLoan: async (userId, payload) => {
        return await inUserTransaction(userId, async (connection) => {
            const { loanId, amount, accountId, date = new Date() } = payload
            const loan = await formalLoanModel.findById(loanId, userId, connection)
            if (!loan) throw new Error('Loan not found')
            if (loan.status !== 'ACTIVE') throw refusal('This loan is already closed')
            if (amount > Number(loan.outstandingBalance)) throw refusal('Prepayment amount exceeds outstanding balance')

            const result = await databaseService.createTransaction(
                {
                    userId,
                    accountId,
                    type: 'repayment',
                    amount,
                    title: `Prepayment - ${loan.bankName}`,
                    date,
                    debtType: 'REPAY_OUT',
                    notes: `Bulk Principal Prepayment for ${loan.bankName}`
                },
                connection
            )

            await formalLoanModel.updateBalanceInternal(loan.id, userId, amount, connection)
            const updatedLoan = await formalLoanModel.findById(loan.publicId, userId, connection)

            // What is left is paid at the same EMI, so the loan ends sooner
            await loanScheduleModel.deleteFutureSchedulesInternal(loan.id, userId, 1, connection)
            if (updatedLoan.status === 'ACTIVE') {
                const schedules = await loanScheduleModel.findByLoanIdInternal(loan.id, userId, connection)
                await loanScheduleModel.bulkCreate(loan.id, userId, rescheduled(updatedLoan, Number(updatedLoan.outstandingBalance), schedules), connection)
            }

            return {
                loan: publicLoan(updatedLoan),
                updatedAccounts: result.updatedAccounts
            }
        })
    },

    simulateFormalLoanPrepayment: async (userId, loanId, extraAmount) => {
        const loan = await formalLoanModel.findById(loanId, userId)
        if (!loan) throw new Error('Loan not found')

        const currentOutstanding = Number(loan.outstandingBalance)
        const newOutstanding = Math.max(0, currentOutstanding - extraAmount)

        const schedules = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
        const pending = schedules.filter((s) => s.status === 'PENDING')
        const simulated = rescheduled(loan, newOutstanding, schedules)

        const currentInterest = pending.reduce((s, r) => s + Number(r.interestComponent), 0)
        const newInterest = simulated.reduce((s, r) => s + r.interestComponent, 0)

        return {
            currentOutstanding,
            newOutstanding,
            emisSaved: Math.max(0, pending.length - simulated.length),
            interestSaved: Math.max(0, Math.round((currentInterest - newInterest) * 100) / 100),
            newTenureMonths: simulated.length
        }
    },

    // Reporting Methods
    getNetWorthOverview: async (userId) => {
        const assets = await assetModel.findAll(userId)
        let physicalAssets = 0
        assets.forEach((a) => {
            physicalAssets += Number(a.currentValue) || 0
        })

        const accounts = await accountModel.findByUserId(userId)
        let liquidAssets = 0
        let investments = 0
        let creditCardDebt = 0
        let overdrawn = 0 // a bank, cash, wallet or investment account below zero

        accounts.forEach((acc) => {
            const bal = Number(acc.balance) || 0
            if (acc.type === 'CREDIT_CARD') {
                if (bal < 0) {
                    creditCardDebt += Math.abs(bal)
                } else if (bal > 0) {
                    liquidAssets += bal
                }
            } else if (acc.type === 'INVESTMENT') {
                if (bal > 0) investments += bal
                else if (bal < 0) overdrawn += Math.abs(bal)
            } else if (bal > 0) {
                // BANK, CASH, WALLET, BUSINESS, etc.
                liquidAssets += bal
            } else if (bal < 0) {
                overdrawn += Math.abs(bal)
            }
        })

        const totalAssets = physicalAssets + liquidAssets + investments

        const formalLoans = await formalLoanModel.findAll(userId)
        let formalLoansDebt = 0
        formalLoans.forEach((l) => {
            formalLoansDebt += Number(l.outstandingBalance) || 0
        })

        // Parties: netDebt > 0 = Given (receivables); netDebt < 0 = Taken (informalDebt).
        // Receivables are NOT mixed into totalAssets.
        const parties = await partyModel.findByUserId(userId)
        // A closed person (NPA: owes you, Closed: you owe them) is left out either way.
        const { informalDebt, receivables, npa, waived } = partyBuckets(parties)

        const totalLiabilities = formalLoansDebt + creditCardDebt + informalDebt + overdrawn
        const personalNet = receivables - informalDebt
        const netWorth = totalAssets + receivables - totalLiabilities

        return {
            totalAssets,
            liquidAssets,
            investments,
            physicalAssets,
            receivables,
            overdrawn,
            totalLiabilities,
            netWorth,
            breakdown: {
                formalLoans: formalLoansDebt,
                creditCardDebt,
                overdrawn,
                informalDebt,
                receivables,
                npa,
                waived,
                personalNet
            }
        }
    },
    /** Saves this month's net worth and its parts; saving again in the month replaces them. */
    recordNetWorthSnapshot: async (userId) => {
        const o = await databaseService.getNetWorthOverview(userId)
        const month = dayjs().startOf('month').format('YYYY-MM-DD')
        await netWorthSnapshotModel.upsert(userId, month, o.netWorth, {
            liquidAssets: o.liquidAssets,
            investments: o.investments,
            physicalAssets: o.physicalAssets,
            receivables: o.receivables,
            formalLoans: o.breakdown.formalLoans,
            creditCardDebt: o.breakdown.creditCardDebt,
            overdrawn: o.overdrawn,
            informalDebt: o.breakdown.informalDebt
        })
    },
    getNetWorthHistory: async (userId) => {
        const overview = await databaseService.getNetWorthOverview(userId)
        const thisMonth = dayjs().startOf('month').format('YYYY-MM-DD')
        const saved = await netWorthSnapshotModel.findByUser(userId, 24)
        // This month's saved figure is replaced by today's live one, so a month never shows twice
        const past = saved.filter((s) => s.month !== thisMonth).map((s) => ({ date: s.month, netWorth: s.netWorth }))
        return [...past, { date: new Date().toISOString(), netWorth: overview.netWorth }]
    },
    getReportSummary: (userId, startDate, endDate, filters = {}) => {
        return transactionModel.getReportSummary(userId, startDate, endDate, filters)
    },
    getReportByCategory: (userId, startDate, endDate, type) => {
        return transactionModel.getReportByCategory(userId, startDate, endDate, type)
    },
    getReportTrend: (userId, startDate, endDate, groupBy, shiftMinutes) => {
        return transactionModel.getReportTrend(userId, startDate, endDate, groupBy, shiftMinutes)
    },
    getUpcomingTransactions: (userId, today) => {
        return upcomingModel.findDue(userId, today)
    },
    hardResetUser: async (userId) => {
        return await runInTransaction(async (connection) => {
            await connection.query('DELETE FROM loan_schedules WHERE userId = ?', [userId])
            await connection.query('DELETE FROM formal_loans WHERE userId = ?', [userId])
            await connection.query('DELETE FROM recurring_transactions WHERE userId = ?', [userId])
            await connection.query('DELETE FROM assets WHERE userId = ?', [userId])
            await connection.query('DELETE FROM asset_rates WHERE userId = ?', [userId])
            await connection.query('DELETE FROM budget_periods WHERE userId = ?', [userId])
            await connection.query('DELETE FROM budgets WHERE userId = ?', [userId])
            await connection.query('DELETE FROM loans WHERE userId = ?', [userId])
            await connection.query('DELETE FROM zakat_payments WHERE userId = ?', [userId])
            await connection.query('DELETE FROM transactions WHERE userId = ?', [userId])
            await connection.query('DELETE FROM zakat_settings WHERE userId = ?', [userId])
            await connection.query('DELETE FROM net_worth_snapshots WHERE userId = ?', [userId])
            await connection.query('DELETE FROM parties WHERE userId = ?', [userId])
            await connection.query('DELETE FROM accounts WHERE userId = ?', [userId])
            await connection.query('DELETE FROM categories WHERE userId = ?', [userId])
            await connection.query('UPDATE users SET onboardingDone = 0, setBasicDetails = 0 WHERE id = ?', [userId])
            return true
        })
    },
    deleteUserAccount: async (userId) => {
        const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId])
        return result.affectedRows > 0
    },
    exportUserData: async (userId) => {
        return await executeQuery(async (connection) => {
            const [users] = await connection.query('SELECT * FROM users WHERE id = ?', [userId])
            const [categories] = await connection.query('SELECT * FROM categories WHERE userId = ?', [userId])
            const [accounts] = await connection.query('SELECT * FROM accounts WHERE userId = ?', [userId])
            const [parties] = await connection.query('SELECT * FROM parties WHERE userId = ?', [userId])
            const [party_write_offs] = await connection.query('SELECT * FROM party_write_offs WHERE userId = ?', [userId])
            const [transactions] = await connection.query('SELECT * FROM transactions WHERE userId = ?', [userId])
            const [loans] = await connection.query('SELECT * FROM loans WHERE userId = ?', [userId])
            const [budgets] = await connection.query('SELECT * FROM budgets WHERE userId = ?', [userId])
            const [budget_periods] = await connection.query('SELECT * FROM budget_periods WHERE userId = ?', [userId])
            const [assets] = await connection.query('SELECT * FROM assets WHERE userId = ?', [userId])
            const [asset_rates] = await connection.query('SELECT * FROM asset_rates WHERE userId = ?', [userId])
            const [recurring_transactions] = await connection.query('SELECT * FROM recurring_transactions WHERE userId = ?', [userId])
            const [formal_loans] = await connection.query('SELECT * FROM formal_loans WHERE userId = ?', [userId])
            const [loan_schedules] = await connection.query('SELECT * FROM loan_schedules WHERE userId = ?', [userId])
            
            // Named fields only: the row also holds the password hash and live login and reset tokens
            if (users.length > 0) {
                users[0] = Object.fromEntries(EXPORTED_USER_FIELDS.map((field) => [field, users[0][field]]))
            }

            return {
                users,
                categories,
                accounts,
                parties,
                party_write_offs,
                transactions,
                loans,
                budgets,
                budget_periods,
                assets,
                asset_rates,
                recurring_transactions,
                formal_loans,
                loan_schedules
            }
        })
    },
    logExport: async (userId, source, format) => {
        return await executeQuery(async (connection) => {
            await connection.query('INSERT INTO data_exports (userId, source, format) VALUES (?, ?, ?)', [userId, source, format])
            return true
        })
    }
}

export default databaseService
