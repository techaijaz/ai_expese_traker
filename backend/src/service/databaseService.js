import pool from '../config/database.js'
import config from '../config/config.js'
import userModel from '../model/userModel.js'
import accountModel from '../model/accountModel.js'
import categoryModel from '../model/categoryModel.js'
import transactionModel from '../model/transactionModel.js'
import partyModel from '../model/partyModel.js'
import loanModel from '../model/loanModel.js'
import budgetModel from '../model/budgetModel.js'
import budgetService from './budgetService.js'
import recurringModel from '../model/recurringModel.js'
import upcomingModel from '../model/upcomingModel.js'
import assetModel from '../model/assetModel.js'
import settingsModel from '../model/settingsModel.js'
import formalLoanModel from '../model/formalLoanModel.js'
import loanScheduleModel from '../model/loanScheduleModel.js'
import loanUtils from '../util/loanUtils.js'
import nextOccurrence from '../util/nextOccurrence.js'
import dayjs from 'dayjs'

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
const entryEffects = ({ type, debtType, amount, accountId, targetAccountId }) => {
    const value = Number(amount)
    const out = { accounts: {}, party: 0 }
    if (type === 'expense') out.accounts[accountId] = -value
    else if (type === 'income') out.accounts[accountId] = value
    else if (type === 'transfer') {
        out.accounts[accountId] = -value
        out.accounts[targetAccountId] = value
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

/** Inactive accounts take no new entries. */
const assertActive = (...accounts) => {
    const off = accounts.find((a) => a && Number(a.isActive) === 0)
    if (off) throw refusal(`${off.name} is inactive`)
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

const databaseService = {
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
    deleteRefreshToken: (token) => {
        return userModel.clearRefreshToken(token)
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
    findAccountById: (id, userId) => {
        return accountModel.findById(id, userId)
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
                    icon: '🏁'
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
            if (preferences) {
                await settingsModel.update(userId, preferences, connection)
            }

            // 4. Finalize User Flags
            const userUpdates = {
                onboardingDone: 1,
                setBasicDetails: 1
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
            const { userId, type, amount, debtType } = payload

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
            assertActive(account, targetAccount)

            let category = await resolveCategory(payload.categoryId)
            let party = await resolveParty(payload.partyId)

            const internalPayload = {
                ...payload,
                accountId: account.id,
                targetAccountId: targetAccount ? targetAccount.id : null,
                categoryId: category ? category.id : null,
                partyId: party ? party.id : null
            }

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

            // 5. Update Budget Progress if category is present
            if (transaction.categoryId) {
                await budgetService.updateBudgetProgress(userId, transaction.categoryId, transaction.date, connection)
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
    updateTransaction: async (id, userId, payload) => {
        return await inUserTransaction(userId, async (connection) => {
            // 1. Fetch Old Transaction (Internal)
            const resolveTx = async (txId) => {
                if (typeof txId === 'number') return await transactionModel.findByIdInternal(txId, userId, connection)
                const tx = await transactionModel.findByPublicIdInternal(txId, userId, connection)
                return tx ? await transactionModel.findByIdInternal(tx.id, userId, connection) : null
            }

            const oldTransaction = await resolveTx(id)
            if (!oldTransaction) throw new Error('Transaction not found')

            // 2. Resolve public IDs to internal IDs for the payload
            // 2. Resolve IDs (Handle both internal integers and public UUIDs)
            // Fall back to oldTransaction values for missing payload fields
            // The entry's own accounts stay usable even if deleted or inactive since.
            const own = {}
            for (const oldId of [oldTransaction.accountId, oldTransaction.targetAccountId]) {
                const found = oldId ? await accountModel.findByIdInternal(oldId, userId, connection, true) : null
                if (found) own[oldId] = found
            }
            const resolveAccount = async (val, oldId) => {
                if (val === undefined) return own[oldId] || null
                if (!val) return null
                const kept = Object.values(own).find((a) => a.id === val || a.publicId === val)
                if (kept) return kept
                return typeof val === 'number'
                    ? await accountModel.findByIdInternal(val, userId, connection)
                    : await accountModel.findByPublicIdInternal(val, userId, connection)
            }

            const resolveCategory = async (val, oldId) => {
                if (val === undefined) return oldId ? await categoryModel.findByIdInternal(oldId, userId, connection) : null
                if (!val) return null
                return typeof val === 'number'
                    ? await categoryModel.findByIdInternal(val, userId, connection)
                    : await categoryModel.findByPublicIdInternal(val, userId, connection)
            }

            const resolveParty = async (val, oldId) => {
                if (val === undefined) return oldId ? await partyModel.findByIdInternal(oldId, userId, connection) : null
                if (!val) return null
                return typeof val === 'number'
                    ? await partyModel.findByIdInternal(val, userId, connection)
                    : await partyModel.findByPublicIdInternal(val, userId, connection)
            }

            const account = await resolveAccount(payload.accountId, oldTransaction.accountId)
            if (!account) throw new Error('Account not found')

            const type = payload.type !== undefined ? payload.type : oldTransaction.type
            // Only a transfer has a second account, and only a loan or repayment has a person
            const targetAccount = type === 'transfer' ? await resolveAccount(payload.targetAccountId, oldTransaction.targetAccountId) : null
            const isPersonal = (t) => t === 'debt' || t === 'repayment'
            const leftPersonal = isPersonal(oldTransaction.type) && !isPersonal(type)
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

            if (internalPayload.type === 'transfer' && !internalPayload.targetAccountId) {
                throw new Error('Target account required for transfer')
            }

            // 3. Move only the difference between the old entry and the new one.
            // Undoing and redoing it is not safe: an investment balance stops at 0,
            // so the undo can be cut short and the redo would then create money.
            const before = entryEffects(oldTransaction)
            const after = entryEffects(internalPayload)

            // Only an edit that takes more out of the account than before is checked,
            // so renaming an old entry still works on an account that has since run low.
            const alreadyOut = oldTransaction.accountId === account.id && takesMoney(oldTransaction.type, oldTransaction.debtType) ? Number(oldTransaction.amount) : 0
            if (takesMoney(internalPayload.type, internalPayload.debtType) && Number(internalPayload.amount) > alreadyOut) {
                const current = await accountModel.findByIdInternal(account.id, userId, connection, true)
                assertCanPay({ ...current, balance: diff(Number(current.balance), before.accounts[account.id]) }, internalPayload.amount)
            }

            const rows = { ...own }
            for (const used of [account, targetAccount]) if (used) rows[used.id] = used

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
                            interestRate: internalPayload.interestRate || existingLoan.interestRate,
                            dueDate: internalPayload.dueDate || existingLoan.dueDate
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

            // 7. Update Budget Progress if category is present or was present
            if (internalPayload.categoryId) {
                await budgetService.updateBudgetProgress(userId, internalPayload.categoryId, internalPayload.date, connection)
            }
            if (oldTransaction.categoryId && oldTransaction.categoryId !== internalPayload.categoryId) {
                await budgetService.updateBudgetProgress(userId, oldTransaction.categoryId, oldTransaction.date, connection)
            }

            const updatedTx = await transactionModel.findById(oldTransaction.publicId, userId, connection)
            return { transaction: updatedTx, updatedAccounts }
        })
    },
    deleteTransaction: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const resolveTx = async (txId) => {
                if (typeof txId === 'number') return await transactionModel.findByIdInternal(txId, userId, connection)
                const tx = await transactionModel.findByPublicIdInternal(txId, userId, connection)
                return tx ? await transactionModel.findByIdInternal(tx.id, userId, connection) : null
            }

            const transaction = await resolveTx(id)
            if (!transaction) throw new Error('Transaction not found')

            const emi = await loanScheduleModel.findByTransactionIdInternal(transaction.id, userId, connection)

            // A prepayment redraws the whole schedule, so there is nothing to simply put back
            if (!emi && (await formalLoanModel.isPrepayment(transaction, userId, connection))) {
                throw Object.assign(new Error('This is a loan prepayment, so it cannot be deleted. The loan would still count it as paid.'), { clientStatus: 409 })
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

            // 6. Update Budget Progress
            if (transaction.categoryId) {
                await budgetService.updateBudgetProgress(userId, transaction.categoryId, transaction.date, connection)
            }

            return { success: true, ...(emi && { reopenedEmi: emi.installmentNo }) }
        })
    },

    // Budget Methods
    createBudget: (budgetData) => {
        return budgetModel.create(budgetData)
    },
    findBudget: (filter) => {
        return budgetModel.findOne(filter)
    },
    updateBudget: (id, userId, updateData) => {
        return budgetModel.update(id, userId, updateData)
    },
    countBudgets: (filter) => {
        return budgetModel.count(filter)
    },
    getAllBudgets: (userId) => {
        return budgetModel.findAll(userId)
    },

    // Recurring Methods
    createRecurring: async (data) => {
        const payload = { ...data }
        
        if (payload.accountId) {
            const acc = typeof payload.accountId === 'number' 
                ? await accountModel.findByIdInternal(payload.accountId, payload.userId) 
                : await accountModel.findByPublicIdInternal(payload.accountId, payload.userId)
            if (acc) payload.accountId = acc.id
        }
        
        if (payload.categoryId) {
            const cat = typeof payload.categoryId === 'number'
                ? await categoryModel.findByIdInternal(payload.categoryId, payload.userId)
                : await categoryModel.findByPublicIdInternal(payload.categoryId, payload.userId)
            if (cat) payload.categoryId = cat.id
        }
        
        if (payload.toAccountId) {
            const toAcc = typeof payload.toAccountId === 'number'
                ? await accountModel.findByIdInternal(payload.toAccountId, payload.userId)
                : await accountModel.findByPublicIdInternal(payload.toAccountId, payload.userId)
            if (toAcc) payload.toAccountId = toAcc.id
        }

        return recurringModel.create(payload)
    },
    findRecurringById: (id, userId) => {
        return recurringModel.findById(id, userId)
    },
    getRecurringsByUserId: (userId) => {
        return recurringModel.findAll(userId)
    },
    updateRecurring: async (id, userId, data) => {
        const payload = { ...data }
        
        if (payload.accountId !== undefined && payload.accountId !== null) {
            const acc = typeof payload.accountId === 'number'
                ? await accountModel.findByIdInternal(payload.accountId, userId)
                : await accountModel.findByPublicIdInternal(payload.accountId, userId)
            if (acc) payload.accountId = acc.id
        }

        if (payload.categoryId !== undefined && payload.categoryId !== null) {
            const cat = typeof payload.categoryId === 'number'
                ? await categoryModel.findByIdInternal(payload.categoryId, userId)
                : await categoryModel.findByPublicIdInternal(payload.categoryId, userId)
            if (cat) payload.categoryId = cat.id
        }
        
        if (payload.toAccountId !== undefined && payload.toAccountId !== null) {
            const toAcc = typeof payload.toAccountId === 'number'
                ? await accountModel.findByIdInternal(payload.toAccountId, userId)
                : await accountModel.findByPublicIdInternal(payload.toAccountId, userId)
            if (toAcc) payload.toAccountId = toAcc.id
        }

        return recurringModel.update(id, userId, payload)
    },
    /** Books a due bill the user says they have paid, once. `dueDate` is the one they saw. */
    payRecurring: async (userId, publicId, dueDate) => {
        return await inUserTransaction(userId, async (connection) => {
            const [[task]] = await connection.query('SELECT * FROM recurring_transactions WHERE publicId = ? AND userId = ? FOR UPDATE', [publicId, userId])
            if (!task) throw Object.assign(new Error('Task not found'), { clientStatus: 404 })
            if (Number(task.status) !== 1 || task.type !== 'EXPENSE') throw refusal('This payment is paused or is not an expense')
            if (dayjs(task.nextDueDate).format('YYYY-MM-DD') !== dueDate) throw refusal('This payment is already recorded')

            const { updatedAccounts } = await databaseService.createTransaction(
                {
                    userId,
                    date: new Date(),
                    amount: task.amount,
                    categoryId: task.categoryId,
                    accountId: task.accountId,
                    title: task.title,
                    type: 'expense',
                    recurringId: task.id
                },
                connection
            )
            await recurringModel.updateInternal(task.id, userId, { lastProcessedAt: new Date(), nextDueDate: nextOccurrence(task.nextDueDate, task.frequency) }, connection)

            return { updatedAccounts }
        })
    },
    updateRecurringInternal: (id, userId, data) => {
        return recurringModel.updateInternal(id, userId, data)
    },
    deleteRecurring: (id, userId) => {
        return recurringModel.delete(id, userId)
    },
    countRecurrings: (userId) => {
        return recurringModel.countByUserId(userId)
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
    findPartyById: (id, userId) => {
        return partyModel.findById(id, userId)
    },
    updateParty: (id, userId, updateData) => {
        return partyModel.update(id, userId, updateData)
    },
    deleteParty: (id, userId) => {
        return partyModel.delete(id, userId)
    },
    countParties: (userId) => {
        return partyModel.countByUserId(userId)
    },
    updatePartyNetDebt: (id, userId, amount) => {
        return partyModel.updateNetDebt(id, userId, amount)
    },

    // Asset Methods
    createAsset: async (data) => {
        return await inUserTransaction(data.userId, async (connection) => {
            let transactionId = null;
            if (data.associatedAccountId) {
                const acc = typeof data.associatedAccountId === 'number'
                    ? await accountModel.findByIdInternal(data.associatedAccountId, data.userId, connection)
                    : await accountModel.findByPublicIdInternal(data.associatedAccountId, data.userId, connection)
                
                if (acc) {
                    const result = await databaseService.createTransaction({
                        userId: data.userId,
                        accountId: acc.id,
                        type: 'expense',
                        amount: data.initialValue,
                        title: 'Asset Purchase: ' + data.name,
                        date: data.acquiredAt || new Date(),
                        notes: 'Automatically generated transaction for physical asset purchase'
                    }, connection)
                    transactionId = result.transaction.id
                } else {
                    throw new Error('Associated account not found')
                }
            }

            const assetData = { ...data, transactionId };
            delete assetData.associatedAccountId; // Not a column in assets
            
            return assetModel.create(assetData, connection)
        })
    },
    findAssetById: (id, userId) => {
        return assetModel.findById(id, userId)
    },
    getAssetsByUserId: (userId) => {
        return assetModel.findAll(userId)
    },
    updateAsset: (id, userId, data) => {
        return assetModel.update(id, userId, data)
    },
    deleteAsset: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const assetObj = await assetModel.findByPublicIdInternal(id, userId, connection)
            if (!assetObj) return false
            const asset = await assetModel.findByIdInternal(assetObj.id, userId, connection)
            if (!asset) return false
            
            if (asset.transactionId) {
                await transactionModel.deleteInternal(asset.transactionId, userId, connection)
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
    findLoanById: (id, userId) => {
        return loanModel.findById(id, userId)
    },
    countLoans: (userId) => {
        return loanModel.countAll(userId)
    },
    settleLoan: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const loan = await loanModel.findByIdInternal(id, userId, connection)
            if (!loan) throw new Error('Loan not found')
            if (loan.status === 'PAID') throw new Error('Loan is already settled')

            // Create Repayment Transaction
            // If BORROWED originally (money in), settlement is an EXPENSE (money out) -> REPAYMENT_OUT
            // If LENT originally (money out), settlement is an INCOME (money in) -> REPAYMENT_IN
            const debtType = loan.type === 'BORROWED' ? 'REPAYMENT_OUT' : 'REPAYMENT_IN'

            const transactionPayload = {
                userId,
                amount: loan.amount,
                accountId: loan.accountId,
                partyId: loan.partyId,
                title: `Settled: ${loan.type === 'LENT' ? 'Repayment Received' : 'Repayment Paid'}`,
                type: 'repayment',
                debtType,
                date: new Date(),
                loanId: loan.id
            }

            const result = await databaseService.createTransaction(transactionPayload, connection)

            // Mark Loan as PAID
            await loanModel.updateInternal(id, userId, { status: 'PAID' }, connection)

            return {
                loan: await loanModel.findById(id, userId, connection),
                transaction: result.transaction,
                updatedAccounts: result.updatedAccounts
            }
        })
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
    createFormalLoan: async (userId, loanData) => {
        return await inUserTransaction(userId, async (connection) => {
            const { principal, interestRate, tenureMonths, startDate, associatedAccountId } = loanData

            let internalAccountId = null;
            if (associatedAccountId) {
                const acc = typeof associatedAccountId === 'number'
                    ? await accountModel.findByIdInternal(associatedAccountId, userId, connection)
                    : await accountModel.findByPublicIdInternal(associatedAccountId, userId, connection)
                if (acc) {
                    internalAccountId = acc.id
                } else {
                    throw new Error('Associated account not found')
                }
            }

            const emiAmount = loanUtils.calculateEMI(principal, interestRate, tenureMonths)
            const schedule = loanUtils.generateAmortizationSchedule(principal, interestRate, tenureMonths, new Date(startDate))

            const totalRepayment = emiAmount * tenureMonths
            const totalInterest = totalRepayment - principal

            const savedLoan = await formalLoanModel.create(
                {
                    ...loanData,
                    associatedAccountId: internalAccountId,
                    userId,
                    emiAmount,
                    totalRepayment,
                    totalInterest,
                    outstandingBalance: principal
                },
                connection
            )

            await loanScheduleModel.bulkCreate(savedLoan.id, userId, schedule, connection)
            return savedLoan
        })
    },

    getFormalLoans: (userId) => {
        return formalLoanModel.findAll(userId)
    },

    updateFormalLoan: async (id, userId, updateData) => {
        return await inUserTransaction(userId, async (connection) => {
            const loan = await formalLoanModel.findByPublicIdInternal(id, userId, connection)
            if (!loan) throw new Error('Loan not found')

            if (updateData.associatedAccountId) {
                const acc = typeof updateData.associatedAccountId === 'number'
                    ? await accountModel.findByIdInternal(updateData.associatedAccountId, userId, connection)
                    : await accountModel.findByPublicIdInternal(updateData.associatedAccountId, userId, connection)
                if (acc) {
                    updateData.associatedAccountId = acc.id
                } else {
                    throw new Error('Associated account not found')
                }
            } else if (updateData.associatedAccountId === null) {
                updateData.associatedAccountId = null;
            }

            // If key terms are updated, we might need to regenerate schedules
            // For simplicity, if principal, interestRate, tenureMonths or startDate changed,
            // we will regenerate the schedule if no EMI is paid, or just recalculate future
            let needsScheduleUpdate = false;
            if (updateData.principal && updateData.principal !== loan.principal) needsScheduleUpdate = true;
            if (updateData.interestRate && updateData.interestRate !== loan.interestRate) needsScheduleUpdate = true;
            if (updateData.tenureMonths && updateData.tenureMonths !== loan.tenureMonths) needsScheduleUpdate = true;
            if (updateData.startDate && updateData.startDate !== loan.startDate) needsScheduleUpdate = true;

            let emiAmount = loan.emiAmount;
            let totalRepayment = loan.totalRepayment;
            let totalInterest = loan.totalInterest;
            let outstandingBalance = loan.outstandingBalance;

            if (needsScheduleUpdate) {
                const schedules = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
                const paidCount = schedules.filter(s => s.status === 'PAID').length
                
                if (paidCount > 0) {
                    throw new Error('Cannot modify core loan terms after payments have been made. Use Prepayment instead.')
                }

                // Recalculate
                const p = updateData.principal || loan.principal;
                const r = updateData.interestRate !== undefined ? updateData.interestRate : loan.interestRate;
                const t = updateData.tenureMonths || loan.tenureMonths;
                const sDate = updateData.startDate || loan.startDate;

                emiAmount = loanUtils.calculateEMI(p, r, t);
                const schedule = loanUtils.generateAmortizationSchedule(p, r, t, new Date(sDate));
                totalRepayment = emiAmount * t;
                totalInterest = totalRepayment - p;
                outstandingBalance = p;

                updateData.emiAmount = emiAmount;
                updateData.totalRepayment = totalRepayment;
                updateData.totalInterest = totalInterest;
                updateData.outstandingBalance = outstandingBalance;

                // Delete old schedules and create new
                await connection.query('DELETE FROM loan_schedules WHERE loanId = ? AND userId = ?', [loan.id, userId])
                await loanScheduleModel.bulkCreate(loan.id, userId, schedule, connection)
            }

            await formalLoanModel.updateInternal(loan.id, userId, updateData, connection)
            return await formalLoanModel.findById(loan.publicId, userId, connection)
        })
    },

    deleteFormalLoan: async (id, userId) => {
        return await inUserTransaction(userId, async (connection) => {
            const loan = await formalLoanModel.findByPublicIdInternal(id, userId, connection)
            if (!loan) throw new Error('Loan not found')

            await formalLoanModel.deleteInternal(loan.id, userId, connection)
            // Soft delete schedules or just leave them since loan is soft-deleted
            return true
        })
    },


    getFormalLoanDetails: async (id, userId) => {
        const loan = await formalLoanModel.findById(id, userId)
        if (!loan) return null
        const schedule = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
        return { loan, schedule }
    },

    payFormalLoanEMI: async (userId, schedulePublicId, accountId) => {
        return await inUserTransaction(userId, async (connection) => {
            const [rows] = await connection.query('SELECT * FROM loan_schedules WHERE publicId = ? AND userId = ?', [schedulePublicId, userId])
            const installment = rows[0]
            if (!installment) throw new Error('Installment not found')
            if (installment.status === 'PAID') throw new Error('EMI already paid')

            const [loanRows] = await connection.query('SELECT publicId FROM formal_loans WHERE id = ?', [installment.loanId])
            if (!loanRows[0]) throw new Error('Loan not found')
            
            const loan = await formalLoanModel.findById(loanRows[0].publicId, userId, connection)
            if (!loan) throw new Error('Loan not found')

            // Create Transaction Entry
            const result = await databaseService.createTransaction(
                {
                    userId,
                    accountId: accountId || loan.associatedAccountId,
                    type: 'repayment',
                    amount: installment.emiAmount,
                    title: `EMI Payment - ${loan.bankName} (Inst#${installment.installmentNo})`,
                    date: new Date(),
                    debtType: 'REPAY_OUT',
                    notes: `EMI Repayment for ${loan.bankName}`
                },
                connection
            )

            // Update Installment
            await loanScheduleModel.markAsPaidInternal(installment.id, userId, result.transaction.id, new Date(), connection)

            // Update Loan Outstanding Balance
            await formalLoanModel.updateBalanceInternal(loan.id, userId, installment.principalComponent, connection)

            return {
                loan: await formalLoanModel.findById(loan.publicId, userId, connection),
                installment: (await connection.query('SELECT * FROM loan_schedules WHERE id = ?', [installment.id]))[0][0],
                updatedAccounts: result.updatedAccounts
            }
        })
    },

    prepayFormalLoan: async (userId, payload) => {
        return await inUserTransaction(userId, async (connection) => {
            const { loanId, amount, accountId, date = new Date() } = payload
            const loan = await formalLoanModel.findById(loanId, userId, connection)
            if (!loan) throw new Error('Loan not found')
            if (amount > loan.outstandingBalance) throw new Error('Prepayment amount exceeds outstanding balance')

            // 1. Create Ledger Transaction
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

            // 2. Update Loan Balance
            await formalLoanModel.updateBalanceInternal(loan.id, userId, amount, connection)

            const updatedLoan = await formalLoanModel.findById(loan.publicId, userId, connection)

            // 3. Recalculate Schedule if loan still active
            if (updatedLoan.status === 'ACTIVE') {
                // Remove all pending installments
                await loanScheduleModel.deleteFutureSchedulesInternal(loan.id, userId, 1, connection) // Simplified logic: delete all PENDING

                // Generate new schedule
                const schedules = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
                const lastPaid = schedules.filter((s) => s.status === 'PAID').sort((a, b) => b.installmentNo - a.installmentNo)[0]

                const nextInstNo = (lastPaid?.installmentNo || 0) + 1
                const nextDueDate = new Date(lastPaid?.dueDate || loan.startDate)
                nextDueDate.setMonth(nextDueDate.getMonth() + 1)

                const newSchedule = loanUtils.recalculateScheduleAfterPrepayment(
                    updatedLoan.outstandingBalance,
                    updatedLoan.interestRate,
                    updatedLoan.emiAmount,
                    nextDueDate,
                    nextInstNo
                )

                await loanScheduleModel.bulkCreate(loan.id, userId, newSchedule, connection)
            } else {
                // If closed, just remove all pending
                await loanScheduleModel.deleteFutureSchedulesInternal(loan.id, userId, 1, connection)
            }

            return {
                loan: updatedLoan,
                updatedAccounts: result.updatedAccounts
            }
        })
    },

    simulateFormalLoanPrepayment: async (userId, loanId, extraAmount) => {
        const loan = await formalLoanModel.findById(loanId, userId)
        if (!loan) throw new Error('Loan not found')

        const currentOutstanding = loan.outstandingBalance
        const newOutstanding = Math.max(0, currentOutstanding - extraAmount)

        const schedules = await loanScheduleModel.findByLoanIdInternal(loan.id, userId)
        const currentPendingRecords = schedules.filter((s) => s.status === 'PENDING')
        const currentPendingCount = currentPendingRecords.length

        const lastPaid = schedules.filter((s) => s.status === 'PAID').sort((a, b) => b.installmentNo - a.installmentNo)[0]
        const nextInstNo = (lastPaid?.installmentNo || 0) + 1
        const nextDueDate = new Date(lastPaid?.dueDate || loan.startDate)
        nextDueDate.setMonth(nextDueDate.getMonth() + 1)

        const simulatedSchedule = loanUtils.recalculateScheduleAfterPrepayment(
            newOutstanding,
            loan.interestRate,
            loan.emiAmount,
            nextDueDate,
            nextInstNo
        )

        const newPendingCount = simulatedSchedule.length
        const emisSaved = Math.max(0, currentPendingCount - newPendingCount)

        const currentInterestTotal = currentPendingRecords.reduce((s, r) => s + parseFloat(r.interestComponent), 0)
        const newInterestTotal = simulatedSchedule.reduce((s, r) => s + r.interestComponent, 0)
        const interestSaved = Math.max(0, currentInterestTotal - newInterestTotal)

        return {
            currentOutstanding,
            newOutstanding,
            emisSaved,
            interestSaved,
            newTenureMonths: newPendingCount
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
            } else if (bal > 0) {
                // BANK, CASH, WALLET, BUSINESS, etc.
                liquidAssets += bal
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
        let informalDebt = 0
        let receivables = 0
        parties.forEach((p) => {
            const nd = Number(p.netDebt) || 0
            if (nd < 0) {
                informalDebt += Math.abs(nd)
            } else if (nd > 0) {
                receivables += nd
            }
        })

        const totalLiabilities = formalLoansDebt + creditCardDebt + informalDebt
        const personalNet = receivables - informalDebt
        const netWorth = totalAssets + receivables - totalLiabilities

        return {
            totalAssets,
            liquidAssets,
            investments,
            physicalAssets,
            receivables,
            totalLiabilities,
            netWorth,
            breakdown: {
                formalLoans: formalLoansDebt,
                creditCardDebt,
                informalDebt,
                receivables,
                personalNet
            }
        }
    },
    getNetWorthHistory: async (userId) => {
        const overview = await databaseService.getNetWorthOverview(userId)
        const now = new Date()
        return [
            {
                date: now.toISOString(),
                netWorth: overview.netWorth
            }
        ]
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
    getUpcomingTransactions: (userId) => {
        return upcomingModel.findDue(userId)
    },
    hardResetUser: async (userId) => {
        return await runInTransaction(async (connection) => {
            await connection.query('DELETE FROM loan_schedules WHERE userId = ?', [userId])
            await connection.query('DELETE FROM formal_loans WHERE userId = ?', [userId])
            await connection.query('DELETE FROM recurring_transactions WHERE userId = ?', [userId])
            await connection.query('DELETE FROM assets WHERE userId = ?', [userId])
            await connection.query('DELETE FROM budget_periods WHERE userId = ?', [userId])
            await connection.query('DELETE FROM budgets WHERE userId = ?', [userId])
            await connection.query('DELETE FROM loans WHERE userId = ?', [userId])
            await connection.query('DELETE FROM transactions WHERE userId = ?', [userId])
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
            const [transactions] = await connection.query('SELECT * FROM transactions WHERE userId = ?', [userId])
            const [loans] = await connection.query('SELECT * FROM loans WHERE userId = ?', [userId])
            const [budgets] = await connection.query('SELECT * FROM budgets WHERE userId = ?', [userId])
            const [budget_periods] = await connection.query('SELECT * FROM budget_periods WHERE userId = ?', [userId])
            const [assets] = await connection.query('SELECT * FROM assets WHERE userId = ?', [userId])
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
                transactions,
                loans,
                budgets,
                budget_periods,
                assets,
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
