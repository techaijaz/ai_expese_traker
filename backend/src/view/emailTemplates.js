/**
 * Professional HTML Email Templates
 * Responsive, branded email templates for transactional emails
 */

const BASE_STYLES = `
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', Arial, sans-serif; background-color: #f1f5f9; }
  </style>
`

/**
 * Wraps content in a professional branded email shell
 */
function wrapInShell(content, year = new Date().getFullYear()) {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI Expenser</title>
  ${BASE_STYLES}
</head>
<body style="background-color:#f1f5f9; padding:40px 16px; font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px; margin:0 auto;">

    <!-- HEADER -->
    <tr>
      <td style="text-align:center; padding-bottom:24px;">
        <div style="display:inline-block; background:linear-gradient(135deg,#6366f1,#8b5cf6); border-radius:16px; padding:12px 24px;">
          <span style="color:#ffffff; font-size:22px; font-weight:700; letter-spacing:-0.5px;">💸 AI Expenser</span>
        </div>
      </td>
    </tr>

    <!-- CARD -->
    <tr>
      <td style="background:#ffffff; border-radius:20px; overflow:hidden; box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        ${content}
      </td>
    </tr>

    <!-- FOOTER -->
    <tr>
      <td style="text-align:center; padding-top:24px; color:#94a3b8; font-size:12px; line-height:1.6;">
        <p>© ${year} AI Expenser. All rights reserved.</p>
        <p style="margin-top:4px;">This email is sent automatically by AI Expenser do not reply.</p>
      </td>
    </tr>

  </table>
</body>
</html>`
}

/**
 * Account Verification / Signup Confirmation Email
 * @param {string} firstName - User's first name
 * @param {string} confirmationUrl - Full verification URL
 * @param {string} otp - 6-digit OTP code
 */
export function accountVerificationTemplate(firstName, confirmationUrl, _otp) {
    const content = `
    <!-- TOP BANNER -->
    <div style="background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%); padding:40px 40px 32px; text-align:center;">
      <div style="font-size:56px; margin-bottom:12px;">✉️</div>
      <h1 style="color:#ffffff; font-size:26px; font-weight:700; margin-bottom:8px;">Verify Your Account</h1>
      <p style="color:#e0e7ff; font-size:15px;">Please complete these steps to activate your account.</p>
    </div>

    <!-- BODY -->
    <div style="padding:36px 40px;">

      <p style="color:#374151; font-size:16px; margin-bottom:20px;">
        Hello <strong>${firstName}</strong>,
      </p>
      <p style="color:#6b7280; font-size:15px; line-height:1.7; margin-bottom:28px;">
        Welcome to AI Expenser! Please click the button below to verify your account and activate all premium features.
      </p>

      <!-- CTA BUTTON -->
      <div style="text-align:center; margin-bottom:32px;">
        <a href="${confirmationUrl}"
           style="display:inline-block; background:linear-gradient(135deg,#6366f1,#8b5cf6);
                  color:#ffffff; text-decoration:none; font-size:16px; font-weight:600;
                  padding:14px 40px; border-radius:12px; letter-spacing:0.3px;">
          ✅ Verify Your Account
        </a>
      </div>

      <!-- WARNING -->
      <div style="background:#fffbeb; border-left:4px solid #f59e0b; border-radius:8px; padding:14px 16px; margin-bottom:24px;">
        <p style="color:#92400e; font-size:13px; line-height:1.6;">
          ⚠️ <strong>Note:</strong> If you did not create this account, please ignore this email. The link will expire in 24 hours.
        </p>
      </div>

      <p style="color:#9ca3af; font-size:13px;">— AI Expenser Team</p>
    </div>
  `
    return wrapInShell(content)
}

/**
 * Welcome Email (sent after successful verification)
 * @param {string} firstName - User's first name
 * @param {string} dashboardUrl - Link to user's dashboard
 */
export function welcomeTemplate(firstName, dashboardUrl) {
    const features = [
        { icon: '📊', title: 'Smart Dashboard', desc: 'See all your expenses and income in one place' },
        { icon: '🤖', title: 'AI Insights', desc: 'Get personalized financial advice and recommendations' },
        { icon: '📅', title: 'Budget Planning', desc: 'Set monthly budgets and track your spending against them' }
    ]

    const featureRows = features
        .map(
            (f) => `
      <tr>
        <td style="padding:12px 0; border-bottom:1px solid #f1f5f9;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="width:48px; vertical-align:top;">
                <div style="background:#f0f0ff; border-radius:10px; width:40px; height:40px; text-align:center; line-height:40px; font-size:20px;">${f.icon}</div>
              </td>
              <td style="padding-left:12px; vertical-align:top;">
                <p style="color:#1e293b; font-size:14px; font-weight:600; margin-bottom:2px;">${f.title}</p>
                <p style="color:#94a3b8; font-size:13px;">${f.desc}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
        )
        .join('')

    const content = `
    <!-- TOP BANNER -->
    <div style="background:linear-gradient(135deg,#10b981 0%,#059669 100%); padding:40px 40px 32px; text-align:center;">
      <div style="font-size:56px; margin-bottom:12px;">🎉</div>
      <h1 style="color:#ffffff; font-size:26px; font-weight:700; margin-bottom:8px;">Welcome, ${firstName}!</h1>
      <p style="color:#d1fae5; font-size:15px;">Aapka account successfully verify ho gaya hai</p>
    </div>

    <!-- BODY -->
    <div style="padding:36px 40px;">
      <p style="color:#374151; font-size:15px; line-height:1.7; margin-bottom:28px;">
        Welcome to AI Expenser family! now you can use these features:
      </p>

      <!-- FEATURES -->
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
        ${featureRows}
      </table>

      <!-- CTA -->
      <div style="text-align:center; margin-bottom:24px;">
        <a href="${dashboardUrl}"
           style="display:inline-block; background:linear-gradient(135deg,#10b981,#059669);
                  color:#ffffff; text-decoration:none; font-size:16px; font-weight:600;
                  padding:14px 40px; border-radius:12px;">
          🚀 Open Dashboard
        </a>
      </div>

      <p style="color:#9ca3af; font-size:13px;">— AI Expenser Team</p>
    </div>
  `
    return wrapInShell(content)
}

