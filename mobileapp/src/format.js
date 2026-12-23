// Same look as the web's formatAmount for INR (en-IN), written by hand so it reads the same on the phone and in tests.
export function formatAmount(amount, digits = 2) {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0
  const [whole, fraction] = Math.abs(value).toFixed(digits).split('.')
  const grouped = whole.length > 3 ? `${whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${whole.slice(-3)}` : whole
  const negative = value < 0 && Number(`${whole}.${fraction || 0}`) !== 0
  return `${negative ? '-' : ''}₹${grouped}${fraction ? `.${fraction}` : ''}`
}
