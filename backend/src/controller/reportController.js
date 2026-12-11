import dayjs from 'dayjs'
import { PassThrough } from 'stream'
import { ZipArchive } from 'archiver'
import PDFDocument from 'pdfkit'
import toCsv from '../util/toCsv.js'
import emailService from '../service/emailService.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationReportQuery } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'
import { clientOffset, clientShift, clientNow, fromClientTime } from '../util/clientTime.js'

const getDatesForPeriod = (period, customStart, customEnd, fiscalYear = 'APR-MAR', month = null, year = null, offset = null) => {
    const today = clientNow(offset).endOf('day')
    let startDate, endDate, prevStartDate, prevEndDate

    const bound = (start, end) => ({
        start: start.startOf('day').format('YYYY-MM-DD HH:mm:ss'),
        // Inclusive end: DATE-only 'YYYY-MM-DD' becomes 00:00:00 in MySQL and drops the rest of the day
        end: end.endOf('day').format('YYYY-MM-DD HH:mm:ss')
    })

    // If month and year are provided, override period to custom/monthly for that month
    if (month !== null && year !== null) {
        startDate = dayjs().year(year).month(month).startOf('month')
        endDate = startDate.endOf('month')
        prevStartDate = startDate.subtract(1, 'month')
        prevEndDate = startDate.subtract(1, 'day')

        return {
            current: bound(startDate, endDate),
            previous: bound(prevStartDate, prevEndDate)
        }
    }

    // If dates are provided but period is not 'custom', force 'custom'
    let effectivePeriod = period
    if (customStart && customEnd && period !== 'custom') {
        effectivePeriod = 'custom'
    }

    switch (effectivePeriod) {
        case 'monthly':
            startDate = today.startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(1, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'quarterly': {
            const currentMonth = today.month()
            const quarterStartMonth = Math.floor(currentMonth / 3) * 3
            startDate = today.month(quarterStartMonth).startOf('month')
            endDate = startDate.add(3, 'month').subtract(1, 'day')
            prevStartDate = startDate.subtract(3, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        }
        case 'yearly':
            startDate = today.startOf('year')
            endDate = today.endOf('year')
            prevStartDate = startDate.subtract(1, 'year')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'fy': {
            const startMonth = fiscalYear === 'APR-MAR' ? 3 : 0
            const currentYear = today.month() < startMonth ? today.year() - 1 : today.year()
            startDate = dayjs().year(currentYear).month(startMonth).startOf('month')
            endDate = startDate.add(1, 'year').subtract(1, 'day')
            prevStartDate = startDate.subtract(1, 'year')
            prevEndDate = startDate.subtract(1, 'day')
            break
        }
        case 'last6months':
            startDate = today.subtract(5, 'month').startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(6, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'custom': {
            startDate = dayjs(customStart).startOf('day')
            endDate = dayjs(customEnd).endOf('day')
            // A month or year from its first day is compared with the same days of the one before it,
            // other ranges with the same number of days
            const unit = ['month', 'year'].find((u) => startDate.isSame(startDate.startOf(u), 'day') && !endDate.isAfter(startDate.endOf(u)))
            if (unit) {
                prevStartDate = startDate.subtract(1, unit)
                prevEndDate = endDate.isSame(startDate.endOf(unit), 'day') ? prevStartDate.endOf(unit) : endDate.subtract(1, unit)
                // Still running: compare only the days that have passed
                const sameDay = prevStartDate.add(today.diff(startDate, 'day'), 'day')
                if (!today.isBefore(startDate) && !today.isAfter(endDate) && sameDay.isBefore(prevEndDate)) {
                    prevEndDate = sameDay
                }
            } else {
                const diff = endDate.diff(startDate, 'day') + 1
                prevStartDate = startDate.subtract(diff, 'day')
                prevEndDate = startDate.subtract(1, 'day')
            }
            break
        }
        case 'all':
            startDate = dayjs('2000-01-01')
            endDate = today.add(10, 'year')
            prevStartDate = null
            prevEndDate = null
            break
        default:
            startDate = today.startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(1, 'month')
            prevEndDate = startDate.subtract(1, 'day')
    }

    return {
        current: bound(startDate, endDate),
        previous: prevStartDate ? bound(prevStartDate, prevEndDate) : null
    }
}

const reportController = {
    getOverview: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, month, year, categoryId, accountId, type, partyId, search } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const offset = clientOffset(req)
            const { current, previous } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year, offset)

            const filters = { categoryId, accountId, type, partyId, search }
            const summaryOf = ({ start, end }) =>
                databaseService.getReportSummary(userId, fromClientTime(start, offset), fromClientTime(end, offset), filters)

            const [currentData, { totalBalance }] = await Promise.all([
                summaryOf(current),
                databaseService.getTotals(userId)
            ])

            let previousData = null
            let comparison = { incomeChange: 0, expenseChange: 0, savingsChange: 0 }

            if (previous) {
                previousData = await summaryOf(previous)

                const calcGrowth = (curr, prev) => {
                    if (!prev || prev === 0) return curr > 0 ? 100 : 0
                    return ((curr - prev) / Math.abs(prev)) * 100
                }

                comparison = {
                    incomeChange: Number(calcGrowth(currentData.income, previousData.income).toFixed(1)),
                    expenseChange: Number(calcGrowth(currentData.expense, previousData.expense).toFixed(1)),
                    savingsChange: Number(calcGrowth(currentData.savings, previousData.savings).toFixed(1))
                }
            }

            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                totalBalance,
                currentMonth: currentData,
                previousMonth: previousData,
                comparison,
                period: {
                    current,
                    previous
                },
                summary: currentData, // Keep for backward compatibility if needed
                growth: comparison // Keep for backward compatibility if needed
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getCategories: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, type = 'expense', month, year } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const offset = clientOffset(req)
            const { current } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year, offset)

            const categories = await databaseService.getReportByCategory(userId, fromClientTime(current.start, offset), fromClientTime(current.end, offset), type)

            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                period: current,
                type,
                categories
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getTrend: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, groupBy, month, year } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const offset = clientOffset(req)
            const { current } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year, offset)

            let finalGroupBy = groupBy
            if (!finalGroupBy) {
                if (['yearly', 'fy', 'last6months'].includes(period)) {
                    finalGroupBy = 'month'
                } else {
                    finalGroupBy = 'day'
                }
            }

            const trend = await databaseService.getReportTrend(
                userId,
                fromClientTime(current.start, offset),
                fromClientTime(current.end, offset),
                finalGroupBy,
                clientShift(offset)
            )

            // Map trend data to include 'month' if grouped by month
            const mappedTrend = trend.map((item) => ({
                ...item,
                month: finalGroupBy === 'month' ? item.label : undefined,
                week: finalGroupBy === 'week' ? item.label : undefined
            }))

            httpResponse(req, res, 200, responseMessage.SUCCESS, mappedTrend)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getUpcoming: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const upcoming = await databaseService.getUpcomingTransactions(userId)

            httpResponse(req, res, 200, responseMessage.SUCCESS, upcoming)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getRecent: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const transactions = await databaseService.getTransactionsByUserId(userId, {
                limit: 5,
                page: 1
            })

            httpResponse(req, res, 200, responseMessage.SUCCESS, transactions)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    exportReport: async (req, res, next) => {
        try {
            const { body } = req
            const userId = req.authenticatedUser.id
            const userEmail = req.authenticatedUser.email || req.authenticatedUser.googleId ? req.authenticatedUser.email : null

            const { period, startDate: customStart, endDate: customEnd, month, year, type } = body

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const { current } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year)

            const transactions = await databaseService.getTransactionsByUserId(userId, {
                dateFrom: current.start,
                dateTo: current.end,
                limit: 10000 // A large number to get all for the report
            })

            // Determine a friendly date suffix for the file names
            let dateSuffix = `${current.start}_to_${current.end}`
            if (period === 'monthly' || period === 'this_month' || period === 'last_month') {
                dateSuffix = dayjs(current.start).format('MMM_YYYY')
            } else if (period === 'yearly' || period === 'this_year' || period === 'last_year') {
                dateSuffix = dayjs(current.start).format('YYYY')
            }

            let fileBuffer
            let fileName

            if (type === 'csv') {
                const fields = ['date', 'title', 'amount', 'type', 'categoryName', 'accountName', 'notes']
                const csvData = transactions.map(t => ({
                    date: dayjs(t.date).format('YYYY-MM-DD'),
                    title: t.title,
                    amount: t.amount,
                    type: t.type,
                    categoryName: t.categoryId?.name || '',
                    accountName: t.accountId?.name || '',
                    notes: t.notes || ''
                }))
                fileBuffer = Buffer.from(toCsv(csvData, fields))
                fileName = `report_${dateSuffix}.csv`
            } else if (type === 'pdf') {
                fileBuffer = await new Promise((resolve) => {
                    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true })
                    const chunks = []
                    doc.on('data', chunk => chunks.push(chunk))
                    doc.on('end', () => resolve(Buffer.concat(chunks)))

                    // Calculate totals
                    let totalIncome = 0
                    let totalExpense = 0
                    transactions.forEach(t => {
                        if (t.type === 'income') totalIncome += Number(t.amount)
                        if (t.type === 'expense') totalExpense += Number(t.amount)
                    })

                    // Header
                    doc.rect(0, 0, doc.page.width, 100).fill('#2c3e50')
                    doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold').text('AI Expense Tracker', 50, 30)
                    doc.fontSize(12).font('Helvetica').text('Comprehensive Financial Report', 50, 60)
                    
                    doc.fontSize(12).text(`Period: ${current.start} to ${current.end}`, 50, 45, { align: 'right', width: doc.page.width - 100 })
                    doc.fontSize(10).text(`Generated: ${dayjs().format('YYYY-MM-DD')}`, 50, 65, { align: 'right', width: doc.page.width - 100 })
                    doc.moveDown(4)

                    // Summary Section
                    doc.fillColor('#2c3e50').fontSize(16).font('Helvetica-Bold').text('Summary', 50, 120)
                    doc.rect(50, 140, 495, 60).fillAndStroke('#f8f9fa', '#e9ecef')
                    
                    doc.fillColor('#27ae60').fontSize(12).text('Total Income', 70, 155)
                    doc.fontSize(16).text(`+${totalIncome.toFixed(2)}`, 70, 175)
                    
                    doc.fillColor('#e74c3c').fontSize(12).text('Total Expense', 230, 155)
                    doc.fontSize(16).text(`-${totalExpense.toFixed(2)}`, 230, 175)
                    
                    const net = totalIncome - totalExpense
                    const netColor = net >= 0 ? '#27ae60' : '#e74c3c'
                    doc.fillColor(netColor).fontSize(12).text('Net Savings', 390, 155)
                    doc.fontSize(16).text(`${net >= 0 ? '+' : ''}${net.toFixed(2)}`, 390, 175)
                    
                    doc.moveDown(4)

                    // Transactions Table Header
                    let y = 230
                    doc.fillColor('#2c3e50').fontSize(16).font('Helvetica-Bold').text('Transactions', 50, y)
                    y += 25
                    
                    doc.rect(50, y, 495, 20).fill('#34495e')
                    doc.fillColor('#ffffff').fontSize(10).font('Helvetica-Bold')
                    doc.text('Date', 60, y + 5)
                    doc.text('Title', 130, y + 5)
                    doc.text('Category', 280, y + 5)
                    doc.text('Account', 380, y + 5)
                    doc.text('Amount', 470, y + 5, { width: 65, align: 'right' })
                    y += 20
                    
                    if (transactions.length === 0) {
                        doc.fillColor('#7f8c8d').fontSize(10).font('Helvetica-Oblique').text('No transactions found for this period.', 50, y + 20, { align: 'center', width: 495 })
                    } else {
                        let i = 0
                        transactions.forEach(t => {
                            // Check for page break
                            if (y > 750) {
                                doc.addPage()
                                y = 50
                                
                                // Redraw table header on new page
                                doc.rect(50, y, 495, 20).fill('#34495e')
                                doc.fillColor('#ffffff').fontSize(10).font('Helvetica-Bold')
                                doc.text('Date', 60, y + 5)
                                doc.text('Title', 130, y + 5)
                                doc.text('Category', 280, y + 5)
                                doc.text('Account', 380, y + 5)
                                doc.text('Amount', 470, y + 5, { width: 65, align: 'right' })
                                y += 20
                            }

                            // Alternating row background
                            if (i % 2 === 0) {
                                doc.rect(50, y, 495, 20).fill('#f9f9f9')
                            }
                            
                            const dateStr = dayjs(t.date).format('MMM DD, YYYY')
                            const catName = t.categoryId?.name || 'Uncategorized'
                            const accName = t.accountId?.name || 'Uncategorized'
                            
                            // Truncate strings to fit
                            const title = t.title.length > 25 ? t.title.substring(0, 22) + '...' : t.title
                            const cat = catName.length > 15 ? catName.substring(0, 12) + '...' : catName
                            const acc = accName.length > 15 ? accName.substring(0, 12) + '...' : accName
                            
                            const sign = t.type === 'expense' ? '-' : '+'
                            const amountColor = t.type === 'expense' ? '#e74c3c' : '#27ae60'
                            
                            doc.fillColor('#2c3e50').font('Helvetica').fontSize(9)
                            doc.text(dateStr, 60, y + 5)
                            doc.text(title, 130, y + 5)
                            doc.text(cat, 280, y + 5)
                            doc.text(acc, 380, y + 5)
                            
                            doc.fillColor(amountColor).font('Helvetica-Bold')
                            doc.text(`${sign}${Number(t.amount).toFixed(2)}`, 470, y + 5, { width: 65, align: 'right' })
                            
                            y += 20
                            i++
                        })
                        
                        // Draw table border
                        doc.rect(50, doc.y - (i * 20) - 20, 495, (i * 20) + 20).stroke('#bdc3c7')
                    }
                    
                    // Footer
                    const totalPages = doc.bufferedPageRange ? doc.bufferedPageRange().count : 1;
                    const pages = doc.bufferedPageRange();
                    for (let i = 0; i < pages.count; i++) {
                        doc.switchToPage(i);
                        doc.fillColor('#95a5a6').fontSize(8).font('Helvetica').text(
                            `Generated by AI Expense Tracker on ${dayjs().format('YYYY-MM-DD HH:mm')} | Page ${i + 1} of ${pages.count}`,
                            50,
                            800,
                            { align: 'center', width: 495 }
                        );
                    }

                    doc.end()
                })
                fileName = `report_${dateSuffix}.pdf`
            }

            // Create ZIP archive
            const zipBuffer = await new Promise((resolve, reject) => {
                const chunks = []
                const pass = new PassThrough()
                pass.on('data', chunk => chunks.push(chunk))
                pass.on('end', () => resolve(Buffer.concat(chunks)))
                pass.on('error', reject)
                // Create a zip file containing the report
                const archive = new ZipArchive({
                    zlib: { level: 9 } // Sets the compression level
                })
                archive.pipe(pass)
                archive.append(fileBuffer, { name: fileName })
                archive.finalize()
            })

            // Send email
            const emailHtml = `
                <h2>Your Financial Report</h2>
                <p>Attached is your exported financial report for the period <b>${current.start} to ${current.end}</b>.</p>
                <p>Format: ${type.toUpperCase()}</p>
                <p>Thank you for using AI Expense Tracker.</p>
            `
            
            // Note: email might be in user model if not in authenticatedUser
            let targetEmail = userEmail
            if (!targetEmail) {
                // Fetch from DB if not available in req.authenticatedUser
                const dbUser = await databaseService.getUserById(userId)
                targetEmail = dbUser.email
            }

            if (targetEmail) {
                await emailService.sendEmail(
                    targetEmail,
                    'Your Exported Financial Report',
                    emailHtml,
                    null,
                    [{ filename: `financial_report_${dateSuffix}.zip`, content: zipBuffer }]
                )
            }
            
            await databaseService.logExport(userId, 'report_page', type)

            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: 'Report zipped and emailed successfully' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default reportController
