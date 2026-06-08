import nodemailer from 'nodemailer'
import { Resend } from 'resend'
import config from '../config/config.js'
import logger from '../util/logger.js'
import dns from 'dns'

// Force Node.js to prefer IPv4 DNS resolution globally
dns.setDefaultResultOrder('ipv4first')

// Initialize Resend API client if API key is available
const resend = config.EMAIL_SERVICE_API_KEY ? new Resend(config.EMAIL_SERVICE_API_KEY) : null

// Initialize SMTP transporter once at module level to reuse connection pooling (fallback)
const transporter = nodemailer.createTransport({
    host: config.EMAIL_HOST === 'smtp.hostinger.com' ? '172.65.255.143' : config.EMAIL_HOST, // Use direct IPv4 for Hostinger to bypass IPv6 ENETUNREACH on Render
    port: Number(config.EMAIL_PORT),
    secure: config.EMAIL_SECURE, // true for port 465, false for 587 (STARTTLS)
    auth: {
        user: config.EMAIL_USER,
        pass: config.EMAIL_PASS
    },
    tls: {
        rejectUnauthorized: false,
        servername: config.EMAIL_HOST // Ensure TLS certificate SNI matches the expected domain name
    }
})

export default {
    /**
     * Send an email with HTML content
     * @param {string[]} to         - Recipient email addresses
     * @param {string}   subject    - Email subject line
     * @param {string}   htmlBody   - HTML content (from template)
     * @param {string}   [textBody] - Optional plain-text fallback
     */
    sendEmail: async (to, subject, htmlBody, textBody = null, attachments = []) => {
        if (resend) {
            try {
                // If using Resend, fallback to default onboarding email if no custom domain configured
                const fromAddress = config.EMAIL_FROM || 'onboarding@resend.dev'
                const recipients = Array.isArray(to) ? to : [to]

                const response = await resend.emails.send({
                    from: config.EMAIL_FROM ? `"AI Expenser" <${config.EMAIL_FROM}>` : `AI Expenser <onboarding@resend.dev>`,
                    to: recipients,
                    subject,
                    html: htmlBody,
                    ...(textBody && { text: textBody }),
                    ...(attachments.length > 0 && {
                        attachments: attachments.map((att) => ({
                            filename: att.filename,
                            content: att.content // Resend accepts raw buffer or string content
                        }))
                    })
                })

                if (response.error) {
                    throw new Error(response.error.message)
                }

                logger.info('EMAIL_SENT_RESEND', {
                    messageId: response.data?.id,
                    to: recipients.join(', '),
                    subject
                })
                return response.data
            } catch (error) {
                logger.error('EMAIL_SEND_FAILED_RESEND', {
                    to: Array.isArray(to) ? to.join(', ') : to,
                    subject,
                    error: error.message
                })
                throw error
            }
        }

        // Fallback to SMTP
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
        if (resend) {
            logger.info('EMAIL_SERVICE', { meta: 'Resend API client verified (API Key configured)' })
            return true
        }
        try {
            await transporter.verify()
            logger.info('EMAIL_SERVICE', { meta: 'SMTP connection verified successfully' })
            return true
        } catch (error) {
            logger.error('EMAIL_SERVICE', { meta: 'SMTP connection failed', error: error.message })
            return false
        }
    }
}
