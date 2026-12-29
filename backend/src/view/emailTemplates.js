/**
 * Transactional email templates. Same look and wording as the app's auth screens:
 * white card, orange accent, wallet mark, sentence-case copy.
 */
import config from '../config/config.js'

const INK = '#2b1608'
const MUTE = '#86664f'
const ORANGE = '#f07a28'

const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c])

/**
 * One layout for every email.
 * @param {object} o
 * @param {string} o.title   - Heading
 * @param {string} o.name    - User's first name
 * @param {string} o.intro   - Paragraph under the greeting (trusted HTML)
 * @param {string} [o.extra] - Extra HTML between the paragraph and the button
 * @param {string} o.cta     - Button label
 * @param {string} o.url     - Button link
 * @param {string} o.note    - Small print under the button
 */
function layout({ title, name, intro, extra = '', cta, url, note }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)} | Capistat</title>
</head>
<body style="margin:0; padding:32px 16px; background:#ffffff; font-family:'DM Sans',Arial,sans-serif; color:${INK};">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:480px; margin:0 auto;">
    <tr>
      <td style="padding:32px 28px; border:1px solid #ececec; border-radius:24px; box-shadow:0 10px 24px -12px rgba(0,0,0,0.18);">
        <table cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:24px;">
          <tr>
            <td><img src="${config.FRONTEND_URL}/logo-mark.png" width="40" height="40" alt="" style="display:block; border-radius:12px;" /></td>
            <td style="padding-left:12px; font-size:20px; font-weight:600;">Capistat</td>
          </tr>
        </table>
        <h1 style="margin:0 0 12px; font-size:28px; line-height:1.15; font-weight:700;">${esc(title)}</h1>
        <p style="margin:0 0 8px; font-size:16px;">Hi ${esc(name)},</p>
        <p style="margin:0 0 24px; font-size:16px; line-height:1.6; color:${MUTE};">${intro}</p>
        ${extra}
        <a href="${url}" style="display:block; text-align:center; background:${ORANGE}; color:#ffffff; text-decoration:none; font-size:16px; font-weight:600; padding:16px 24px; border-radius:999px;">${esc(cta)}</a>
        <p style="margin:24px 0 0; font-size:14px; line-height:1.6; color:${MUTE};">${note}</p>
      </td>
    </tr>
    <tr>
      <td style="padding-top:20px; text-align:center; font-size:12px; color:#a8907d;">
        &copy; ${new Date().getFullYear()} Capistat. This is an automated email, please don't reply.
      </td>
    </tr>
  </table>
</body>
</html>`
}

export const accountVerificationTemplate = (firstName, confirmationUrl) =>
    layout({
        title: 'Verify your email',
        name: firstName,
        intro: 'Thanks for signing up. Confirm your email to start tracking your money.',
        cta: 'Verify email',
        url: confirmationUrl,
        note: 'If you didn\'t create this account, you can ignore this email.'
    })

const FEATURES = [
    ['Smart dashboard', 'See all your expenses and income in one place.'],
    ['AI insights', 'Get personalized advice on your spending.'],
    ['Budget planning', 'Set monthly budgets and track them.']
]

export const welcomeTemplate = (firstName, dashboardUrl) =>
    layout({
        title: 'Your email is verified',
        name: firstName,
        intro: 'You\'re all set. Here\'s what you can do with Capistat:',
        extra: `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:24px;">${FEATURES.map(
            ([heading, text]) =>
                `<tr><td style="padding:10px 0; border-top:1px solid #f3ece5; font-size:15px;"><strong>${heading}</strong><br /><span style="color:${MUTE};">${text}</span></td></tr>`
        ).join('')}</table>`,
        cta: 'Open dashboard',
        url: dashboardUrl,
        note: 'Glad to have you with us.'
    })

export const passwordResetTemplate = (firstName, resetUrl) =>
    layout({
        title: 'Reset your password',
        name: firstName,
        intro: 'We got a request to reset your password. This link expires in 15 minutes.',
        cta: 'Reset password',
        url: resetUrl,
        note: 'If you didn\'t ask for this, you can ignore this email. Your password won\'t change.'
    })

export const passwordChangedTemplate = (firstName, forgotPasswordUrl) =>
    layout({
        title: 'Your password was changed',
        name: firstName,
        intro: 'Your Capistat password was just changed. If this was you, no action is needed.',
        cta: 'Reset password',
        url: forgotPasswordUrl,
        note: 'If it wasn\'t you, reset your password right away.'
    })
