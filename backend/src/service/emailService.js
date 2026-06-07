import nodemailer from 'nodemailer'
import config from '../config/config.js'
import logger from '../util/logger.js'

/**
 * Creates and returns a Nodemailer transporter using Gmail SMTP
 * App Password use karein (Google 2FA enable hone par)
 */
function createTransporter() {
    return nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false, // STARTTLS
        auth: {
            user: config.EMAIL_USER,
            pass: config.EMAIL_PASS
        },
        tls: {
            rejectUnauthorized: false
        },
        family: 4 // Force IPv4 to prevent ENETUNREACH errors on IPv6 networks
    })
}

export default {
    /**
     * Send an email with HTML content
     * @param {string[]} to         - Recipient email addresses
     * @param {string}   subject    - Email subject line
     * @param {string}   htmlBody   - HTML content (from template)
     * @param {string}   [textBody] - Optional plain-text fallback
     */
    sendEmail: async (to, subject, htmlBody, textBody = null, attachments = []) => {
        const transporter = createTransporter()

        const fromAddress = config.EMAIL_FROM ? `"AI Expenser" <${config.EMAIL_FROM}>` : `"AI Expenser" <${config.EMAIL_USER}>`

        const mailOptions = {
            from: fromAddress,
            to: Array.isArray(to) ? to.join(', ') : to,
            subject,
            html: htmlBody,
            ...(textBody && { text: textBody }),
            ...(attachments.length > 0 && { attachments })
        }

        try {
            const info = await transporter.sendMail(mailOptions)
            logger.info('EMAIL_SENT', {
                messageId: info.messageId,
                to: mailOptions.to,
                subject
            })
            return info
        } catch (error) {
            logger.error('EMAIL_SEND_FAILED', {
                to: mailOptions.to,
                subject,
                error: error.message
            })
            throw error
        }
    },

    /**
     * Verify SMTP connection (useful for startup health check)
     */
    verifyConnection: async () => {
        try {
            const transporter = createTransporter()
            await transporter.verify()
            logger.info('EMAIL_SERVICE', { meta: 'SMTP connection verified successfully' })
            return true
        } catch (error) {
            logger.error('EMAIL_SERVICE', { meta: 'SMTP connection failed', error: error.message })
            return false
        }
    }
}