/**
 * Password Reset Email
 * @param {string} firstName
 * @param {string} resetUrl
 */
export function passwordResetTemplate(firstName, resetUrl) {
    const content = `
    <!-- TOP BANNER -->
    <div style="background:linear-gradient(135deg,#f59e0b 0%,#d97706 100%); padding:40px 40px 32px; text-align:center;">
      <div style="font-size:56px; margin-bottom:12px;">🔐</div>
      <h1 style="color:#ffffff; font-size:26px; font-weight:700; margin-bottom:8px;">Password Reset</h1>
      <p style="color:#fef3c7; font-size:15px;">You have requested to reset your password</p>
    </div>

    <!-- BODY -->
    <div style="padding:36px 40px;">
      <p style="color:#374151; font-size:16px; margin-bottom:16px;">Salam <strong>${firstName}</strong>,</p>
      <p style="color:#6b7280; font-size:15px; line-height:1.7; margin-bottom:28px;">
        You have requested to reset your password. Please click the button below to reset your password.
        Your link will expire in <strong>1 hour</strong>.
      </p>

      <div style="text-align:center; margin-bottom:32px;">
        <a href="${resetUrl}"
           style="display:inline-block; background:linear-gradient(135deg,#f59e0b,#d97706);
                  color:#ffffff; text-decoration:none; font-size:16px; font-weight:600;
                  padding:14px 40px; border-radius:12px;">
          🔑 Reset Your Password
        </a>
      </div>

      <div style="background:#fff1f2; border-left:4px solid #f43f5e; border-radius:8px; padding:14px 16px; margin-bottom:24px;">
        <p style="color:#881337; font-size:13px; line-height:1.6;">
          🚨 <strong>Warning:</strong> If you did not make this request, please secure your account immediately or contact us.
        </p>
      </div>

      <p style="color:#9ca3af; font-size:13px;">— AI Expenser Security Team</p>
    </div>
  `
    return wrapInShell(content)
}
