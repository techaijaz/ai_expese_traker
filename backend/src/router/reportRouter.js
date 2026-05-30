import { Router } from 'express'
import reportController from '../controller/reportController.js'
import authentication from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import { exportRateLimiter } from '../config/rateLimiter.js'

const router = Router()

router.use(authentication)

/**
 * @openapi
 * /reports/overview:
 *   get:
 *     tags: [Reports]
 *     summary: Get financial overview summary
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [monthly, quarterly, yearly, fy, last6months, all, custom]
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Financial summary including total balance, current month stats, and comparisons.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalBalance:
 *                   type: number
 *                 currentMonth:
 *                   type: object
 *                 comparison:
 *                   type: object
 */
router.get('/overview', reportController.getOverview)

/**
 * @openapi
 * /reports/categories:
 *   get:
 *     tags: [Reports]
 *     summary: Get breakdown by categories
 */
router.get('/categories', reportController.getCategories)

/**
 * @openapi
 * /reports/trend:
 *   get:
 *     tags: [Reports]
 *     summary: Get income/expense trend over time
 *     parameters:
 *       - in: query
 *         name: groupBy
 *         schema:
 *           type: string
 *           enum: [day, month, week]
 */
router.get('/trend', reportController.getTrend)

/**
 * @openapi
 * /reports/upcoming:
 *   get:
 *     tags: [Reports]
 *     summary: Get upcoming recurring transactions
 */
router.get('/upcoming', reportController.getUpcoming)

/**
 * @openapi
 * /reports/recent:
 *   get:
 *     tags: [Reports]
 *     summary: Get recent transactions
 */
router.get('/recent', reportController.getRecent)

/**
 * @openapi
 * /reports/export:
 *   post:
 *     tags: [Reports]
 *     summary: Export report as CSV or PDF and email it
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - type
 *               - period
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [csv, pdf]
 *               period:
 *                 type: string
 *                 enum: [monthly, quarterly, yearly, fy, custom]
 *               startDate:
 *                 type: string
 *                 format: date
 *               endDate:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: Report generated and emailed successfully
 */
router.post('/export', rateLimit(exportRateLimiter), reportController.exportReport)

export default router
