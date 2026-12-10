// Same rules as the backend, so the phone can explain a problem before sending.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/

export function validate(mode, f) {
  if (!EMAIL.test(f.email.trim())) return 'Enter a valid email address.'
  if (mode === 'login') return f.password.length >= 8 ? '' : 'Password is at least 8 characters.'
  if (mode !== 'signup') return ''
  if (f.firstName.trim().length < 2 || f.lastName.trim().length < 2) return 'First and last name need at least 2 letters.'
  if (f.phone && !/^\d{10}$/.test(f.phone)) return 'Phone number is 10 digits, or leave it empty.'
  if (!STRONG.test(f.password)) return 'Password needs 8+ characters with a capital, a small letter, a number and one of @$!%*?&#'
  if (!f.consent) return 'Please accept the terms and privacy policy.'
  return ''
}
