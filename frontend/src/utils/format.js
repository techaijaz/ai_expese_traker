export const CURRENCY_MAP = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  CNY: '¥',
  AED: 'AED ',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$',
};

export const getCurrencySymbol = (code) => CURRENCY_MAP[code] || '$';

/**
 * Formats a number as a currency string.
 * @param {number} amount - The numeric value to format.
 * @param {string} currency - The currency code (e.g., 'INR', 'USD').
 * @param {number} precision - Number of decimal places.
 * @param {string} locale - Locale for formatting.
 * @returns {string} - Formatted currency string.
 */
export const formatAmount = (amount, currency = 'INR', precision = 2, locale = currency === 'INR' ? 'en-IN' : 'en-US') => {
  try {
    // If currency is JPY, precision is usually 0, but we respect the user setting
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    }).format(amount);
  } catch (e) {
    // Fallback if currency code is invalid or not supported
    const symbol = getCurrencySymbol(currency);
    return `${symbol}${Number(amount).toFixed(precision)}`;
  }
};

/** Short form for chart ticks: 1.2L / 3Cr for rupees, 1.2K / 3M for everyone else. */
export const formatCompact = (amount, currency = 'INR') =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(amount);

/**
 * Restricts the number of decimal places in a string value.
 * Useful for controlled inputs.
 * @param {string} value - The input value.
 * @param {number} decimalPlaces - Max decimal places allowed.
 * @returns {string} - Truncated or original value.
 */
export const restrictDecimals = (value, decimalPlaces = 2) => {
  if (!value || decimalPlaces === undefined) return value;
  
  const parts = value.toString().split('.');
  if (parts.length > 1 && parts[1].length > decimalPlaces) {
    return parts[0] + '.' + parts[1].slice(0, decimalPlaces);
  }
  return value;
};

/** What an amount box shows: "0.00", "1000.50". Empty and non-numbers stay as they are. */
export const toMoneyText = (value, decimalPlaces = 2) => {
  if (value === '' || value === null || value === undefined) return '';
  return Number.isNaN(Number(value)) ? value : Number(value).toFixed(decimalPlaces);
};

/**
 * Props for every amount box, so they all read the same. Wraps `register()`,
 * a Controller field or a plain value/onChange pair.
 */
export const moneyProps = (decimalPlaces = 2, props = {}) => ({
  ...props,
  inputMode: 'decimal',
  placeholder: toMoneyText(0, decimalPlaces),
  onBlur: (e) => {
    const text = toMoneyText(e.target.value, decimalPlaces);
    if (text !== e.target.value) {
      e.target.value = text;
      props.onChange?.(e);
    }
    props.onBlur?.(e);
  },
});
