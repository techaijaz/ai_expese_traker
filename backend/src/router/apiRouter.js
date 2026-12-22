import { Router } from 'express'
import apiController from '../controller/apiController.js'
import authentication from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import userRouter from './userRouter.js'
import accountRouter from './accountRouter.js'
import categoryRouter from './categoryRouter.js'
import partyRouter from './partyRouter.js'
import transactionRouter from './transactionRouter.js'
import loanRouter from './loanRouter.js'
import budgetRouter from './budgetRouter.js'
import recurringRouter from './recurringRouter.js'
import assetRouter from './assetRouter.js'
import settingsRouter from './settingsRouter.js'
import formalLoanRouter from './formalLoanRouter.js'
import reportRouter from './reportRouter.js'
import onboardingRouter from './onboardingRouter.js'
import netWorthRouter from './netWorthRouter.js'
import zakatRouter from './zakatRouter.js'
import adminRouter from './adminRouter.js'
import splitEventRouter from './splitEventRouter.js'
import chatRouter from './chatRouter.js'
import notificationRouter from './notificationRouter.js'
import smsRouter from './smsRouter.js'
import deviceLockRouter from './deviceLockRouter.js'

const router = Router()

router.use(rateLimit())

router.route('/').get((req, res) => {
    res.status(200).json({ message: 'API is working!' })
})

router.route('/self').get(apiController.self)
router.route('/health').get(authentication, apiController.health)

// Auth & Users Routes
router.use('/users', userRouter)
router.use('/device-lock', deviceLockRouter)

// Account Routes
router.use('/accounts', accountRouter)

// Category Routes
router.use('/categories', categoryRouter)

// Party Routes
router.use('/parties', partyRouter)

// Transaction Routes
router.use('/transactions', transactionRouter)

// Loan Routes
router.use('/loans', loanRouter)

// Budget Routes
router.use('/budgets', budgetRouter)

// Recurring Routes
router.use('/recurring-transactions', recurringRouter)
router.use('/recurring', recurringRouter)

// Asset Routes
router.use('/assets', assetRouter)

// Settings Routes
router.use('/user-settings', settingsRouter)

// Formal Loan Routes
router.use('/formal-loans', formalLoanRouter)

// Report Routes
router.use('/reports', reportRouter)

// Onboarding Routes
router.use('/onboarding', onboardingRouter)

// Net Worth Routes
router.use('/net-worth', netWorthRouter)
router.use('/zakat', zakatRouter)

// Budget Alias (Frontend compatibility)
router.use('/budget', budgetRouter)

// Admin Routes
router.use('/admin', authentication, adminRouter)

// Split Event Routes
router.use('/split-events', splitEventRouter)

// Chat Route
router.use('/chat', chatRouter)

// Notification Route
router.use('/notifications', notificationRouter)

// SMS Webhook & Management
router.use('/sms', smsRouter)

export default router
