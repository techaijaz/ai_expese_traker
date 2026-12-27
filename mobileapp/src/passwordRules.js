// Password rules and avatar address, same as the web (settingsSchema.jsx createPasswordSchema, UserIdentity.jsx).
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/

// Returns the message to show under each field; an empty object means the form is fine.
export function checkPassword({ current, next, confirm }, { google }) {
  const errors = {}
  if (!google) {
    if (!current) errors.current = 'Current password is required'
    else if (current.length < 8) errors.current = 'Required min. 8 characters'
  }
  if (!next) errors.next = 'New password is required'
  else if (next.length < 8) errors.next = 'Min. 8 characters required'
  else if (!STRONG.test(next)) errors.next = 'Must have uppercase, lowercase, number & special char'
  else if (!google && current && current === next) errors.next = 'Must be different from current'
  if (!confirm) errors.confirm = 'Please confirm your password'
  else if (next !== confirm) errors.confirm = 'Passwords do not match'
  return errors
}

// Messages while the person is still typing (empty fields stay quiet); `match` is true once confirm equals next.
export function liveCheck({ current, next, confirm }, { google }) {
  const out = {}
  if (!google && current && next === current) out.next = 'Must be different from current'
  if (confirm && next !== confirm) out.confirm = 'Passwords do not match'
  if (confirm && next === confirm) out.match = true
  else out.match = false
  return out
}

// The server stores 'uploads/avatars/x.jpg'; the picture lives at the site's address, not under /api/v1.
export function avatarUrl(avatar, apiUrl) {
  if (!avatar) return null
  if (avatar.startsWith('http')) return avatar
  return `${apiUrl.replace(/\/api\/v1\/?$/, '')}/${avatar.replace(/^\//, '')}`
}
