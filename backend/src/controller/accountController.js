import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import {
    validateJoiSchema,
    validationAccountBody,
    validationUpdateAccountBody,
    validationIdParam,
    validationTransferBody,
    validationAddAmountBody,
    validationCorrectBalanceBody,
    NEEDS_DIGITS,
    isLast4
} from '../service/validationService.js'
import logger from '../util/logger.js'
import { currentStatement } from '../util/cardBill.js'

const accountController = {
    /**
     * @openapi
     * /accounts:
     *   post:
     *     tags: [Accounts]
     *     summary: Create a new account
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Account'
     *     responses:
     *       201:
     *         description: Account created successfully
     *       422:
     *         description: Validation error
     */
    createAccount: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationAccountBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id

            // The one Cash account is made at onboarding and never again.
            if (value.type === 'CASH') {
                return httpError(next, new Error('Your Cash account already exists. Another cannot be added.'), req, 403)
            }
            value.isCash = 0
            if ((await databaseService.countOtherAccounts(userId)) >= 100) {
                return httpError(next, new Error('Account limit reached (100).'), req, 403)
            }

            // Account number uniqueness check removed to allow duplicate account numbers

            // Unset default accounts if needed
            if (Number(value.isDefault) === 1) {
                await databaseService.unsetDefaultAccounts(userId)
            }

            // No current value given means it is still worth what was put in
            value.currentAmount = value.type === 'INVESTMENT' ? (value.currentAmount ?? value.investedAmount) : 0

            // Handle Balance for Credit Card (store as negative debt)
            let initialBalance = Number(value.balance || 0)
            if (value.type === 'CREDIT_CARD' && initialBalance !== 0) {
                initialBalance = -Math.abs(initialBalance)
            } else if (value.type === 'INVESTMENT') {
                initialBalance = Number(value.investedAmount || 0)
            }

            // Create account with opening transaction
            const account = await databaseService.createAccountWithTransaction(userId, {
                ...value,
                balance: initialBalance,
                userId
            })

            // For Investment, if currentAmount is different from investedAmount, we need to update the balance
            if (value.type === 'INVESTMENT' && value.currentAmount !== undefined && Number(value.currentAmount) !== initialBalance) {
                await databaseService.updateAccount(account.publicId, userId, { balance: Number(value.currentAmount) })
            }

            // Fetch the account again to get the updated balance from database if needed,
            // though createAccountWithTransaction returns account with updated balance.
            const updatedAccount = await databaseService.findAccountById(account.publicId, userId)

            logger.audit('ACCOUNT_CREATED', {
                userId: req.authenticatedUser.publicId,
                accountId: account.publicId,
                type: value.type,
                name: value.name
            })

            const responseData = { ...updatedAccount, id: updatedAccount.publicId }
            delete responseData.publicId
            httpResponse(req, res, 201, 'Account created successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts:
     *   get:
     *     tags: [Accounts]
     *     summary: Get all accounts for the authenticated user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: List of accounts
     */
    getAllAccounts: async (req, res, next) => {
        try {
            const accounts = await databaseService.getAccountsByUserId(req.authenticatedUser.id)
            const mappedAccounts = accounts.map((a) => {
                const { publicId, ...rest } = a
                return { ...rest, id: publicId }
            })
            httpResponse(req, res, 200, 'Accounts retrieved successfully', mappedAccounts)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/{id}:
     *   patch:
     *     tags: [Accounts]
     *     summary: Update an account
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/AccountUpdate'
     *     responses:
     *       200:
     *         description: Account updated successfully
     *       404:
     *         description: Account not found
     */
    updateAccount: async (req, res, next) => {
        try {
            // Validate ID
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            // Validate Body
            const { error, value } = validateJoiSchema(validationUpdateAccountBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const accountId = req.params.id
            const {
                isActive,
                isDefault,
                accountNumber,
                name,
                balance,
                creditLimit,
                creditCardType,
                statementDay,
                dueDay,
                lastBillAmount,
                investedAmount,
                currentAmount
            } = value

            const current = await databaseService.findAccountById(accountId, userId)
            if (!current) return httpError(next, new Error('Account not found'), req, 404)

            if (current.type === 'CASH' && Number(isActive) === 0) {
                return httpError(next, new Error('Cash account cannot be set to inactive.'), req, 400)
            }

            if (accountNumber !== undefined && NEEDS_DIGITS.includes(current.type) && !isLast4(accountNumber)) {
                return httpError(next, new Error('Enter the last 4 digits of the account'), req, 422)
            }

            if (current.type === 'CREDIT_CARD' && (isDefault !== undefined || creditCardType !== undefined)) {
                const willBeDefault = Number(isDefault ?? current.isDefault) === 1
                if (willBeDefault && (creditCardType ?? current.creditCardType) !== 'RUPAY') {
                    return httpError(next, new Error('Only a RuPay card can be the default account'), req, 400)
                }
            }

            const updateFields = {}
            if (isActive !== undefined) updateFields.isActive = Number(isActive)
            if (isDefault !== undefined) updateFields.isDefault = Number(isDefault)
            if (accountNumber !== undefined) updateFields.accountNumber = accountNumber
            if (name !== undefined) updateFields.name = name
            if (creditLimit !== undefined) updateFields.creditLimit = creditLimit
            if (creditCardType !== undefined) updateFields.creditCardType = creditCardType
            if (statementDay !== undefined) updateFields.statementDay = statementDay
            if (dueDay !== undefined) updateFields.dueDay = dueDay
            if (lastBillAmount !== undefined) {
                if (current.type !== 'CREDIT_CARD') return httpError(next, new Error('Only a credit card has a bill'), req, 400)
                const day = statementDay === undefined ? current.statementDay : statementDay
                const due = dueDay === undefined ? current.dueDay : dueDay
                if (lastBillAmount !== null && !(day && due)) return httpError(next, new Error('Set the statement day and due day of the card first'), req, 422)
                // The typed bill belongs to the latest statement, and lapses with it
                updateFields.lastBillAmount = lastBillAmount
                updateFields.lastBillDate = lastBillAmount === null ? null : currentStatement(new Date(), day)
            }
            if (investedAmount !== undefined) updateFields.investedAmount = investedAmount
            if (currentAmount !== undefined) {
                updateFields.currentAmount = currentAmount
            }

            // An inactive account takes no money changes, so turning it back on comes first
            if (Number(isActive) === 1 && Number(current.isActive) === 0) await databaseService.updateAccount(accountId, userId, { isActive: 1 })

            const findOpening = async () =>
                (await databaseService.findTransactionByTitle(userId, accountId, 'Opening Balance')) ||
                (await databaseService.findTransactionByTitle(userId, accountId, 'Initial Balance'))

            // An investment's opening entry is not its invested total: later additions are
            // separate entries, so it only moves by as much as the figure was corrected.
            if (current.type === 'INVESTMENT' && investedAmount !== undefined) {
                const change = Math.round((investedAmount - Number(current.investedAmount)) * 100) / 100
                const opening = change ? await findOpening() : null
                if (opening) {
                    const amount = Math.max(0, Number(opening.amount) + change)
                    // by hand like any edit: it may not take the account below what it can hold
                    await databaseService.updateTransaction(
                        opening.publicId,
                        userId,
                        {
                            amount,
                            type: 'income',
                            title: 'Opening Balance',
                            balanceSnapshot: amount
                        },
                        null,
                        { userEdit: true }
                    )
                    updateFields.balance = Number(current.balance) + change
                }
            }

            if (balance !== undefined && current.type !== 'INVESTMENT') {
                const initialTransaction = await findOpening()
                let targetBalance = Number(balance)
                if (current.type === 'CREDIT_CARD' && targetBalance !== 0) {
                    targetBalance = -Math.abs(targetBalance)
                }

                if (initialTransaction) {
                    const oldAmount = current.type === 'CREDIT_CARD' ? -initialTransaction.amount : initialTransaction.amount
                    const diff = targetBalance - oldAmount

                    await databaseService.updateTransaction(
                        initialTransaction.publicId,
                        userId,
                        {
                            amount: Math.abs(targetBalance),
                            type: current.type === 'CREDIT_CARD' ? 'expense' : 'income',
                            title: 'Opening Balance', // Standardize title on update
                            balanceSnapshot: targetBalance
                        },
                        null,
                        { userEdit: true }
                    )

                    updateFields.balance = Number(current.balance) + diff
                } else {
                    const category = await databaseService.getOrCreateOpeningBalanceCategory(userId)

                    await databaseService.backfillOpeningBalanceTransaction(userId, accountId, {
                        type: current.type === 'CREDIT_CARD' ? 'expense' : 'income',
                        amount: Math.abs(targetBalance),
                        balanceSnapshot: targetBalance,
                        categoryId: category.id
                    })

                    const currentBal = Number(current.balance)
                    if (Math.abs(currentBal) < 0.001) {
                        updateFields.balance = targetBalance
                    } else if (Math.abs(currentBal - targetBalance) >= 0.01) {
                        updateFields.balance = targetBalance
                    }
                    // If balance already matches target (e.g. CSV/SMS import), only backfill the opening-balance record.
                }
            }

            if (Number(isDefault) === 1) {
                await databaseService.unsetDefaultAccounts(userId)
            }

            // Final balance override for investments: currentAmount is the source of truth for current liquidity
            if (current.type === 'INVESTMENT' && currentAmount !== undefined) {
                updateFields.balance = currentAmount
            }

            const updatedAccount = await databaseService.updateAccount(accountId, userId, updateFields)
            if (updateFields.isActive === 0) await databaseService.pauseRecurringByAccount(accountId, userId)

            logger.audit('ACCOUNT_UPDATED', { userId: req.authenticatedUser.publicId, accountId, updatedFields: Object.keys(updateFields) })

            const responseData = { ...updatedAccount, id: updatedAccount.publicId }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Account updated successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/{id}:
     *   delete:
     *     tags: [Accounts]
     *     summary: Delete an account
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Account deleted successfully
     *       400:
     *         description: Cannot delete cash account
     *       404:
     *         description: Account not found
     */
    deleteAccount: async (req, res, next) => {
        try {
            // Validate ID
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            const userId = req.authenticatedUser.id
            const accountId = req.params.id

            const account = await databaseService.findAccountById(accountId, userId)
            if (!account) return httpError(next, new Error('Account not found'), req, 404)

            if (account.type === 'CASH') {
                return httpError(next, new Error('Cash account cannot be deleted.'), req, 400)
            }

            await databaseService.deleteAccount(accountId, userId)
            const pausedRecurring = await databaseService.pauseRecurringByAccount(accountId, userId)

            logger.audit('ACCOUNT_DELETED', { userId: req.authenticatedUser.publicId, accountId, name: account.name })

            const responseData = { ...account, id: account.publicId, pausedRecurring }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Account deleted successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/{id}/correct-balance:
     *   post:
     *     summary: Record the difference between the app and the real balance
     *     tags: [Accounts]
     */
    correctBalance: async (req, res, next) => {
        try {
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)
            const { error, value } = validateJoiSchema(validationCorrectBalanceBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const accountId = req.params.id
            const account = await databaseService.findAccountById(accountId, userId)
            if (!account) return httpError(next, new Error('Account not found'), req, 404)
            if (account.type === 'INVESTMENT') {
                return httpError(next, new Error('Update the current value of an investment instead.'), req, 400)
            }

            const balance = account.type === 'CREDIT_CARD' ? 0 - value.balance : value.balance
            await databaseService.correctBalance(accountId, userId, balance)

            logger.audit('BALANCE_CORRECTED', { userId: req.authenticatedUser.publicId, accountId })

            const updated = await databaseService.findAccountById(accountId, userId)
            const responseData = { ...updated, id: updated.publicId }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Balance corrected', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/{id}/opening-balance:
     *   get:
     *     tags: [Accounts]
     *     summary: Get the opening balance of an account
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Opening balance retrieved
     */
    getOpeningBalance: async (req, res, next) => {
        try {
            // Validate ID
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            let transaction = await databaseService.findTransactionByTitle(req.authenticatedUser.id, req.params.id, 'Opening Balance')
            if (!transaction) {
                transaction = await databaseService.findTransactionByTitle(req.authenticatedUser.id, req.params.id, 'Initial Balance')
            }

            if (!transaction) {
                const account = await databaseService.findAccountById(req.params.id, req.authenticatedUser.id)
                if (account) {
                    let fallbackAmount = account.balance
                    if (account.type === 'CREDIT_CARD' && fallbackAmount < 0) {
                        fallbackAmount = Math.abs(fallbackAmount)
                    }
                    return httpResponse(req, res, 200, 'Opening balance retrieved from current balance', { amount: fallbackAmount })
                }
                return httpResponse(req, res, 200, 'No opening balance found', { amount: 0 })
            }

            httpResponse(req, res, 200, 'Opening balance retrieved', { amount: transaction.amount })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/transfer-funds:
     *   post:
     *     tags: [Accounts]
     *     summary: Transfer funds between accounts
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               accountId: { type: string }
     *               targetAccountId: { type: string }
     *               amount: { type: number }
     *               title: { type: string }
     *               date: { type: string, format: date-time }
     *     responses:
     *       200:
     *         description: Funds transferred successfully
     */
    transferFunds: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationTransferBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { accountId, targetAccountId, amount, title, date } = value
            const userId = req.authenticatedUser.id

            // Check if accounts exist and belong to user
            const sourceAccount = await databaseService.findAccountById(accountId, userId)
            const destAccount = await databaseService.findAccountById(targetAccountId, userId)

            if (!sourceAccount || !destAccount) {
                return httpError(next, new Error('One or both accounts not found'), req, 404)
            }

            // Create transfer transaction
            await databaseService.createTransaction({
                userId,
                accountId,
                targetAccountId,
                type: 'transfer',
                amount: Number(amount),
                title: title || 'Funds Transfer',
                date: date || new Date(),
                categoryId: null, // Transfer usually has a default or null category
                notes: `Transfer from ${sourceAccount.name} to ${destAccount.name}`
            })

            // Fetch updated accounts to return
            const updatedSource = await databaseService.findAccountById(accountId, userId)
            const updatedDest = await databaseService.findAccountById(targetAccountId, userId)

            logger.audit('FUNDS_TRANSFERRED', {
                userId: req.authenticatedUser.publicId,
                fromAccountId: accountId,
                toAccountId: targetAccountId,
                amount
            })

            httpResponse(req, res, 200, 'Funds transferred successfully', [
                { ...updatedSource, id: updatedSource.publicId },
                { ...updatedDest, id: updatedDest.publicId }
            ])
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /accounts/add-amount/{id}:
     *   put:
     *     tags: [Accounts]
     *     summary: Add funds to an account
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               amount: { type: number }
     *     responses:
     *       200:
     *         description: Funds added successfully
     */
    addAmount: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationAddAmountBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { id: accountId } = req.params
            const { amount } = value
            const userId = req.authenticatedUser.id

            const account = await databaseService.findAccountById(accountId, userId)
            if (!account) return httpError(next, new Error('Account not found'), req, 404)

            // Create income transaction for audit trail
            await databaseService.createTransaction({
                userId,
                accountId,
                type: 'income',
                amount: Number(amount),
                title: 'Funds Added',
                date: new Date(),
                categoryId: null, // Income from adding funds
                notes: 'Manual funds addition via AddMoneyPopup'
            })

            const updatedAccount = await databaseService.findAccountById(accountId, userId)

            logger.audit('FUNDS_ADDED', { userId: req.authenticatedUser.publicId, accountId, amount })

            const responseData = { ...updatedAccount, id: updatedAccount.publicId }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Funds added successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default accountController
