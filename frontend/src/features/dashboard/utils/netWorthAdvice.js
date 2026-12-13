/**
 * The one line of advice shown under the net worth totals, from what you own and what you owe.
 * `tone` is a text colour class from the theme. Overdrawn accounts are already inside totalLiabilities.
 */
export function netWorthAdvice({ totalAssets = 0, totalLiabilities = 0, liquidAssets = 0, breakdown = {} }) {
  const ratio = totalAssets > 0 ? totalLiabilities / totalAssets : 0

  if (totalAssets === 0) {
    return {
      status: 'Not started',
      title: 'Architecture Uninitialized',
      message: 'No assets detected in your portfolio. Begin by adding your physical holdings or linking investment accounts.',
      tone: 'text-text3'
    }
  }
  // Card bills paid in full each month are normal; it is a problem when the cash in accounts cannot cover them
  if (breakdown.creditCardDebt > liquidAssets) {
    return {
      status: 'Critical',
      title: 'Credit Drain Alert',
      message: 'Your credit card dues are more than the money in your accounts. Paying them off first protects your credit score and cash flow.',
      tone: 'text-red'
    }
  }
  if (ratio > 0.3) {
    return {
      status: 'Warning',
      title: 'High Leverage Warning',
      message: `Your liability ratio of ${ratio.toFixed(2)}x is above the recommended threshold. Focus on consolidating debt to improve your financial stability.`,
      tone: 'text-accent'
    }
  }
  if (ratio === 0) {
    return {
      status: 'Excellent',
      title: 'Financial Fortress',
      message: 'Your finances are exceptionally stable with zero debt. Consider putting your spare cash into higher-growth investments.',
      tone: 'text-green'
    }
  }
  return {
    status: 'Healthy',
    title: 'Solid Foundation',
    message: `Your liability ratio of ${ratio.toFixed(2)}x is well within healthy limits. Keep your current course and focus on growing what you own.`,
    tone: 'text-green'
  }
}
